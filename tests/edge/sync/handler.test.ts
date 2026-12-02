// sync's handler against a fake database: the link trade, the key check on
// every other call, and nothing answered without a linked key.
import { assertEquals } from 'jsr:@std/assert@1';
import { type Access, type SyncDb, handle } from '../../../supabase/functions/sync/handler.ts';
import { VERSION } from '../../../supabase/functions/sync/version.ts';

const URL = 'http://edge.test/functions/v1/sync';
const ACCESS: Access = { device_id: 7, person_id: 42, teams: [{ id: 1, name: 'Phoenix' }] };

function fakeDb(): SyncDb & { redeemed: string[][] } {
  const redeemed: string[][] = [];
  return {
    redeemed,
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

Deno.test('teams answers for a linked key only', async () => {
  const db = fakeDb();
  let res = await handle(post({ action: 'teams' }, { 'X-Sync-Key': 'wgas_good' }), { db });
  assertEquals([res.status, await res.json()], [200, { teams: ACCESS.teams }]);
  res = await handle(post({ action: 'teams' }, { 'X-Sync-Key': 'wgas_unlinked' }), { db });
  assertEquals([res.status, await res.json()], [401, { error: 'unlinked' }]);
  res = await handle(post({ action: 'teams' }), { db });
  assertEquals(res.status, 401);
});

Deno.test('an unknown action, a GET and a body that is not JSON are refused', async () => {
  const db = fakeDb();
  assertEquals((await handle(post({ action: 'nope' }, { 'X-Sync-Key': 'wgas_good' }), { db })).status, 400);
  assertEquals((await handle(new Request(URL), { db })).status, 405);
  assertEquals((await handle(new Request(URL, { method: 'POST', body: '{' }), { db })).status, 400);
});
