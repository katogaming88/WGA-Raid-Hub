// viserio (#1514): Viserio's API and the roster send. One-way: the Raid Hub
// is the source, Viserio is told. Nothing read from Viserio is kept but the
// member links (id and name), refreshed on every send; its terms ask that API
// data not be kept past 30 days unless fetched again.

export const API = 'https://api.wowutils.com';

// Why a call failed, in words an officer can act on.
export const KEY_REFUSED = 'Viserio did not accept the key. Check it in Viserio and save it again.';
export const SHARING_OFF = "API sharing is off for the team's Viserio group. Turn it on in Viserio.";
export const VISERIO_BUSY = 'Viserio is busy. The roster goes as soon as it answers again.';

export type ViserioCharacter = { playerId: string; name: string; realm: string | null };
export type ViserioMember = {
  memberId: string;
  displayName: string;
  rank: string;
  characters: ViserioCharacter[];
};

// A failure that stops this send: the key is refused, sharing is off, or
// Viserio is down or rate limited. The queue stays for the next try.
export class ViserioStop extends Error {}

export type Answer = { status: number; body: Record<string, unknown> | null };

export function viserio(fetchFn: typeof fetch, key: string) {
  return async (method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<Answer> => {
    let res: Response;
    try {
      res = await fetchFn(API + path, {
        method,
        // Viserio's terms: the key goes only in the Authorization header.
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new ViserioStop(VISERIO_BUSY);
    }
    if (res.status === 401) throw new ViserioStop(KEY_REFUSED);
    if (res.status === 403) throw new ViserioStop(SHARING_OFF);
    if (res.status === 429 || res.status >= 500) throw new ViserioStop(VISERIO_BUSY);
    return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
  };
}

export type Call = ReturnType<typeof viserio>;

// A character as both sides can compare it: Viserio writes "name-realm" in
// lower case, the Raid Hub "Name-Realm"; realms with spaces, apostrophes or
// dashes are written differently by each, so all three are dropped.
export const charKey = (nameRealm: string) => nameRealm.toLowerCase().replace(/[\s'\-]/g, '');

export function splitNameRealm(nameRealm: string) {
  const at = nameRealm.indexOf('-');
  return at < 0 ? { name: nameRealm, realm: '' } : { name: nameRealm.slice(0, at), realm: nameRealm.slice(at + 1) };
}

export type Pending = {
  team_member_id: number;
  queued_at: string;
  viserio_member_id: string | null;
  matched_by: string | null;
  on_roster: boolean;
  name: string | null;
  rank: string | null;
  trial: boolean;
  role: string | null;
  characters: string[];
  removed_characters: string[];
};

export interface SendDb {
  key(teamId: number): Promise<{ apiKey: string; groupId: string } | null>;
  pending(teamId: number): Promise<Pending[]>;
  links(teamId: number): Promise<Array<{ team_member_id: number; viserio_member_id: string }>>;
  // Each link whose Viserio member is still there is confirmed now (with
  // its current name); a link whose member is gone is removed.
  refreshLinks(teamId: number, members: ViserioMember[]): Promise<void>;
  setLink(teamId: number, memberId: number, viserioId: string, name: string, matchedBy: string): Promise<void>;
  deleteLink(teamId: number, memberId: number): Promise<void>;
  // Only the row queued at this time: a change made while sending stays.
  dequeue(teamId: number, memberId: number, queuedAt: string): Promise<void>;
  // The send's outcome: an error, or null for a clean send.
  finished(teamId: number, error: string | null): Promise<void>;
}

const ROLE: Record<string, string> = { Tank: 'tank', Heal: 'healer', Melee: 'melee', Ranged: 'ranged' };

// Our rank on Viserio's built-in ladder. A team that gave the member its own
// Viserio rank on the same base keeps it: the rank is sent only when the
// base differs.
function rankFor(p: Pending) {
  if (p.trial) return 'Trial';
  return p.rank === 'owner' || p.rank === 'officer' ? 'Officer' : 'Raider';
}

// Viserio's display names are 2 to 20 characters.
function displayName(p: Pending) {
  const name = (p.name ?? '').trim() || splitNameRealm(p.characters[0] ?? '').name;
  return name.length >= 2 ? name.slice(0, 20) : (name + '  ').slice(0, 2);
}

export async function rosterOf(call: Call, groupId: string): Promise<ViserioMember[]> {
  const res = await call('GET', `/v1/groups/${groupId}/roster`);
  if (res.status !== 200 || !res.body) throw new ViserioStop(VISERIO_BUSY);
  return (res.body.members as ViserioMember[]) ?? [];
}

// Send a team's queued Members to Viserio. Returns the error left on the
// team (null when clean). A refused character (Viserio tracks only the
// characters it knows) is named in the error and that Member leaves the
// queue: the next change to them tries again.
export async function sendTeam(db: SendDb, fetchFn: typeof fetch, teamId: number): Promise<string | null> {
  const key = await db.key(teamId);
  if (!key) return null;
  const call = viserio(fetchFn, key.apiKey);
  const group = `/v1/groups/${key.groupId}`;
  const refused: string[] = [];
  try {
    const roster = await rosterOf(call, key.groupId);
    await db.refreshLinks(teamId, roster);
    const byId = new Map(roster.map((m) => [m.memberId, m]));
    const taken = new Set((await db.links(teamId)).map((l) => l.viserio_member_id));
    const byChar = new Map<string, ViserioMember>();
    for (const m of roster) for (const c of m.characters) byChar.set(charKey(c.playerId), m);
    const findByChars = (chars: string[]) =>
      chars.map((c) => byChar.get(charKey(c))).find((m) => m && !taken.has(m.memberId)) ?? null;

    for (const p of await db.pending(teamId)) {
      const linked = p.viserio_member_id && byId.has(p.viserio_member_id) ? byId.get(p.viserio_member_id)! : null;

      if (!p.on_roster) {
        // Removed: by their link, or by a character they had.
        const target = linked ?? findByChars([...p.removed_characters, ...p.characters]);
        if (target) await call('DELETE', `${group}/roster/members/${target.memberId}`);
        await db.deleteLink(teamId, p.team_member_id);
        await db.dequeue(teamId, p.team_member_id, p.queued_at);
        continue;
      }
      // Viserio lists a member only once they have a character.
      if (p.characters.length === 0) {
        await db.dequeue(teamId, p.team_member_id, p.queued_at);
        continue;
      }

      const target = linked ?? findByChars(p.characters);
      const rank = rankFor(p);
      const body: Record<string, unknown> = {
        displayName: displayName(p),
        // Characters merge in Viserio: ours are added and the first made the
        // main; any the team added in Viserio itself are left alone.
        characters: p.characters.map((c, i) => ({ ...splitNameRealm(c), status: i === 0 ? 'main' : 'alt' }))
      };
      if (p.role && ROLE[p.role]) body.mainRole = ROLE[p.role];
      if (!target || target.rank !== rank) body.rank = rank;

      const res = target
        ? await call('PUT', `${group}/roster/members/${target.memberId}`, body)
        : await call('POST', `${group}/roster/members`, body, `wga-${teamId}-${p.team_member_id}-${p.queued_at}`);
      if (res.status === 200 && res.body) {
        const id = String(res.body.memberId);
        const name = String((res.body.member as { displayName?: string } | undefined)?.displayName ?? body.displayName);
        const matchedBy = linked ? (p.matched_by ?? 'character') : target ? 'character' : 'added';
        await db.setLink(teamId, p.team_member_id, id, name, matchedBy);
        taken.add(id);
      } else if (res.status === 404 && target) {
        // Gone from Viserio since the roster read: the next change adds them.
        await db.deleteLink(teamId, p.team_member_id);
      } else {
        // Viserio's errors read { error: { code, message, characterName } }.
        const message = (res.body?.error as { message?: unknown } | undefined)?.message;
        const why = typeof message === 'string' ? `: ${message}` : '';
        refused.push(`${body.displayName}${why}`);
      }
      await db.dequeue(teamId, p.team_member_id, p.queued_at);
    }
  } catch (e) {
    if (!(e instanceof ViserioStop)) throw e;
    await db.finished(teamId, e.message);
    return e.message;
  }
  const error = refused.length ? `Viserio refused ${refused.join('; ')}` : null;
  await db.finished(teamId, error);
  return error;
}
