// boe-sold-webhook's handler against injected dependencies (#1006): the
// gate, the reads, the response codes and the one post. Refusals are
// asserted as the exact body, decided before the split, so a stub that
// throws cannot satisfy any of them by naming its subject.
import { assertEquals } from 'jsr:@std/assert@1';
import { handle } from '../../../supabase/functions/boe-sold-webhook/handler.ts';
import { soldPost } from '../../../supabase/functions/boe-sold-webhook/format.ts';
import { API, CHANNEL_GONE, NO_CHANNEL, NO_TOKEN } from '../../../supabase/functions/_shared/boe-post.ts';
import { VERSION } from '../../../supabase/functions/boe-sold-webhook/version.ts';
import {
  BOT_TOKEN,
  FINDER_ID,
  LOCAL_STACK_SUPABASE_URL,
  MANAGER_AUTH,
  MANAGER_ID,
  PRODUCTION_SUPABASE_URL,
  SERVER_ID,
  SOLD_CHANNEL_ID,
  SOLD_ROW,
  TEST_WEBHOOK_URL,
  envOf,
  local,
  production
} from '../_support/corpus.ts';
import { fakeDb, testDeps } from '../_support/deps.ts';
import { discordChannel, discordError, discordNoContent } from '../_support/fetch.ts';

const URL = 'http://edge.test/functions/v1/boe-sold-webhook';

function post(body: unknown, headers: Record<string, string> = { Authorization: MANAGER_AUTH }) {
  return new Request(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

async function json(res: Response) {
  return { status: res.status, body: await res.json() };
}

// The two answers a post needs: the channel, then the message.
const posts = () => [discordChannel(SERVER_ID), discordNoContent()];
const SEND_URL = `${API}/channels/${SOLD_CHANNEL_ID}/messages`;

// A sold row, a manager at the keyboard, the finder resolved, one manager
// with an id, the channel in its server, and Discord taking the post.
function happyPath() {
  const db = fakeDb({ rows: [SOLD_ROW], finderId: FINDER_ID, managerIds: [MANAGER_ID] });
  return testDeps({ db, responses: posts() });
}

Deno.test('OPTIONS answers the CORS preflight without touching anything', async () => {
  const { deps, calls, db } = happyPath();
  const res = await handle(new Request(URL, { method: 'OPTIONS' }), deps);
  assertEquals(res.status, 200);
  assertEquals(await res.text(), 'ok');
  assertEquals(res.headers.get('Access-Control-Allow-Origin'), '*');
  assertEquals(res.headers.get('Access-Control-Allow-Headers'), 'authorization, x-client-info, apikey, content-type');
  assertEquals(res.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
  // #971: the version travels on every response, the preflight included,
  // and Expose-Headers is what lets a browser read it at all.
  assertEquals(res.headers.get('X-WGA-Version'), VERSION);
  assertEquals(res.headers.get('Access-Control-Expose-Headers'), 'X-WGA-Version');
  assertEquals(db.calls, []);
  assertEquals(calls, []);
});

Deno.test('a body with no id, or one that is not a number, is a 400', async () => {
  const { deps } = happyPath();
  assertEquals(await json(await handle(post({}), deps)), {
    status: 400,
    body: { success: false, error: 'Missing id' }
  });
  for (const id of ['abc', '', true, [], [2], '2 ', 1.5, 0, -1, null]) {
    assertEquals(
      await json(await handle(post({ id }), deps)),
      { status: 400, body: { success: false, error: 'Missing id' } },
      JSON.stringify(id)
    );
  }
});

Deno.test('no Authorization header is a 401 before any read', async () => {
  const { deps, calls, db } = happyPath();
  const res = await handle(post({ id: 41 }, {}), deps);
  assertEquals(await json(res), { status: 401, body: { success: false, error: 'Not authorized' } });
  assertEquals(db.calls, []);
  assertEquals(calls, []);
});

Deno.test('a header with no session behind it is a 401', async () => {
  const db = fakeDb({ user: null, rows: [SOLD_ROW] });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 401, body: { success: false, error: 'Not authorized' } });
  assertEquals(
    db.calls.map((c) => c.method),
    ['getUser']
  );
  assertEquals(calls, []);
});

Deno.test(
  'a caller who records BoE only in another guild is a 403 on this find, and nothing posts (#1647)',
  async () => {
    const db = fakeDb({ boeTeamIds: [7], rows: [SOLD_ROW] });
    const { deps, calls } = testDeps({ db, responses: posts() });
    const res = await handle(post({ id: 41 }), deps);
    assertEquals(await json(res), { status: 403, body: { success: false, error: 'Not authorized' } });
    assertEquals(
      db.calls.some((c) => c.method === 'resolveFinderDiscordId'),
      false
    );
    assertEquals(calls, []);
  }
);

Deno.test('a signed-in caller who records BoE nowhere and is not a site admin is a 403, with no row read', async () => {
  const db = fakeDb({ boeTeamIds: [], siteAdmin: false, rows: [SOLD_ROW] });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 403, body: { success: false, error: 'Not authorized' } });
  assertEquals(
    db.calls.some((c) => c.method === 'readSale'),
    false
  );
  assertEquals(calls, []);
});

Deno.test('a site admin without the manager grant passes the gate', async () => {
  const db = fakeDb({ boeTeamIds: [], siteAdmin: true, rows: [SOLD_ROW], finderId: FINDER_ID });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true } });
  assertEquals(calls.length, 2);
});

Deno.test('a guild with its sold posts off posts nothing and pings nobody', async () => {
  const db = fakeDb({ rows: [SOLD_ROW], channel: null });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true, skipped: true, reason: NO_CHANNEL } });
  assertEquals(calls, []);
});

Deno.test('with no bot token the answer says so', async () => {
  const db = fakeDb({ rows: [SOLD_ROW] });
  const { deps, calls } = testDeps({ db, env: production(), responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: false, error: NO_TOKEN } });
  assertEquals(calls, []);
});

Deno.test('a channel that is gone, or is in another server, gets no post', async () => {
  for (const answer of [discordChannel('999999999999999999'), discordError(404), discordError(403)]) {
    const db = fakeDb({ rows: [SOLD_ROW] });
    const { deps, calls } = testDeps({ db, responses: [answer, discordNoContent()] });
    const res = await handle(post({ id: 41 }), deps);
    assertEquals(await json(res), { status: 200, body: { success: false, error: CHANNEL_GONE } });
    assertEquals(calls.length, 1);
  }
});

Deno.test('a failed row read is a 500 that names the read, not the cause', async () => {
  const db = fakeDb({ readFails: 'connection reset' });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 500, body: { success: false, error: 'Could not read the find' } });
  assertEquals(calls, []);
});

Deno.test('an id with no row is a 404', async () => {
  const db = fakeDb({ rows: [SOLD_ROW] });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 42 }), deps);
  assertEquals(await json(res), { status: 404, body: { success: false, error: 'No such find' } });
  assertEquals(calls, []);
});

Deno.test("another guild's sale asks for that guild's channel and managers, never We Go Again's (#1695)", async () => {
  const db = fakeDb({ boeTeamIds: [9], rows: [{ ...SOLD_ROW, team_id: 9, guild_id: 2 }] });
  const { deps } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true } });
  for (const method of ['soldChannel', 'managerDiscordIds']) {
    assertEquals(db.calls.find((c) => c.method === method)?.args, [2], method);
  }
});

Deno.test('the find is read on the caller’s own session', async () => {
  const { deps, db } = testDeps({ db: fakeDb({ rows: [SOLD_ROW] }), responses: posts() });
  await handle(post({ id: 41 }), deps);
  assertEquals(db.calls.find((c) => c.method === 'readSale')?.args, [MANAGER_AUTH, 41]);
});

Deno.test('a row that is no longer sold posts nothing and says why', async () => {
  const db = fakeDb({ rows: [{ ...SOLD_ROW, status: 'paid' }] });
  const { deps, calls } = testDeps({ db, responses: posts() });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true, skipped: true, reason: 'not sold' } });
  assertEquals(calls, []);
});

Deno.test('a sold row posts the pinned body once, as the bot, in the picked channel', async () => {
  const { deps, calls, db } = happyPath();
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true } });
  assertEquals(
    calls.map((c) => `${c.method} ${c.url}`),
    [`GET ${API}/channels/${SOLD_CHANNEL_ID}`, `POST ${SEND_URL}`]
  );
  assertEquals(calls[1].headers['authorization'], 'Bot ' + BOT_TOKEN);
  assertEquals(calls[1].headers['content-type'], 'application/json');
  assertEquals(JSON.parse(calls[1].body ?? ''), soldPost(SOLD_ROW, FINDER_ID, [MANAGER_ID]));
  // The later steps ran, on the right client: the finder resolves on the
  // caller's own session and the manager list is read after it.
  assertEquals(
    db.calls.map((c) => c.method),
    [
      'getUser',
      'recordBoeTeamIds',
      'isSiteAdmin',
      'readSale',
      'soldChannel',
      'resolveFinderDiscordId',
      'managerDiscordIds'
    ]
  );
  assertEquals(db.calls[5].args, [MANAGER_AUTH, 41]);
});

Deno.test('an unresolved finder is posted by name with nobody allowed to ping', async () => {
  const db = fakeDb({ rows: [SOLD_ROW], finderId: null, managerIds: [MANAGER_ID] });
  const { deps, calls } = testDeps({ db, responses: posts() });
  await handle(post({ id: 41 }), deps);
  assertEquals(JSON.parse(calls[1].body ?? ''), soldPost(SOLD_ROW, null, [MANAGER_ID]));
});

Deno.test('a Discord error is reported with its status and is not a thrown failure', async () => {
  const db = fakeDb({ rows: [SOLD_ROW], finderId: FINDER_ID, managerIds: [MANAGER_ID] });
  const { deps } = testDeps({ db, responses: [discordChannel(SERVER_ID), discordError(500)] });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: false, error: 'Discord responded with 500' } });
});

Deno.test('a rate limit is waited out and the post tried once more', async () => {
  const db = fakeDb({ rows: [SOLD_ROW] });
  const limited = () => new Response(JSON.stringify({ retry_after: 0.5 }), { status: 429 });
  const once = testDeps({ db, responses: [discordChannel(SERVER_ID), limited(), discordNoContent()] });
  assertEquals((await json(await handle(post({ id: 41 }), once.deps))).body, { success: true });
  assertEquals(once.calls.length, 3);
  const twice = testDeps({ db, responses: [discordChannel(SERVER_ID), limited(), limited()] });
  assertEquals((await json(await handle(post({ id: 41 }), twice.deps))).body, {
    success: false,
    error: 'Discord responded with 429'
  });
});

Deno.test('a post Discord took is never reported as failed, even when its answer breaks off', async () => {
  const db = fakeDb({ rows: [SOLD_ROW] });
  const broken = new Response(new ReadableStream({ start: (c) => c.error(new Error('timed out')) }), { status: 200 });
  const { deps } = testDeps({ db, responses: [discordChannel(SERVER_ID), broken] });
  assertEquals((await json(await handle(post({ id: 41 }), deps))).body, { success: true });
});

Deno.test('a body that is not JSON is the catch-all: a 200 that says it failed', async () => {
  const { deps, calls } = happyPath();
  const res = await handle(post('not json'), deps);
  const { status, body } = await json(res);
  assertEquals(status, 200);
  assertEquals(body.success, false);
  assertEquals(typeof body.error, 'string');
  assertEquals(calls, []);
});

Deno.test('the harness runs as production unless a case says otherwise', () => {
  const { deps } = testDeps();
  assertEquals(deps.env.get('SUPABASE_URL'), PRODUCTION_SUPABASE_URL);
});

Deno.test('the local preset alone is enough to post: it carries the test webhook', async () => {
  const db = fakeDb({ rows: [SOLD_ROW], finderId: FINDER_ID, managerIds: [MANAGER_ID] });
  const { deps, calls } = testDeps({ db, env: local(), responses: [discordNoContent()] });
  const res = await handle(post({ id: 41 }), deps);
  assertEquals(await json(res), { status: 200, body: { success: true } });
  assertEquals(
    calls.map((c) => c.url),
    [TEST_WEBHOOK_URL]
  );
});

Deno.test(
  'on a local stack the sold post goes to the test webhook, marked, with nobody pinged, and never as the bot',
  async () => {
    const db = fakeDb({ rows: [SOLD_ROW], finderId: FINDER_ID, managerIds: [MANAGER_ID] });
    const { deps, calls } = testDeps({
      db,
      env: local({ DISCORD_BOT_TOKEN: BOT_TOKEN }),
      responses: [discordNoContent()]
    });
    const res = await handle(post({ id: 41 }), deps);
    assertEquals(await json(res), { status: 200, body: { success: true } });
    assertEquals(calls.length, 1);
    assertEquals(calls[0].url, TEST_WEBHOOK_URL);
    assertEquals(JSON.parse(calls[0].body ?? ''), soldPost(SOLD_ROW, FINDER_ID, [MANAGER_ID], 'local'));
  }
);

Deno.test(
  'on a local stack with no test webhook the post is skipped naming it, after the gate and before the row read',
  async () => {
    const db = fakeDb({ rows: [SOLD_ROW] });
    // Built without the preset, since a preset cannot unset the test webhook.
    const { deps, calls } = testDeps({
      db,
      env: envOf({ SUPABASE_URL: LOCAL_STACK_SUPABASE_URL, DISCORD_BOT_TOKEN: BOT_TOKEN }),
      responses: [discordNoContent()]
    });
    const res = await handle(post({ id: 41 }), deps);
    assertEquals(await json(res), {
      status: 200,
      body: { success: true, skipped: true, reason: 'DISCORD_TEST_WEBHOOK_URL is not set on this local stack' }
    });
    assertEquals(
      db.calls.map((c) => c.method),
      ['getUser', 'recordBoeTeamIds', 'isSiteAdmin']
    );
    assertEquals(calls, []);
  }
);
