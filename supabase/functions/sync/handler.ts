// sync (#1452): every call from the Sync app comes here. The Sync app has no
// session: it holds a device key, made when an officer approved the link on
// /sync/link. This function checks the key, then reads the account's teams
// from its ranks at that moment, so a demoted officer loses access on their
// next call with nothing to revoke.
//
// POST JSON { action, ... }:
// - { action: 'link', code, verifier }: no key yet. Trades the one-time code
//   from the link page and the secret behind its challenge for a device key.
//   Answers { key }, or 400 { error: 'expired' | 'wrong_secret' }.
// - { action: 'teams' } with the X-Sync-Key header: the teams the key may act
//   for. Answers { teams: [{ id, name }] }, or 401 { error: 'unlinked' }.
//
// - { action: 'export', teamId } with the X-Sync-Key header (#1996): a team's
//   priority data, for the Sync app to write into the game as a data addon.
//   Answers build_rclc_sync_export()'s JSON (both tracks, formatVersion,
//   writtenAt, for the current season). 403 { error: 'forbidden' } for a team
//   the key may not act for, or one the database refuses (a rank that changed
//   since the key was checked, or a rank that can't view loot); 401 as above.
//
// Later actions (uploads) check the key the same way, through access(). Keys
// and codes are never logged.
import { VERSION } from './version.ts';

export type Access = { device_id: number; person_id: number; teams: Array<{ id: number; name: string }> };

export interface SyncDb {
  redeem(code: string, verifier: string): Promise<{ key?: string; error?: string }>;
  access(key: string): Promise<Access | null>;
  /**
   * A team's priority export, built for the person the key belongs to (#1996).
   * Null when the database refuses the person for the team (a rank changed since
   * access() read it, or the rank can't view loot); any other failure throws.
   */
  exportFor(personId: number, teamId: number): Promise<unknown | null>;
}

export type Deps = { db: SyncDb };

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  let body: { action?: unknown; code?: unknown; verifier?: unknown; teamId?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply({ error: 'bad_request' }, 400);
  }

  try {
    if (body?.action === 'link') {
      if (typeof body.code !== 'string' || typeof body.verifier !== 'string') {
        return reply({ error: 'bad_request' }, 400);
      }
      const result = await deps.db.redeem(body.code, body.verifier);
      return result.key ? reply({ key: result.key }) : reply({ error: result.error ?? 'expired' }, 400);
    }

    const key = req.headers.get('X-Sync-Key');
    const access = key ? await deps.db.access(key) : null;
    if (!access) return reply({ error: 'unlinked' }, 401);

    if (body?.action === 'teams') return reply({ teams: access.teams });
    if (body?.action === 'export') {
      const teamId = body.teamId;
      if (typeof teamId !== 'number' || !Number.isInteger(teamId)) return reply({ error: 'bad_request' }, 400);
      // The database checks again, so a rank that changed since access() read it is also a 403.
      if (!access.teams.some((t) => t.id === teamId)) return reply({ error: 'forbidden' }, 403);
      const data = await deps.db.exportFor(access.person_id, teamId);
      return data === null ? reply({ error: 'forbidden' }, 403) : reply(data);
    }
    return reply({ error: 'unknown_action' }, 400);
  } catch (err) {
    console.error('sync failed:', err instanceof Error ? err.message : err);
    return reply({ error: 'server' }, 500);
  }
}
