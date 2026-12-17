// viserio (#1514): sends a team's roster to Viserio (wowutils.com) with the
// team's own key, one way.
//
// POST { action: 'send' } with x-cron-secret: the send-viserio-roster job,
//   every minute while the queue holds anything. Sends every team's queued
//   Members (viserio.ts).
// POST { teamId, action: 'connect', apiKey }: checks the key with Viserio
//   (GET /v1/groups), saves it in Vault with its group, queues every current
//   Member and sends them at once.
// POST { teamId, action: 'disconnect' }: removes the key, its links and queue.
// POST { teamId, action: 'roster' }: Viserio's roster members (id, name,
//   characters) for picking a match by hand. Not kept.
// POST { teamId, action: 'match', teamMemberId, viserioMemberId }: an
//   officer pairs a Member with a Viserio member, and they are sent. If we
//   had added the Member to Viserio, that copy is removed there (#2125).
// POST { teamId, action: 'lineup', date, plan }: Send to Viserio on Boss
//   Lineup. One raid night's saved lineup goes into a setup in the newest
//   Viserio week plan (lineup.ts). For whoever may save the lineup
//   (team_sends_lineups_to_viserio()).
//
// The officer actions are for whoever team_viserio_settings() lets see the
// team's Viserio settings (change_viserio_settings, or a site admin): it is
// called with the caller's own token, so the database decides. The key never
// leaves this function. The cron call reuses OPTIONAL_RSVP_REMINDERS_SECRET,
// as recruit-reminders does. Deploy with --no-verify-jwt.
import { VERSION } from './version.ts';
import { type LineupSetups, type Plan, type SavedBoss, sendLineup } from './lineup.ts';
import { type SendDb, VISERIO_BUSY, ViserioStop, blockedUntil, rosterOf, sendTeam, viserio, why } from './viserio.ts';

export interface ViserioDb extends SendDb {
  getUser(authHeader: string): Promise<{ id: string } | null>;
  // Whether the caller may change the team's Viserio settings.
  mayManage(authHeader: string, teamId: number): Promise<boolean>;
  // Whether the caller may send the team's lineups (and the team has a key).
  maySendLineup(authHeader: string, teamId: number): Promise<boolean>;
  lineupSetups(teamId: number): Promise<LineupSetups>;
  // One raid night's half as saved, bosses in order; null when never saved.
  savedLineup(teamId: number, date: string, plan: Plan): Promise<SavedBoss[] | null>;
  // The setups a send made for the team (viserio_lineup_setups).
  ownsSetup(teamId: number, setupId: string): Promise<boolean>;
  keepSetup(teamId: number, setupId: string): Promise<void>;
  personId(userId: string): Promise<number | null>;
  // Saves the key and queues every Member, in one step with the check that
  // no send holds the team: false while one does.
  replaceKey(
    teamId: number,
    apiKey: string,
    groupId: string,
    groupName: string,
    personId: number | null
  ): Promise<boolean>;
  // False while a send holds the team: the key stays until it finishes.
  removeKey(teamId: number): Promise<boolean>;
  queueMember(teamId: number, memberId: number): Promise<void>;
  isMember(teamId: number, memberId: number): Promise<boolean>;
  queuedTeams(): Promise<number[]>;
  // Viserio asked us to wait (Retry-After) on an officer's read.
  block(teamId: number, until: string): Promise<void>;
  audit(teamId: number, userId: string, action: string, targetId: number | null, detail: unknown): Promise<void>;
}

export type Deps = { fetch: typeof fetch; db: ViserioDb; cronSecret: string | undefined };

export const SENDING = 'A send to Viserio is running. Try again in a minute.';
export const NO_KEY = "Add the team's Viserio key first.";
export const NOT_THAT_ROSTER = "That member is not on the team's Viserio roster.";
export const COPY_STAYS = 'Nothing changed: Viserio would not remove the copy the Raid Hub added';
export const SAVE_FIRST = 'Save the lineup first. Only a saved lineup goes to Viserio.';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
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

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== 'POST') return refuse('Method not allowed', 405);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return refuse('Bad request', 400);

  if (body.action === 'send') {
    if (!deps.cronSecret || req.headers.get('x-cron-secret') !== deps.cronSecret) return refuse('Forbidden', 403);
    const teams = await deps.db.queuedTeams();
    // One team at a time: each has its own key and its own Viserio budget.
    // One team's failure is logged and the rest still send.
    for (const teamId of teams) {
      try {
        await sendTeam(deps.db, deps.fetch, teamId);
      } catch (e) {
        console.error(`viserio: team ${teamId} send failed`, e);
      }
    }
    return jsonResponse({ success: true, teams: teams.length });
  }

  const teamId = body.teamId;
  if (typeof teamId !== 'number' || !Number.isInteger(teamId)) return refuse('Missing team', 400);
  if (!['connect', 'disconnect', 'roster', 'match', 'lineup'].includes(String(body.action))) {
    return refuse('Bad request', 400);
  }
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return refuse('Not signed in', 401);
  const user = await deps.db.getUser(authHeader);
  if (!user) return refuse('Not signed in', 401);
  if (body.action === 'lineup') return await lineup(deps, authHeader, user.id, teamId, body);
  if (!(await deps.db.mayManage(authHeader, teamId))) return refuse('Not authorized', 403);

  try {
    if (body.action === 'connect') {
      const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
      if (apiKey.length < 8) return refuse('Paste the key from Viserio.', 400);
      // A send running on the old key finishes first, and a wait Viserio
      // asked for holds for a new key too. A 429 on a team's very first key
      // can't be kept (there is no row yet): the officer is told Viserio is
      // busy, and nothing retries on its own.
      const current = await deps.db.connection(teamId);
      if (current?.sending) return refuse(SENDING, 409);
      if (current?.blockedUntil && Date.parse(current.blockedUntil) > Date.now()) return refuse(VISERIO_BUSY, 503);
      const res = await viserio(deps.fetch, apiKey)('GET', '/v1/groups');
      const group = (res.body?.data as Array<{ groupId: string; name: string }> | undefined)?.[0];
      if (res.status !== 200 || !group) return refuse('Viserio did not accept the key.', 400);
      const saved = await deps.db.replaceKey(
        teamId,
        apiKey,
        group.groupId,
        group.name,
        await deps.db.personId(user.id)
      );
      if (!saved) return refuse(SENDING, 409);
      await deps.db.audit(teamId, user.id, 'Viserio Key Added', null, {});
      const error = await sendTeam(deps.db, deps.fetch, teamId);
      return jsonResponse({ success: true, groupName: group.name, error });
    }

    if (body.action === 'disconnect') {
      if (!(await deps.db.removeKey(teamId)) && (await deps.db.connection(teamId))) return refuse(SENDING, 409);
      await deps.db.audit(teamId, user.id, 'Viserio Key Removed', null, {});
      return jsonResponse({ success: true });
    }

    const key = await deps.db.connection(teamId);
    if (!key) return refuse(NO_KEY, 409);
    if (key.blockedUntil && Date.parse(key.blockedUntil) > Date.now()) return refuse(VISERIO_BUSY, 503);
    const roster = await rosterOf(viserio(deps.fetch, key.apiKey), key.groupId);

    if (body.action === 'roster') {
      return jsonResponse({
        success: true,
        members: roster.map((m) => ({
          memberId: m.memberId,
          displayName: m.displayName,
          characters: m.characters.map((c) => c.playerId)
        }))
      });
    }

    // match
    const memberId = body.teamMemberId;
    const viserioId = body.viserioMemberId;
    if (typeof memberId !== 'number' || typeof viserioId !== 'string') return refuse('Bad request', 400);
    if (!(await deps.db.isMember(teamId, memberId))) return refuse('Not on this team', 404);
    const picked = roster.find((m) => m.memberId === viserioId);
    if (!picked) return refuse(NOT_THAT_ROSTER, 404);
    const links = await deps.db.links(teamId);
    // The Member's current match, when it is a copy we added: they were in
    // Viserio all along, so the copy goes (#2125). First, so a refusal leaves
    // everything as it was. Never one Viserio already had.
    const copy = links.find(
      (l) => l.team_member_id === memberId && l.matched_by === 'added' && l.viserio_member_id !== viserioId
    );
    if (copy) {
      // A running send would find the copy gone and add it again.
      if ((await deps.db.connection(teamId))?.sending) return refuse(SENDING, 409);
      const path = `/v1/groups/${key.groupId}/roster/members/${copy.viserio_member_id}`;
      const res = await viserio(deps.fetch, key.apiKey)('DELETE', path);
      if (res.status !== 200 && res.status !== 404) return refuse(`${COPY_STAYS}${why(res)}`, 502);
    }
    // A Viserio member is paired with one Member: the pick moves it.
    for (const l of links) {
      if (l.viserio_member_id === viserioId && l.team_member_id !== memberId) {
        // The Member it leaves is matched again (or added) on this send.
        await deps.db.deleteLink(teamId, l.team_member_id);
        await deps.db.queueMember(teamId, l.team_member_id);
      }
    }
    await deps.db.setLink(teamId, memberId, viserioId, picked.displayName, 'officer');
    // Nothing from Viserio goes in the audit log: its terms want its data gone
    // when access ends, and audit rows stay.
    await deps.db.audit(teamId, user.id, 'Viserio Match Changed', memberId, {});
    await deps.db.queueMember(teamId, memberId);
    const error = await sendTeam(deps.db, deps.fetch, teamId);
    return jsonResponse({ success: true, error });
  } catch (e) {
    if (!(e instanceof ViserioStop)) throw e;
    const until = blockedUntil(e);
    if (until) await deps.db.block(teamId, until);
    return refuse(e.message, 502);
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Send to Viserio. Nothing is written on our side but the audit row; a
// refusal is shown beside the button and never touches the saved lineup.
async function lineup(deps: Deps, authHeader: string, userId: string, teamId: number, body: Record<string, unknown>) {
  const { date, plan } = body;
  if (typeof date !== 'string' || !DATE.test(date) || (plan !== 'heroic' && plan !== 'mythic')) {
    return refuse('Bad request', 400);
  }
  if (!(await deps.db.maySendLineup(authHeader, teamId))) return refuse('Not authorized', 403);
  const key = await deps.db.connection(teamId);
  if (!key) return refuse(NO_KEY, 409);
  if (key.blockedUntil && Date.parse(key.blockedUntil) > Date.now()) return refuse(VISERIO_BUSY, 503);
  const bosses = await deps.db.savedLineup(teamId, date, plan);
  if (!bosses) return refuse(SAVE_FIRST, 409);
  try {
    const result = await sendLineup(
      viserio(deps.fetch, key.apiKey),
      key.groupId,
      await deps.db.lineupSetups(teamId),
      date,
      plan,
      bosses,
      { has: (id) => deps.db.ownsSetup(teamId, id), keep: (id) => deps.db.keepSetup(teamId, id) }
    );
    await deps.db.audit(teamId, userId, 'Viserio Lineup Sent', null, { date, plan });
    return jsonResponse({ success: true, ...result });
  } catch (e) {
    if (!(e instanceof ViserioStop)) throw e;
    const until = blockedUntil(e);
    if (until) await deps.db.block(teamId, until);
    return refuse(e.message, 502);
  }
}
