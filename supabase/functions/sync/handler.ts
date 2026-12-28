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
//   Also characters (#2290): the "Name-Realm" of each retail character linked
//   to the key's own person, for Sync to name their game accounts by.
//   Left out when they could not be read; an empty list means there are none.
//
// - { action: 'export', teamId } with the X-Sync-Key header (#1996): a team's
//   priority data, for the Sync app to write into the game as a data addon.
//   Answers build_rclc_sync_export()'s JSON (both tracks, formatVersion,
//   writtenAt, for the current season). 403 { error: 'forbidden' } for a team
//   the key may not act for, or one the database refuses (a rank that changed
//   since the key was checked, or a rank that can't view loot); 401 as above.
//
// - { action: 'upload', data } with the X-Sync-Key header (#1998): what the
//   addon saved in the game, for the Sync app to send after a logout. data is
//   { characters, guildData } as the addon keeps them in its saved file. Hands
//   them to upload_game_data() for the key's person and answers { written,
//   refused } (the characters it wrote, and the ones it refused). 400 when data
//   is not an object; 413 when it is too big, so the Sync app does not retry it.
//
// - { action: 'loot', teamId, rows } with the X-Sync-Key header (#2006):
//   RCLootCouncil's loot history, for the Sync app to send after a raid. rows
//   are the entries RCLootCouncil's JSON export gives. Hands them to
//   upload_rclc_loot() as the key's person and answers what the import did
//   (inserted, skipped_duplicate, skipped_not_on_roster and the rest). 403 as
//   for export (also when the team's Loot Import is set to the leader only);
//   400 when rows is not a list; 413 as for upload.
//
// Keys and codes are never logged.
import { VERSION } from './version.ts';

export type Access = { device_id: number; person_id: number; teams: Array<{ id: number; name: string }> };

export interface SyncDb {
  redeem(code: string, verifier: string): Promise<{ key?: string; error?: string }>;
  access(key: string): Promise<Access | null>;
  /**
   * "Name-Realm" of the person's own retail characters (#2290): the ones saved from Battle.net first, then their
   * active roster characters. The same character can be in both.
   */
  characters(personId: number): Promise<string[]>;
  /** What the addon saved in the game, written for the person the key belongs to (#1998): { written, refused }. */
  upload(personId: number, data: Record<string, unknown>): Promise<unknown>;
  /**
   * A team's priority export, built for the person the key belongs to (#1996).
   * Null when the database refuses the person for the team (a rank changed since
   * access() read it, or the rank can't view loot); any other failure throws.
   */
  exportFor(personId: number, teamId: number): Promise<unknown | null>;
  /** RCLootCouncil entries imported for the team as the person (#2006). Null when the database refuses, as exportFor. */
  loot(personId: number, teamId: number, rows: unknown[]): Promise<unknown | null>;
}

export type Deps = { db: SyncDb };

// upload_game_data() refuses more than 2,000,000 characters of the jsonb's own text, which has a space after every
// colon and comma, so compact JSON can grow by up to a half or more in the database. These stay well inside it.
export const MAX_UPLOAD_BYTES = 1_000_000;
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 100_000;

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });

/** Each character once, the first spelling kept: "Fxd-Area 52" and "Fxd-Area52" are one, as in name_realm_key. */
function uniqueNames(names: string[]): string[] {
  const byKey = new Map<string, string>();
  for (const name of names) {
    const key = name.replaceAll(' ', '').toLowerCase();
    if (!byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()];
}

/** The request body as text, or null once it passes max bytes (the rest is never read). */
async function readCapped(req: Request, max: number): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length;
  }
  return new TextDecoder().decode(all);
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  // Said before the body is read, so an oversized upload is not parsed at all.
  if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) return reply({ error: 'too_large' }, 413);
  let body: { action?: unknown; code?: unknown; verifier?: unknown; teamId?: unknown; data?: unknown; rows?: unknown };
  // A request with no Content-Length (chunked) skips the check above, so the bytes are counted as they arrive.
  const text = await readCapped(req, MAX_BODY_BYTES);
  if (text === null) return reply({ error: 'too_large' }, 413);
  try {
    body = JSON.parse(text);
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

    if (body?.action === 'teams') {
      // The names are an extra: a failed read leaves them out (never an empty list) and the teams still answer.
      const names = await deps.db.characters(access.person_id).catch((err) => {
        console.error('sync characters failed:', err instanceof Error ? err.message : err);
        return null;
      });
      return reply(names ? { teams: access.teams, characters: uniqueNames(names) } : { teams: access.teams });
    }
    if (body?.action === 'export' || body?.action === 'loot') {
      const teamId = body.teamId;
      if (typeof teamId !== 'number' || !Number.isInteger(teamId)) return reply({ error: 'bad_request' }, 400);
      if (body.action === 'loot' && !Array.isArray(body.rows)) return reply({ error: 'bad_request' }, 400);
      // The database checks again, so a rank that changed since access() read it is also a 403.
      if (!access.teams.some((t) => t.id === teamId)) return reply({ error: 'forbidden' }, 403);
      const data =
        body.action === 'loot'
          ? await deps.db.loot(access.person_id, teamId, body.rows as unknown[])
          : await deps.db.exportFor(access.person_id, teamId);
      return data === null ? reply({ error: 'forbidden' }, 403) : reply(data);
    }
    if (body?.action === 'upload') {
      const data = body.data;
      if (typeof data !== 'object' || data === null || Array.isArray(data)) return reply({ error: 'bad_request' }, 400);
      if (new TextEncoder().encode(JSON.stringify(data)).length > MAX_UPLOAD_BYTES)
        return reply({ error: 'too_large' }, 413);
      return reply(await deps.db.upload(access.person_id, data as Record<string, unknown>));
    }
    return reply({ error: 'unknown_action' }, 400);
  } catch (err) {
    console.error('sync failed:', err instanceof Error ? err.message : err);
    return reply({ error: 'server' }, 500);
  }
}
