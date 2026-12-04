// battlenet-characters (#942 step 5, #1162): lists a raider's max-level
// characters from their Battle.net account, links the ones on a team's roster
// to them, and saves the ones they pick as alts, with their own roster
// characters alongside.
//
// POST { token, save?, forever?, saveForever? }. `token` is the Battle.net
// access token the app holds right after a Battle.net sign-in or connect.
// `save`, when present, is the Blizzard ids of the characters to keep as alts;
// without it nothing is saved.
//
// WoW: Forever (#2000): `forever: true` lists the account's Forever characters
// too, at every level, and `saveForever` is the Forever ids to keep. Saving
// replaces a person's characters in both games, so a save that did not read
// the Forever list (not asked, or Blizzard failed) keeps the Forever ones
// already saved, unchanged.
//
// The token is only ever sent to Blizzard, never stored or logged. Before it is
// used, Blizzard is asked whose token it is, and the answer must be the
// Battle.net login linked to the caller's account: a refused Connect still
// leaves a working token in the browser (tested 2026-09-14), so holding one
// proves nothing on its own.
//
// handle() takes its reads and its fetch as an argument (#1006); deps.ts
// supplies the real ones and index.ts serves it.
import {
  type AccountCharacter,
  type CharacterDetail,
  type ForeverCharacter,
  type ShownCharacter,
  atMaxLevel,
  battlenetAccountIdOf,
  charactersOf,
  detailOf,
  foreverCharactersOf,
  pickedFrom,
  summaryPath
} from '../_shared/battlenet.ts';
import { VERSION } from './version.ts';

export type RosterLink = {
  player_id: number;
  team_id: number;
  name_realm: string;
  outcome: 'linked' | 'already_yours' | 'claimed_by_someone_else' | 'needs_discord' | 'membership_ended';
};

// A Forever character as saved: Blizzard shares no spec or item level for one.
export type ForeverRow = ForeverCharacter & CharacterDetail;

// One method per read or write the function performs.
export interface CharactersDb {
  getUser(authHeader: string): Promise<{ id: string } | null>;
  // The Battle.net account id of the login linked to this account, or null.
  battlenetAccountId(userId: string): Promise<string | null>;
  personId(userId: string): Promise<number | null>;
  linkRosterCharacters(personId: number, characters: Array<{ name: string; realm: string }>): Promise<RosterLink[]>;
  saveCharacters(personId: number, characters: Array<ShownCharacter | ForeverRow>): Promise<void>;
  // Retail only.
  savedBlizzardIds(personId: number): Promise<number[]>;
  savedForever(personId: number): Promise<ForeverRow[]>;
}

export type Deps = { fetch: typeof fetch; db: CharactersDb };

export const USERINFO_URL = 'https://oauth.battle.net/userinfo';
export const API_BASE = 'https://us.api.blizzard.com';
const PROFILE_QUERY = '?namespace=profile-us&locale=en_US';
const FOREVER_QUERY = '?namespace=profile-forever-us&locale=en_US';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

const refuse = (error: string, status: number) => jsonResponse({ success: false, error }, status);

export const EXPIRED = 'Your Battle.net sign-in has expired. Sign in with Battle.net again.';
export const NOT_CONNECTED = 'Connect Battle.net to your account first.';
export const NOT_YOURS = 'That Battle.net login is not the one connected to your account.';
// How long the optional full read of a kept character may take (#1724).
export const DETAIL_DEADLINE_MS = 5_000;
export const BLIZZARD_DOWN = 'Battle.net did not answer. Try again in a minute.';

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return refuse('Method not allowed', 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return refuse('Not signed in', 401);

  let body: { token?: unknown; save?: unknown; allLevels?: unknown; forever?: unknown; saveForever?: unknown };
  try {
    body = await req.json();
  } catch {
    return refuse('Missing token', 400);
  }
  if (typeof body?.token !== 'string' || body.token === '') return refuse('Missing token', 400);
  const token = body.token;
  const allLevels = body.allLevels === true;

  const user = await deps.db.getUser(authHeader);
  if (!user) return refuse('Not signed in', 401);

  const linked = await deps.db.battlenetAccountId(user.id);
  if (!linked) return refuse(NOT_CONNECTED, 409);

  const bearer = { headers: { Authorization: 'Bearer ' + token } };

  const who = await deps.fetch(USERINFO_URL, bearer);
  if (who.status === 401) return refuse(EXPIRED, 401);
  if (!who.ok) return refuse(BLIZZARD_DOWN, 502);
  if (battlenetAccountIdOf(await who.json()) !== linked) return refuse(NOT_YOURS, 403);

  const personId = await deps.db.personId(user.id);
  if (personId === null) return refuse('Could not find your account', 500);

  const list = await deps.fetch(API_BASE + '/profile/user/wow' + PROFILE_QUERY, bearer);
  if (list.status === 401) return refuse(EXPIRED, 401);
  // 404 is Blizzard's answer for a login with no WoW characters at all.
  let everyone: AccountCharacter[] = [];
  if (list.ok) everyone = charactersOf(await list.json());
  else if (list.status !== 404) return refuse(BLIZZARD_DOWN, 502);

  // The Forever list, when asked. Null when Blizzard did not answer with one
  // (a 404 included: forum posts report them coming and going), so a save
  // below cannot mistake a failed read for "no Forever characters".
  let forever: ForeverRow[] | null = null;
  if (body.forever === true) {
    try {
      const res = await deps.fetch(API_BASE + '/profile/user/wow' + FOREVER_QUERY, bearer);
      if (res.ok) {
        forever = foreverCharactersOf(await res.json()).map((c) => ({ ...c, spec_name: null, item_level: null }));
      }
    } catch {
      // read as failed
    }
  }

  // Gear/spec detail is only worth a Blizzard call for a max-level character;
  // a leveling alt has neither. Signup's allLevels asks for the pool itself
  // to go wider (#1162: an applicant may not have hit max level yet) without
  // multiplying the number of Blizzard calls by every low-level character on
  // the account.
  const maxLevel = atMaxLevel(everyone);
  const detailById = new Map(
    await Promise.all(
      maxLevel.map(async (c) => {
        const res = await deps.fetch(API_BASE + summaryPath(c) + PROFILE_QUERY, bearer);
        const detail = res.ok ? detailOf(await res.json()) : { spec_name: null, item_level: null };
        return [c.blizzard_id, detail] as const;
      })
    )
  );
  const pool = allLevels ? everyone : maxLevel;
  const shown: ShownCharacter[] = pool.map((c) => ({
    ...c,
    ...(detailById.get(c.blizzard_id) ?? { spec_name: null, item_level: null })
  }));

  // Every character on the list, not only the max-level ones: a roster row is
  // whatever its team put on the roster.
  const roster = await deps.db.linkRosterCharacters(
    personId,
    everyone.map((c) => ({ name: c.name, realm: c.realm }))
  );

  const key = (name: string, realm: string) => (name + '-' + realm).replace(/ /g, '').toLowerCase();
  const rosterByKey = new Map(roster.map((r) => [r.name_realm.replace(/ /g, '').toLowerCase(), r]));
  // The person's own roster characters, which a save keeps too (below).
  const ownKeys = new Set(
    roster
      .filter((r) => r.outcome === 'linked' || r.outcome === 'already_yours')
      .map((r) => r.name_realm.replace(/ /g, '').toLowerCase())
  );

  // A character a save keeps below max level is read in full now, spec
  // included (#1724): the join saves the character's spec from this record,
  // and a level 84 Death Knight saved with none disappeared from the Roster.
  // The same goes for the person's own roster characters the save keeps
  // (CodeRabbit on #1759). One call per character saved, never one per
  // character on the account.
  if (Array.isArray(body.save)) {
    const ids = new Set(body.save);
    await Promise.all(
      shown.map(async (c, i) => {
        const kept = ids.has(c.blizzard_id) || ownKeys.has(key(c.name, c.realm));
        if (!kept || detailById.has(c.blizzard_id)) return;
        // Optional: a read that fails, or takes past the deadline (the
        // request and its body both), keeps the character as listed, and the
        // save goes ahead (CodeRabbit on #1759).
        try {
          const res = await deps.fetch(API_BASE + summaryPath(c) + PROFILE_QUERY, {
            ...bearer,
            signal: AbortSignal.timeout(DETAIL_DEADLINE_MS)
          });
          if (res.ok) shown[i] = { ...c, ...detailOf(await res.json()) };
        } catch {
          // keep the listed record
        }
      })
    );
  }

  const picked = pickedFrom(shown, body.save);
  // Saving replaces the person's whole set, so a save that names characters
  // and matches none of them would delete every one they have. Blizzard
  // answers 404 for a login with no WoW characters and an unexpected body
  // reads as none, so that is what a hiccup mid-save looks like from here.
  // Clearing on purpose still works: it sends no ids at all.
  if (picked && picked.length === 0 && Array.isArray(body.save) && body.save.length > 0) {
    return refuse(BLIZZARD_DOWN, 502);
  }
  // Picks made from a Forever list, but no list read now: refused, as retail
  // is above, rather than a save that quietly drops the raider's change
  // (fresh-agent review of #2010).
  if (body.forever === true && Array.isArray(body.saveForever) && !forever) return refuse(BLIZZARD_DOWN, 502);
  // Forever picks count only against a Forever list just read; otherwise the
  // saved Forever characters go back as they are.
  const pickedForever = forever && Array.isArray(body.saveForever) ? pickedFrom(forever, body.saveForever)! : null;
  if (pickedForever && pickedForever.length === 0 && (body.saveForever as unknown[]).length > 0) {
    return refuse(BLIZZARD_DOWN, 502);
  }

  // A save also keeps the person's own roster characters (#1620): the signup
  // picks from saved characters, and the picker never offers a roster
  // character as an alt, so without this a raider's main is never saved.
  // Any of the person's matches counts: one character can be on two teams'
  // rosters, and rosterByKey keeps only the last.
  if (picked) {
    const own = shown.filter((c) => ownKeys.has(key(c.name, c.realm)) && !picked.includes(c));
    const keptForever = pickedForever ?? (await deps.db.savedForever(personId));
    await deps.db.saveCharacters(personId, [...picked, ...own, ...keptForever]);
  }
  const saved = new Set(await deps.db.savedBlizzardIds(personId));
  const savedForever = forever ? new Set((await deps.db.savedForever(personId)).map((c) => c.blizzard_id)) : null;

  return jsonResponse({
    success: true,
    characters: [
      ...shown
        .map((c) => ({
          ...c,
          game: 'retail' as const,
          saved: saved.has(c.blizzard_id),
          roster: rosterByKey.get(key(c.name, c.realm)) ?? null
        }))
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)),
      // After retail: a Forever character is never on a roster yet (#2001).
      ...(forever ?? [])
        .map((c) => ({ ...c, saved: savedForever!.has(c.blizzard_id), roster: null }))
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
    ],
    roster
  });
}
