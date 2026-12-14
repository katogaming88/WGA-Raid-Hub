// wcl-sync's daily Recommended setup run (#1935): for each boss of the
// current season, the 1,000 fastest Mythic kills on Warcraft Logs, counted
// by how many of each role they brought, into boss_setups. Warcraft Logs is
// a scripted fetch; the database is the few supabase-js calls the run makes.
import { assertEquals } from 'jsr:@std/assert@1';
import { type Deps, handle, tallySetups } from '../../../supabase/functions/wcl-sync/handler.ts';

type Row = Record<string, any>;

function fakeDb(tables: Record<string, Row[]>) {
  const rpcCalls: string[] = [];
  function from(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    let op: { kind: 'select' } | { kind: 'delete' } | { kind: 'insert'; rows: Row[] } = { kind: 'select' };
    const rows = () => (tables[table] ??= []);
    const run = () => {
      if (op.kind === 'insert') {
        rows().push(...op.rows);
        return { data: null, error: null };
      }
      const hit = rows().filter((r) => filters.every((f) => f(r)));
      if (op.kind === 'delete') {
        tables[table] = rows().filter((r) => !hit.includes(r));
        return { data: null, error: null };
      }
      return { data: hit, error: null };
    };
    const builder: any = {
      select: () => builder,
      order: () => builder,
      // 'raid_zones.season' reads the embedded zone's column.
      eq: (col: string, value: unknown) => (
        filters.push((r) => (col.includes('.') ? r[col.split('.')[0]]?.[col.split('.')[1]] : r[col]) === value),
        builder
      ),
      delete: () => ((op = { kind: 'delete' }), builder),
      insert: (input: Row[]) => ((op = { kind: 'insert', rows: input }), builder),
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject)
    };
    return builder;
  }
  const client = {
    from,
    rpc(name: string, args?: { p_encounter_id: number; p_rows: Row[] }) {
      rpcCalls.push(name);
      if (name === 'replace_boss_setups' && args) {
        const kept = (tables.boss_setups ??= []).filter((r) => r.encounter_id !== args.p_encounter_id);
        tables.boss_setups = [...kept, ...args.p_rows.map((r) => ({ encounter_id: args.p_encounter_id, ...r }))];
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve(
        name === 'current_season' ? { data: 'MID2', error: null } : { data: null, error: { message: 'no ' + name } }
      );
    }
  };
  return { client, tables, rpcCalls };
}

// encounter -> pages of rankings; 'fail' answers that boss with an error.
function wcl(pages: Record<number, Row[][] | 'fail'>) {
  const queries: string[] = [];
  const respond = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
  const fetch = (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.endsWith('/oauth/token')) return respond({ access_token: 'wcl-token' });
    const query: string = JSON.parse(String(init?.body)).query;
    if (query.includes('rateLimitData')) {
      return respond({ data: { rateLimitData: { limitPerHour: 3600, pointsSpentThisHour: 0, pointsResetIn: 60 } } });
    }
    queries.push(query);
    const id = Number(/encounter\(id: (\d+)\)/.exec(query)?.[1]);
    const page = Number(/page: (\d+)/.exec(query)?.[1]);
    const boss = pages[id];
    if (boss === 'fail') {
      return respond({ data: { worldData: { encounter: { fightRankings: { error: 'Too many requests' } } } } });
    }
    const list = boss ?? [];
    return respond({
      data: {
        worldData: {
          encounter: {
            fightRankings: { page, hasMorePages: page < list.length, rankings: list[page - 1] ?? [] }
          }
        }
      }
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, queries };
}

const SECRET = 'cron-secret';
const kill = (tanks: number, healers: number, melee: number, ranged: number) => ({ tanks, healers, melee, ranged });

function run(tables: Record<string, Row[]>, pages: Record<number, Row[][] | 'fail'>, body = '{"job": "bossSetups"}') {
  const db = fakeDb(tables);
  const w = wcl(pages);
  const deps: Deps = {
    supabase() {
      throw new Error('the daily run must not build a caller client');
    },
    service: () => db.client as any,
    cronSecret: SECRET,
    io: { fetch: w.fetch, env: () => 'x' }
  };
  const req = new Request('http://edge.test/functions/v1/wcl-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-cron-secret': SECRET },
    body
  });
  return { db, w, response: handle(req, deps) };
}

const BOSSES = [
  { id: 1769, wcl_encounter_id: 3445, raid_zones: { season: 'MID2' } },
  { id: 1772, wcl_encounter_id: 3420, raid_zones: { season: 'MID2' } },
  { id: 900, wcl_encounter_id: 2999, raid_zones: { season: 'MID1' } }
];

Deno.test('tallySetups: kills by how many of each role they brought, a missing count left out of its role only', () => {
  const rows = tallySetups(7, [kill(2, 4, 6, 8), kill(2, 4, 5, 9), { tanks: 2, healers: 3, melee: 6 }]);
  assertEquals(rows, [
    { encounter_id: 7, role: 'Tank', raiders: 2, kills: 3 },
    { encounter_id: 7, role: 'Heal', raiders: 3, kills: 1 },
    { encounter_id: 7, role: 'Heal', raiders: 4, kills: 2 },
    { encounter_id: 7, role: 'Melee', raiders: 5, kills: 1 },
    { encounter_id: 7, role: 'Melee', raiders: 6, kills: 2 },
    { encounter_id: 7, role: 'Ranged', raiders: 8, kills: 1 },
    { encounter_id: 7, role: 'Ranged', raiders: 9, kills: 1 }
  ]);
});

Deno.test(
  'the daily job reads every page of the current season bosses, Mythic by speed, and replaces their rows',
  async () => {
    const tables = {
      raid_encounters: BOSSES,
      boss_setups: [
        { encounter_id: 1769, role: 'Tank', raiders: 3, kills: 50 },
        { encounter_id: 900, role: 'Tank', raiders: 2, kills: 10 }
      ]
    };
    const { db, w, response } = run(tables, {
      3445: [[kill(2, 4, 6, 8), kill(2, 4, 6, 8)], [kill(2, 3, 7, 8)]],
      3420: [[kill(2, 4, 5, 9)]]
    });
    const body = await (await response).json();
    assertEquals(body, { success: true, bosses: { 1769: 3, 1772: 1 } });
    // Two pages for the first boss, one for the second; last season's boss untouched.
    assertEquals(w.queries.length, 3);
    for (const q of w.queries) {
      assertEquals(q.includes('difficulty: 5') && q.includes('metric: speed'), true);
    }
    assertEquals(
      db.tables.boss_setups.filter((r) => r.encounter_id === 1769 && r.role === 'Tank'),
      [{ encounter_id: 1769, role: 'Tank', raiders: 2, kills: 3 }]
    );
    assertEquals(db.tables.boss_setups.filter((r) => r.encounter_id === 900).length, 1);
    // The hourly attendance run did not run.
    assertEquals(db.rpcCalls, ['current_season', 'replace_boss_setups', 'replace_boss_setups']);
  }
);

Deno.test('a boss with no kills, or a refused one, keeps the rows it had; the next boss still runs', async () => {
  const kept = { encounter_id: 1769, role: 'Tank', raiders: 2, kills: 40 };
  const { db, response } = run({ raid_encounters: BOSSES, boss_setups: [kept] }, { 3445: 'fail', 3420: [] });
  const body = await (await response).json();
  assertEquals(body, { success: true, bosses: { 1769: 'Too many requests', 1772: 0 } });
  assertEquals(db.tables.boss_setups, [kept]);
});

Deno.test('stops at page 20, the most Warcraft Logs gives', async () => {
  const pages = Array.from({ length: 25 }, () => [kill(2, 4, 6, 8)]);
  const { w, response } = run({ raid_encounters: [BOSSES[0]] }, { 3445: pages });
  const body = await (await response).json();
  assertEquals(body.bosses, { 1769: 20 });
  assertEquals(w.queries.length, 20);
});
