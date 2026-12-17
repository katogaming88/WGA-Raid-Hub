// viserio (#1514): Viserio's API and the roster send. One-way: the Raid Hub
// is the source, Viserio is told. Nothing read from Viserio is kept but the
// member links (id and name), refreshed on every send; its terms ask that API
// data not be kept past 30 days unless fetched again.

export const API = 'https://api.wowutils.com';

// Why a call failed, in words an officer can act on.
export const KEY_REFUSED = 'Viserio did not accept the key. Check it in Viserio and save it again.';
export const SHARING_OFF = "API sharing is off for the team's Viserio group. Turn it on in Viserio.";
export const VISERIO_BUSY = 'Viserio is busy. The roster goes as soon as it answers again.';
export const SEND_FAILED = 'Sending to Viserio failed. It tries again in a minute.';
export const SEND_WINDOW_MS = 180_000;
export const TIMEOUT_WAIT_S = 120;
export const SAVE_AGAIN = "The team's Viserio key is missing. Save it again.";

export type ViserioCharacter = { playerId: string; name: string; realm: string | null };
export type ViserioMember = {
  memberId: string;
  displayName: string;
  rank: string;
  characters: ViserioCharacter[];
};

// A failure that stops this send: the key is refused, sharing is off, or
// Viserio is down or rate limited. The queue stays for the next try. A 429's
// Retry-After (seconds) is kept, so nothing calls the group before then.
export class ViserioStop extends Error {
  constructor(
    message: string,
    readonly retryAfter: number | null = null
  ) {
    super(message);
  }
}

// Retry-After in seconds, or as a date; a minute when Viserio gives neither.
function retryAfterOf(res: Response) {
  const header = res.headers.get('Retry-After');
  const seconds = header === null ? NaN : Number(header);
  if (Number.isFinite(seconds)) return Math.max(seconds, 1);
  const at = header === null ? NaN : Date.parse(header);
  return Number.isFinite(at) ? Math.max(Math.ceil((at - Date.now()) / 1000), 1) : 60;
}

// The send's window is over: no new call starts.
class WindowOver extends Error {}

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
        body: body === undefined ? undefined : JSON.stringify(body),
        // A hung call ends as Viserio busy, well inside the send's 5-minute hold.
        signal: AbortSignal.timeout(20_000)
      });
    } catch {
      // No answer, or cut off at 20 seconds. A cut-off write may still land
      // in Viserio later, so the team waits 2 minutes before the next send:
      // a late write lands first, and the next send puts current data over it.
      throw new ViserioStop(VISERIO_BUSY, TIMEOUT_WAIT_S);
    }
    if (res.status === 401) throw new ViserioStop(KEY_REFUSED);
    if (res.status === 403) throw new ViserioStop(SHARING_OFF);
    if (res.status === 429) throw new ViserioStop(VISERIO_BUSY, retryAfterOf(res));
    // A 503 may also name a wait (CodeRabbit on PR #2126); one without stays a plain failure.
    if (res.status === 503 && res.headers.has('Retry-After')) throw new ViserioStop(VISERIO_BUSY, retryAfterOf(res));
    if (res.status >= 500) throw new ViserioStop(VISERIO_BUSY);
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
  // Archived characters: only for finding an archived Member to remove.
  former_characters: string[];
};

export type Connection = { apiKey: string; groupId: string; blockedUntil: string | null; sending: boolean };

export interface SendDb {
  // The key and its group, from one read.
  connection(teamId: number): Promise<Connection | null>;
  // Claims the team's send across function calls and returns the claim's
  // id: null while another send holds it, or before Viserio's Retry-After.
  claim(teamId: number): Promise<string | null>;
  pending(teamId: number): Promise<Pending[]>;
  links(teamId: number): Promise<Array<{ team_member_id: number; viserio_member_id: string; matched_by: string }>>;
  // Each link whose Viserio member is still there is confirmed now (with
  // its current name); a link whose member is gone is removed.
  refreshLinks(teamId: number, members: ViserioMember[]): Promise<void>;
  setLink(teamId: number, memberId: number, viserioId: string, name: string, matchedBy: string): Promise<void>;
  deleteLink(teamId: number, memberId: number): Promise<void>;
  // Only the row queued at this time: a change made while sending stays.
  dequeue(teamId: number, memberId: number, queuedAt: string): Promise<void>;
  // The send's outcome, which frees this claim only: an error, or null for
  // a clean send, and when Viserio asked us to wait until (a wait already
  // set is never cleared here).
  finished(teamId: number, claim: string, error: string | null, blockedUntil: string | null): Promise<void>;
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

export const blockedUntil = (stop: ViserioStop) =>
  stop.retryAfter === null ? null : new Date(Date.now() + stop.retryAfter * 1000).toISOString();

// Send a team's queued Members to Viserio. Returns the error left on the
// team (null when clean). One send per team at a time (claim): a second
// call finds it held and leaves the queue to the next minute. A refused
// character (Viserio tracks only the characters it knows) is named in the
// error and that Member leaves the queue: the next change to them tries
// again. A refused removal stays queued.
export async function sendTeam(db: SendDb, fetchFn: typeof fetch, teamId: number): Promise<string | null> {
  // The claim holds the team for 5 minutes from when the database takes it,
  // which is after this moment: the window is counted from before asking, so
  // a slow answer only shortens it. No Viserio call starts after 3 minutes
  // (setup and retries included), and each call ends within 20 seconds, so a
  // send's last write lands well inside its claim; what is left waits for
  // the next minute.
  const stopAt = Date.now() + SEND_WINDOW_MS;
  const claim = await db.claim(teamId);
  if (!claim) return null;
  const key = await db.connection(teamId);
  if (!key) {
    // Claimed, so the row is there, but its Vault secret is gone (a restore
    // brings back the row, not Vault): say so, and free the claim.
    await db.finished(teamId, claim, SAVE_AGAIN, null);
    return SAVE_AGAIN;
  }
  const unbounded = viserio(fetchFn, key.apiKey);
  const call: Call = (...args) => {
    if (Date.now() > stopAt) throw new WindowOver();
    return unbounded(...args);
  };
  const group = `/v1/groups/${key.groupId}`;
  const refused: string[] = [];
  try {
    const roster = await rosterOf(call, key.groupId);
    await db.refreshLinks(teamId, roster);
    const byId = new Map(roster.map((m) => [m.memberId, m]));
    // Which Member each Viserio member is paired with now.
    const owner = new Map((await db.links(teamId)).map((l) => [l.viserio_member_id, l.team_member_id]));
    const taken = new Set(owner.keys());
    const byChar = new Map<string, ViserioMember>();
    for (const m of roster) for (const c of m.characters) byChar.set(charKey(c.playerId), m);
    const findByChars = (chars: string[]) =>
      chars.map((c) => byChar.get(charKey(c))).find((m) => m && !taken.has(m.memberId)) ?? null;

    for (const p of await db.pending(teamId)) {
      // A queued id paired since with another Member is theirs now: never
      // update or remove someone else's Viserio entry with it.
      const id = p.viserio_member_id;
      const ownedElsewhere = id !== null && owner.has(id) && owner.get(id) !== p.team_member_id;
      const linked = id && !ownedElsewhere && byId.has(id) ? byId.get(id)! : null;

      if (!p.on_roster) {
        // Removed or archived: by their link, or by a character they had.
        const target =
          linked ?? findByChars([...p.removed_characters, ...p.characters, ...(p.former_characters ?? [])]);
        if (target) {
          const res = await call('DELETE', `${group}/roster/members/${target.memberId}`);
          // Gone already is done; anything else is refused and stays queued.
          if (res.status !== 200 && res.status !== 404) {
            refused.push(`${target.displayName}${why(res)}`);
            continue;
          }
        }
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
      // The group's GM stays GM: Viserio's leader is not ours to demote.
      if (!target || (target.rank !== rank && target.rank !== 'GM')) body.rank = rank;

      const add = () =>
        call('POST', `${group}/roster/members`, { ...body, rank }, `wga-${teamId}-${p.team_member_id}-${p.queued_at}`);
      let res = target ? await call('PUT', `${group}/roster/members/${target.memberId}`, body) : await add();
      let added = !target;
      if (res.status === 404 && target) {
        // Gone from Viserio since the roster read: add them again.
        await db.deleteLink(teamId, p.team_member_id);
        res = await add();
        added = true;
      }
      if (res.status === 200 && res.body) {
        const sentId = String(res.body.memberId);
        const name = String((res.body.member as { displayName?: string } | undefined)?.displayName ?? body.displayName);
        const matchedBy = added ? 'added' : linked ? (p.matched_by ?? 'character') : 'character';
        await db.setLink(teamId, p.team_member_id, sentId, name, matchedBy);
        taken.add(sentId);
        owner.set(sentId, p.team_member_id);
      } else {
        refused.push(`${body.displayName}${why(res)}`);
      }
      await db.dequeue(teamId, p.team_member_id, p.queued_at);
    }
  } catch (e) {
    if (e instanceof WindowOver) {
      // Out of time: what was sent stands, the rest stays queued.
      const error = refused.length ? `Viserio refused ${refused.join('; ')}` : null;
      await db.finished(teamId, claim, error, null);
      return error;
    }
    if (!(e instanceof ViserioStop)) {
      // Free the claim without calling the send clean.
      await db.finished(teamId, claim, SEND_FAILED, null);
      throw e;
    }
    await db.finished(teamId, claim, e.message, blockedUntil(e));
    return e.message;
  }
  const error = refused.length ? `Viserio refused ${refused.join('; ')}` : null;
  await db.finished(teamId, claim, error, null);
  return error;
}

// Viserio's errors read { error: { code, message, characterName } }.
export function why(res: Answer) {
  const message = (res.body?.error as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' ? `: ${message}` : '';
}
