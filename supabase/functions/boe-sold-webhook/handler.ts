// boe-sold-webhook (#873): posts to Discord when a BoE sells, so the finder
// hears it from the channel rather than from a manager remembering to tell
// them. js/boe-manage.js's confirmBoeSale() invokes this after
// boe_record_sale lands, fire and forget -- the row update is the write of
// record, this is a best-effort notification, the same stance as the found
// post in js/boe.js.
//
// Both BoE functions take a row id and post what the database says about it
// (boe-webhook since #956). This one is gated on top of that: a sale is news
// an open endpoint would let anyone announce, so the gate is the same pair
// boe_record_sale itself requires, admitting exactly the people who could
// have caused this message legitimately. The found post stays open because
// its caller is the public report card, and its own replay guard is the
// found_posted_at claim rather than a credential.
//
// handle() takes its reads, its fetch and its environment as an argument
// (#1006), so tests/edge/ runs it against plain objects; deps.ts supplies the
// real ones and index.ts is the one line that serves it. The text of the
// post is format.ts.
import { type SaleRow, soldPost } from './format.ts';
import { type BoeChannel, boeId, NO_CHANNEL, postBoe, sourceOf } from '../_shared/boe-post.ts';
import { type Env, resolveBot } from '../_shared/discord-destination.ts';
import { VERSION } from './version.ts';

export type { SaleRow };

// One method per read the function performs. Production implements it over
// supabase-js in deps.ts; a test hands in a plain object.
export interface SaleDb {
  getUser(authHeader: string): Promise<{ id: string } | null>;
  // The teams in every guild where the caller may record BoE sales (#1647).
  recordBoeTeamIds(authHeader: string): Promise<number[]>;
  isSiteAdmin(authHeader: string): Promise<boolean>;
  // Throws when the read itself fails; null when no row has the id.
  // Read as the caller, so a find they cannot read is null too.
  readSale(authHeader: string, id: number): Promise<SaleRow | null>;
  resolveFinderDiscordId(authHeader: string, id: number): Promise<string | null>;
  // The find's guild's managers only (#1695).
  managerDiscordIds(guildId: number): Promise<string[]>;
  // Where the guild's sold posts go (#1087); null when it has them off.
  soldChannel(guildId: number): Promise<BoeChannel | null>;
}

export type { Env };

export type Deps = { fetch: typeof fetch; env: Env; db: SaleDb; sleep?: (ms: number) => Promise<unknown> };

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

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const id = boeId((await req.json())?.id);
    if (id === null) {
      return jsonResponse({ success: false, error: 'Missing id' }, 400);
    }

    // The caller's own JWT, so my_guild_permission_team_ids()/is_site_admin()
    // resolve auth.uid() exactly as they would for a direct frontend call (the
    // upload-bio-photo and wcl-sync pattern).
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ success: false, error: 'Not authorized' }, 401);
    }
    const user = await deps.db.getUser(authHeader);
    if (!user) {
      return jsonResponse({ success: false, error: 'Not authorized' }, 401);
    }
    // Refused here when they record BoE nowhere; the find's own team is
    // checked once the row is read, so another guild's recorder is refused
    // too (#1647).
    const [boeTeamIds, isSiteAdmin] = await Promise.all([
      deps.db.recordBoeTeamIds(authHeader),
      deps.db.isSiteAdmin(authHeader)
    ]);
    if (boeTeamIds.length === 0 && isSiteAdmin !== true) {
      return jsonResponse({ success: false, error: 'Not authorized' }, 403);
    }

    // Who posts it is the resolver's call (#1081): the bot on production, the
    // test webhook on a local stack. With no test webhook it no-ops, the way
    // the found function does.
    const dest = resolveBot(deps.env);
    if (dest.kind === 'skip') {
      if (dest.reason) console.warn('boe-sold: skipped, ' + dest.reason);
      return jsonResponse({ success: true, skipped: true, ...(dest.reason ? { reason: dest.reason } : {}) });
    }

    let row: SaleRow | null;
    try {
      row = await deps.db.readSale(authHeader, id);
    } catch (err) {
      console.error('boe-sold-webhook row read failed:', err instanceof Error ? err.message : err);
      return jsonResponse({ success: false, error: 'Could not read the find' }, 500);
    }
    if (!row) {
      return jsonResponse({ success: false, error: 'No such find' }, 404);
    }
    if (isSiteAdmin !== true && !boeTeamIds.includes(row.team_id)) {
      return jsonResponse({ success: false, error: 'Not authorized' }, 403);
    }
    // Only a sold row is news. A replay after Undo Sale, or an id that has
    // since been paid or retired, posts nothing rather than announcing a sale
    // that is no longer standing.
    if (row.status !== 'sold') {
      return jsonResponse({ success: true, skipped: true, reason: 'not sold' });
    }
    // The find's own guild's channel (#1087). No channel is off.
    const channel = dest.kind === 'bot' ? await deps.db.soldChannel(row.guild_id) : null;
    if (dest.kind === 'bot' && !channel) {
      return jsonResponse({ success: true, skipped: true, reason: NO_CHANNEL });
    }

    // The finder's Discord id, in one call (#918): the id stamped on the row
    // at submit when they were signed in (#889), else their claimed
    // character's member row, else a guild-wide name match, which is what
    // reaches somebody who reported a find while raiding with another team.
    // Null when nothing matches or when one name reaches two different
    // people, and the finder's name renders in bold with no ping instead.
    // On the caller's session rather than the service role, so the
    // function's own gate does real work.
    const finderId = await deps.db.resolveFinderDiscordId(authHeader, id);

    // The manager list is read at post time, so it follows the grant without
    // anyone editing this file.
    const managerIds = await deps.db.managerDiscordIds(row.guild_id);

    const problem = await postBoe(deps, dest, channel, soldPost(row, finderId, managerIds, sourceOf(dest)));
    if (problem) {
      console.error('boe-sold not posted for guild ' + row.guild_id + ': ' + problem);
      return jsonResponse({ success: false, error: problem });
    }

    // Once per post Discord took, never the URL.
    console.info('boe-sold posted: ' + sourceOf(dest));
    return jsonResponse({ success: true });
  } catch (err) {
    console.error('boe-sold-webhook error:', err);
    return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' });
  }
}
