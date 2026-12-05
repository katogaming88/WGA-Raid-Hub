// #2002: forever-raids-sync reads WoW: Forever's raids from the game's Map
// table on wago.tools and saves them. Offline: fetch and save are fakes.
import { assertEquals } from 'jsr:@std/assert@1';
import { handle, latestBuild, parseRaids, type Raid } from '../../../supabase/functions/forever-raids-sync/handler.ts';

// The Map table's shape, cut to the columns read plus one around them.
const CSV = [
  'ID,Directory,MapName_lang,InstanceType,MaxPlayers',
  "249,OnyxiaLairInstance,Onyxia's Lair,2,40",
  "309,Zul'gurub,Zul'Gurub,2,20",
  '2804,CrystalVale,The Crystal Vale,2,0',
  '36,DeadminesInstance,Deadmines,1,10',
  '9999,Test,"Raid, With Comma",2,10',
  `8888,Long,${'x'.repeat(81)},2,10`
].join('\n');

Deno.test(
  'reads raids and their sizes, leaving out dungeons, raids with no size yet and names too long to save',
  () => {
    assertEquals(parseRaids(CSV), [
      { id: 249, name: "Onyxia's Lair", max_players: 40 },
      { id: 309, name: "Zul'Gurub", max_players: 20 },
      { id: 9999, name: 'Raid, With Comma', max_players: 10 }
    ]);
  }
);

Deno.test('takes the newest WoW: Forever build, and none when wago.tools lists none', () => {
  assertEquals(
    latestBuild({ wow: [{ version: '12.0' }], wowf: [{ version: '1.60.1.71309' }, { version: '1.60.0' }] }),
    '1.60.1.71309'
  );
  assertEquals(latestBuild({ wow: [] }), null);
  assertEquals(latestBuild(null), null);
});

function deps(over: { map?: string; mapStatus?: number; builds?: unknown; saveError?: string } = {}) {
  const saved: Raid[][] = [];
  const asked: string[] = [];
  return {
    saved,
    asked,
    deps: {
      env: { get: (name: string) => (name === 'OPTIONAL_RSVP_REMINDERS_SECRET' ? 's3cret' : undefined) },
      fetch: ((input: string | URL | Request) => {
        const url = String(input);
        asked.push(url);
        if (url.endsWith('/api/builds')) {
          return Promise.resolve(Response.json(over.builds ?? { wowf: [{ version: '1.60.1.71309' }] }));
        }
        return Promise.resolve(new Response(over.map ?? CSV, { status: over.mapStatus ?? 200 }));
      }) as typeof fetch,
      save: (raids: Raid[]) => {
        saved.push(raids);
        return Promise.resolve({ error: over.saveError ? { message: over.saveError } : null });
      }
    }
  };
}

const call = (secret = 's3cret') =>
  new Request('http://local/forever-raids-sync', { method: 'POST', headers: { 'x-cron-secret': secret } });

Deno.test("saves the newest build's raids", async () => {
  const t = deps();
  const res = await handle(call(), t.deps);
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { success: true, build: '1.60.1.71309', raids: 3 });
  assertEquals(t.asked[1], 'https://wago.tools/db2/Map/csv?build=1.60.1.71309');
  assertEquals(
    t.saved[0].map((r) => r.id),
    [249, 309, 9999]
  );
});

Deno.test('refuses a call without the cron secret, and reads nothing', async () => {
  const t = deps();
  assertEquals((await handle(call('wrong'), t.deps)).status, 401);
  assertEquals(t.asked, []);
});

Deno.test('saves nothing when the file reads no raids, or wago.tools fails', async () => {
  for (const over of [
    { map: 'ID,MapName_lang,InstanceType,MaxPlayers\n36,Deadmines,1,10' },
    { mapStatus: 503 },
    { builds: {} }
  ]) {
    const t = deps(over);
    assertEquals((await handle(call(), t.deps)).status, 502);
    assertEquals(t.saved, []);
  }
});

Deno.test('says so when the save fails', async () => {
  const res = await handle(call(), deps({ saveError: 'permission denied' }).deps);
  assertEquals(res.status, 500);
  assertEquals((await res.json()).error, 'permission denied');
});
