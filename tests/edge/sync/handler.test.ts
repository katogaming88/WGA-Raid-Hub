// sync's handler against a fake database: the link trade, the key check on
// every other call, and nothing answered without a linked key.
import { assertEquals } from 'jsr:@std/assert@1';
import { type Access, MAX_UPLOAD_BYTES, type SyncDb, handle } from '../../../supabase/functions/sync/handler.ts';
import { VERSION } from '../../../supabase/functions/sync/version.ts';

const URL = 'http://edge.test/functions/v1/sync';
const ACCESS: Access = { device_id: 7, person_id: 42, teams: [{ id: 1, name: 'Phoenix' }] };

function fakeDb(): SyncDb & {
  redeemed: string[][];
  exported: number[][];
  uploaded: Array<[number, unknown]>;
  looted: Array<[number, number, unknown]>;
} {
  const redeemed: string[][] = [];
  const exported: number[][] = [];
  const uploaded: Array<[number, unknown]> = [];
  const looted: Array<[number, number, unknown]> = [];
  return {
    redeemed,
    exported,
    uploaded,
    looted,
    loot(personId, teamId, rows) {
      looted.push([personId, teamId, rows]);
      return Promise.resolve({ inserted: rows.length, skipped_not_on_roster: 0 });
    },
    // Battle.net's spelling first, then the roster's: the same character twice.
    characters(personId) {
      return Promise.resolve(personId === 42 ? ['Kato-Area 52', 'Alt-Stormrage', 'kato-Area52'] : ['Other-Stormrage']);
    },
    upload(personId, data) {
      uploaded.push([personId, data]);
      return Promise.resolve({ written: ['Kato-Stormrage'], refused: [] });
    },
    exportFor(personId, teamId) {
      exported.push([personId, teamId]);
      return Promise.resolve({ formatVersion: 1, teamId });
    },
    redeem(code, verifier) {
      redeemed.push([code, verifier]);
      if (code !== 'good-code') return Promise.resolve({ error: 'expired' });
      if (verifier !== 'secret') return Promise.resolve({ error: 'wrong_secret' });
      return Promise.resolve({ key: 'wgas_new' });
    },
    access(key) {
      return Promise.resolve(key === 'wgas_good' ? ACCESS : null);
    }
  };
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });

Deno.test('link trades a good code and secret for a key', async () => {
  const res = await handle(post({ action: 'link', code: 'good-code', verifier: 'secret' }), { db: fakeDb() });
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { key: 'wgas_new' });
  assertEquals(res.headers.get('X-WGA-Version'), VERSION);
});

Deno.test('link refuses a wrong secret, an unknown code and a missing field', async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'link', code: 'good-code', verifier: 'nope' }), { db });
  assertEquals([res.status, await res.json()], [400, { error: 'wrong_secret' }]);
  res = await handle(post({ action: 'link', code: 'old', verifier: 'secret' }), { db });
  assertEquals([res.status, await res.json()], [400, { error: 'expired' }]);
  res = await handle(post({ action: 'link', code: 'good-code' }), { db });
  assertEquals(res.status, 400);
  assertEquals(db.redeemed.length, 2);
});

Deno.test("teams answers for a linked key only, with its person's characters once each", async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'teams' }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals(
    [res.status, await res.json()],
    [200, { teams: ACCESS.teams, characters: ['Kato-Area 52', 'Alt-Stormrage'] }]
  );
  res = await handle(post({ action: 'teams' }, { 'X-Sync-Key': 'wgas_unlinked' }), { db });
  assertEquals([res.status, await res.json()], [401, { error: 'unlinked' }]);
  res = await handle(post({ action: 'teams' }), { db });
  assertEquals(res.status, 401);
});

Deno.test('teams still answers when the characters cannot be read, without a characters list', async () => {
  const db = fakeDb();
  db.characters = () => Promise.reject(new Error('connection lost'));
  const res = await handle(post({ action: 'teams' }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [200, { teams: ACCESS.teams }]);
});

Deno.test("export answers a team the key may act for, for the key's own person", async () => {
  const db = fakeDb();
  const res = await handle(post({ action: 'export', teamId: 1 }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [200, { formatVersion: 1, teamId: 1 }]);
  assertEquals(db.exported, [[42, 1]]);
});

Deno.test('export refuses another team, an unlinked key and a team id that is not a whole number', async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'export', teamId: 2 }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [403, { error: 'forbidden' }]);
  res = await handle(post({ action: 'export', teamId: 1 }, { 'X-Sync-Key': 'wgas_unlinked' }), { db });
  assertEquals([res.status, await res.json()], [401, { error: 'unlinked' }]);
  for (const teamId of ['1', 1.5, null, undefined]) {
    res = await handle(post({ action: 'export', teamId }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [400, { error: 'bad_request' }]);
  }
  assertEquals(db.exported, []);
});

Deno.test('an export the database refuses after the key check is a 403, never data', async () => {
  const db = fakeDb();
  db.exportFor = () => Promise.resolve(null);
  const res = await handle(post({ action: 'export', teamId: 1 }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [403, { error: 'forbidden' }]);
});

Deno.test('any other export failure is a server error, never data', async () => {
  const db = fakeDb();
  db.exportFor = () => Promise.reject(new Error('connection lost'));
  const res = await handle(post({ action: 'export', teamId: 1 }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [500, { error: 'server' }]);
});

Deno.test(
  'upload hands the saved data to the person the key belongs to and answers what was written and refused',
  async () => {
    const db = fakeDb();
    const data = { characters: { 'Kato-Stormrage': { sparks: { seenAt: 1, data: 2 } } }, guildData: {} };
    const res = await handle(post({ action: 'upload', data }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [200, { written: ['Kato-Stormrage'], refused: [] }]);
    assertEquals(db.uploaded, [[42, data]]);
  }
);

Deno.test('upload refuses an unlinked key and data that is not an object', async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'upload', data: {} }, { 'X-Sync-Key': 'wgas_unlinked' }), { db });
  assertEquals([res.status, await res.json()], [401, { error: 'unlinked' }]);
  for (const data of [undefined, null, 'text', 5, [1, 2]]) {
    res = await handle(post({ action: 'upload', data }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [400, { error: 'bad_request' }]);
  }
  assertEquals(db.uploaded, []);
});

Deno.test(
  'upload answers 413 for data over the limit, by size and by Content-Length, without calling the database',
  async () => {
    const db = fakeDb();
    const big = { characters: { 'Kato-Stormrage': { note: 'x'.repeat(MAX_UPLOAD_BYTES) } } };
    let res = await handle(post({ action: 'upload', data: big }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [413, { error: 'too_large' }]);
    // Said before the body is read at all.
    res = await handle(
      post({ action: 'upload', data: {} }, { 'X-Sync-Key': 'wgas_good', 'Content-Length': '5000000' }),
      { db }
    );
    assertEquals([res.status, await res.json()], [413, { error: 'too_large' }]);
    assertEquals(db.uploaded, []);
  }
);

Deno.test('a streamed body with no Content-Length is cut off at the cap, not read whole', async () => {
  const db = fakeDb();
  let sent = 0;
  const chunk = new Uint8Array(100_000).fill(120);
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (sent >= 50) return c.close();
      sent++;
      c.enqueue(chunk);
    }
  });
  const req = new Request(URL, {
    method: 'POST',
    body,
    headers: { 'X-Sync-Key': 'wgas_good' },
    duplex: 'half'
  } as RequestInit);
  const res = await handle(req, { db });
  assertEquals([res.status, await res.json()], [413, { error: 'too_large' }]);
  assertEquals(sent < 50, true);
  assertEquals(db.uploaded, []);
});

Deno.test('upload just under the limit goes through', async () => {
  const db = fakeDb();
  const data = { characters: { 'Kato-Stormrage': { note: 'x'.repeat(MAX_UPLOAD_BYTES - 200) } } };
  const res = await handle(post({ action: 'upload', data }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals(res.status, 200);
  assertEquals(db.uploaded.length, 1);
});

Deno.test('a database failure on upload is a server error the Sync app retries', async () => {
  const db = fakeDb();
  db.upload = () => Promise.reject(new Error('connection lost'));
  const res = await handle(post({ action: 'upload', data: {} }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [500, { error: 'server' }]);
});

Deno.test('an unknown action, a GET and a body that is not JSON are refused', async () => {
  const db = fakeDb();
  assertEquals((await handle(post({ action: 'nope' }, { 'X-Sync-Key': 'wgas_good' }), { db })).status, 400);
  assertEquals((await handle(new Request(URL), { db })).status, 405);
  assertEquals((await handle(new Request(URL, { method: 'POST', body: '{' }), { db })).status, 400);
});

Deno.test("loot hands the entries to the key's person for the team and answers what the import did", async () => {
  const db = fakeDb();
  const rows = [{ player: 'Kato-Stormrage', id: '1792638897-12' }];
  const res = await handle(post({ action: 'loot', teamId: 1, rows }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [200, { inserted: 1, skipped_not_on_roster: 0 }]);
  assertEquals(db.looted, [[42, 1, rows]]);
});

Deno.test('loot refuses another team, an unlinked key, a bad team id and rows that are not a list', async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'loot', teamId: 2, rows: [] }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [403, { error: 'forbidden' }]);
  res = await handle(post({ action: 'loot', teamId: 1, rows: [] }, { 'X-Sync-Key': 'wgas_unlinked' }), { db });
  assertEquals([res.status, await res.json()], [401, { error: 'unlinked' }]);
  for (const teamId of ['1', 1.5, null]) {
    res = await handle(post({ action: 'loot', teamId, rows: [] }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [400, { error: 'bad_request' }]);
  }
  for (const rows of [{}, 'x', null, undefined]) {
    res = await handle(post({ action: 'loot', teamId: 1, rows }, { 'X-Sync-Key': 'wgas_good' }), { db });
    assertEquals([res.status, await res.json()], [400, { error: 'bad_request' }]);
  }
  assertEquals(db.looted, []);
});

Deno.test('a loot upload the database refuses is a 403, and any other failure a server error', async () => {
  const db = fakeDb();
  db.loot = () => Promise.resolve(null);
  let res = await handle(post({ action: 'loot', teamId: 1, rows: [] }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [403, { error: 'forbidden' }]);
  db.loot = () => Promise.reject(new Error('connection lost'));
  res = await handle(post({ action: 'loot', teamId: 1, rows: [] }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [500, { error: 'server' }]);
});
