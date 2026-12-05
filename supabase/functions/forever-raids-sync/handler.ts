// forever-raids-sync (#2002): once a day, reads WoW: Forever's raids and their
// player counts from the game's own Map table on wago.tools and saves them to
// forever_raids. Blizzard's API has no Forever raid data. index.ts only
// serves this; deps are passed in so tests/edge can drive it offline.
import { parse } from 'jsr:@std/csv@1';
import { VERSION } from './version.ts';

export type Raid = { id: number; name: string; max_players: number };

export type Deps = {
  env: { get(name: string): string | undefined };
  fetch: typeof fetch;
  // Adds new raids and renames known ones, matched by map id. Never deletes.
  save(raids: Raid[]): Promise<{ error: { message: string } | null }>;
};

// wago.tools names the WoW: Forever product wowf.
const BUILDS_URL = 'https://wago.tools/api/builds';
const mapUrl = (build: string) => `https://wago.tools/db2/Map/csv?build=${encodeURIComponent(build)}`;

// The Map table's raids: InstanceType 2. A raid with MaxPlayers 0 has no size
// in the game files yet and is left out until it has one, as is a name longer
// than the table takes, so one odd row can't stop the whole save.
export function parseRaids(csv: string): Raid[] {
  const rows = parse(csv, { skipFirstRow: true }) as Record<string, string>[];
  return rows
    .filter((r) => r.InstanceType === '2')
    .map((r) => ({ id: Number(r.ID), name: (r.MapName_lang ?? '').trim(), max_players: Number(r.MaxPlayers) }))
    .filter(
      (r) => Number.isInteger(r.id) && r.name && r.name.length <= 80 && r.max_players >= 1 && r.max_players <= 40
    );
}

// The newest Forever build, which wago.tools lists first.
export function latestBuild(builds: unknown): string | null {
  const list = (builds as Record<string, { version?: string }[]> | null)?.wowf;
  return Array.isArray(list) && typeof list[0]?.version === 'string' ? list[0].version : null;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const secret = deps.env.get('OPTIONAL_RSVP_REMINDERS_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) {
    return json({ success: false, error: 'Not authorized' }, 401);
  }
  try {
    const builds = await deps.fetch(BUILDS_URL);
    if (!builds.ok) return json({ success: false, error: `wago.tools builds answered ${builds.status}` }, 502);
    const build = latestBuild(await builds.json());
    if (!build) return json({ success: false, error: 'wago.tools lists no WoW: Forever build' }, 502);

    const map = await deps.fetch(mapUrl(build));
    if (!map.ok) return json({ success: false, error: `wago.tools Map answered ${map.status}` }, 502);
    const raids = parseRaids(await map.text());
    // An empty list means the file changed shape, not that every raid went.
    if (!raids.length) return json({ success: false, error: `No raids read from build ${build}` }, 502);

    const { error } = await deps.save(raids);
    if (error) return json({ success: false, error: error.message }, 500);
    return json({ success: true, build, raids: raids.length });
  } catch (e) {
    console.error('forever-raids-sync error:', e instanceof Error ? e.message : e);
    return json({ success: false, error: 'Something went wrong' }, 500);
  }
}
