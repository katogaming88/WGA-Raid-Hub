// viserio (#1514) against an in-memory database and a scripted Viserio: the
// cron gate, matching by character, adding, removing, a refused character,
// Viserio being busy, and the officer actions' gate, key check and match.
import { assertEquals } from 'jsr:@std/assert@1';
import {
  COPY_STAYS,
  SAVE_FIRST,
  SENDING,
  type ViserioDb,
  handle
} from '../../../supabase/functions/viserio/handler.ts';
import {
  NOT_IN_SETUP,
  NOT_OURS,
  NO_WEEK,
  type SavedBoss,
  bossKey,
  setupName
} from '../../../supabase/functions/viserio/lineup.ts';
import {
  API,
  KEY_REFUSED,
  SAVE_AGAIN,
  SEND_WINDOW_MS,
  VISERIO_BUSY,
  type Pending,
  charKey
} from '../../../supabase/functions/viserio/viserio.ts';

const URL = 'http://edge.test/functions/v1/viserio';
const SECRET = 'cron-secret';
const GROUP = '0123456789abcdef01234567';
const T = 1;

type Link = { team_member_id: number; viserio_member_id: string; viserio_name: string; matched_by: string };

function pending(over: Partial<Pending> & { team_member_id: number }): Pending {
  return {
    queued_at: '2026-12-10T20:00:00+00:00',
    viserio_member_id: null,
    matched_by: null,
    on_roster: true,
    name: 'Katorri',
    rank: 'raider',
    trial: false,
    role: 'Ranged',
    characters: ['Katorrí-Stormrage'],
    removed_characters: [],
    former_characters: [],
    ...over
  };
}

function fakeDb(
  state: {
    queue?: Pending[];
    links?: Link[];
    key?: boolean;
    manage?: boolean;
    held?: boolean;
    blocked?: string;
    lineup?: boolean;
    setups?: 'night' | 'difficulty';
    saved?: SavedBoss[] | null;
    ours?: string[];
  } = {}
) {
  const ours = new Set(state.ours ?? []);
  const queue = [...(state.queue ?? [])];
  let links = [...(state.links ?? [])];
  const log: string[] = [];
  let finished: string | null | undefined;
  let hasKey = state.key ?? true;
  // The claim's holder: 'other' for a send another call holds.
  let holder: string | null = state.held ? 'other' : null;
  let claims = 0;
  let blocked: string | null = state.blocked ?? null;
  const db: ViserioDb = {
    getUser: (auth) => Promise.resolve(auth === 'Bearer ok' ? { id: 'u1' } : null),
    mayManage: () => Promise.resolve(state.manage ?? true),
    maySendLineup: () => Promise.resolve(state.lineup ?? true),
    lineupSetups: () => Promise.resolve(state.setups ?? 'night'),
    savedLineup: () => Promise.resolve(state.saved === undefined ? null : state.saved),
    ownsSetup: (_t, id) => Promise.resolve(ours.has(id)),
    keepSetup: (_t, id) => {
      ours.add(id);
      return Promise.resolve();
    },
    personId: () => Promise.resolve(7),
    connection: () =>
      Promise.resolve(
        hasKey ? { apiKey: 'team-key', groupId: GROUP, blockedUntil: blocked, sending: holder !== null } : null
      ),
    claim: () => {
      const ok = hasKey && holder === null && !(blocked && Date.parse(blocked) > Date.now());
      if (ok) holder = `claim-${++claims}`;
      return Promise.resolve(ok ? holder : null);
    },
    block: (_t, until) => {
      blocked = until;
      return Promise.resolve();
    },
    replaceKey: (_t, key, group, name) => {
      if (holder !== null) return Promise.resolve(false);
      hasKey = true;
      log.push(`save ${key} ${group} ${name}`, 'queue team');
      return Promise.resolve(true);
    },
    removeKey: () => {
      if (holder !== null) return Promise.resolve(false);
      hasKey = false;
      log.push('remove');
      return Promise.resolve(true);
    },
    queueMember: (_t, m) => {
      const link = links.find((l) => l.team_member_id === m);
      queue.push(
        pending({
          team_member_id: m,
          viserio_member_id: link?.viserio_member_id ?? null,
          matched_by: link?.matched_by ?? null
        })
      );
      return Promise.resolve();
    },
    isMember: (_t, m) => Promise.resolve(m < 100),
    queuedTeams: () => Promise.resolve(queue.length ? [T] : []),
    pending: () => Promise.resolve([...queue]),
    links: () =>
      Promise.resolve(
        links.map(({ team_member_id, viserio_member_id, matched_by }) => ({
          team_member_id,
          viserio_member_id,
          matched_by
        }))
      ),
    refreshLinks: (_t, members) => {
      links = links.filter((l) => members.some((m) => m.memberId === l.viserio_member_id));
      return Promise.resolve();
    },
    setLink: (_t, m, id, name, by) => {
      links = links.filter((l) => l.team_member_id !== m);
      links.push({ team_member_id: m, viserio_member_id: id, viserio_name: name, matched_by: by });
      return Promise.resolve();
    },
    deleteLink: (_t, m) => {
      links = links.filter((l) => l.team_member_id !== m);
      return Promise.resolve();
    },
    dequeue: (_t, m, at) => {
      const i = queue.findIndex((p) => p.team_member_id === m && p.queued_at === at);
      if (i >= 0) queue.splice(i, 1);
      return Promise.resolve();
    },
    finished: (_t, claim, error, until) => {
      // Only the send holding the claim records its outcome and frees it.
      if (claim !== holder) return Promise.resolve();
      finished = error;
      holder = null;
      if (until) blocked = until;
      return Promise.resolve();
    },
    audit: (_t, _u, action) => {
      log.push(action);
      return Promise.resolve();
    }
  };
  return {
    db,
    queue,
    log,
    links: () => links,
    finished: () => finished,
    blocked: () => blocked,
    held: () => holder !== null
  };
}

const member = (memberId: string, displayName: string, chars: string[], rank = 'Raider') => ({
  memberId,
  displayName,
  rank,
  characters: chars.map((c) => ({ playerId: c, name: c.split('-')[0], realm: c.split('-')[1] }))
});

// Viserio, answered by "METHOD path"; each answer may be a list taken in turn.
function fakeViserio(routes: Record<string, Response | Response[]>) {
  const calls: Array<{ key: string; body: any; auth: string | null; idem: string | null }> = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const key = `${req.method} ${req.url.replace(API, '')}`;
    const text = await req.text();
    calls.push({
      key,
      body: text ? JSON.parse(text) : null,
      auth: req.headers.get('Authorization'),
      idem: req.headers.get('Idempotency-Key')
    });
    const answer = routes[key];
    const next = Array.isArray(answer) ? answer.shift() : answer;
    return next ?? new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const roster = (...members: unknown[]) => json({ members });
const R = `GET /v1/groups/${GROUP}/roster`;
const M = `/v1/groups/${GROUP}/roster/members`;

const send = (deps: Parameters<typeof handle>[1], secret = SECRET) =>
  handle(new Request(URL, { method: 'POST', headers: { 'x-cron-secret': secret }, body: '{"action":"send"}' }), deps);
const officer = (deps: Parameters<typeof handle>[1], body: Record<string, unknown>, auth = 'Bearer ok') =>
  handle(
    new Request(URL, {
      method: 'POST',
      headers: { Authorization: auth },
      body: JSON.stringify({ teamId: T, ...body })
    }),
    deps
  );

Deno.test('send refuses a call without the cron secret', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const v = fakeViserio({});
  assertEquals((await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET }, 'wrong')).status, 403);
  assertEquals((await send({ fetch: v.fetch, db: f.db, cronSecret: undefined }, '')).status, 403);
  assertEquals(v.calls.length, 0);
});

Deno.test('a Member Viserio already has by character is updated and linked, keeping its rank', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'])),
    [`PUT ${M}/vm-1`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } })
  });
  assertEquals((await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET })).status, 200);
  const put = v.calls.find((c) => c.key.startsWith('PUT'))!;
  assertEquals(put.auth, 'Bearer team-key');
  assertEquals(put.body, {
    displayName: 'Katorri',
    characters: [{ name: 'Katorrí', realm: 'Stormrage', status: 'main' }],
    mainRole: 'ranged'
  });
  assertEquals(f.links(), [
    { team_member_id: 1, viserio_member_id: 'vm-1', viserio_name: 'Katorri', matched_by: 'character' }
  ]);
  assertEquals(f.queue, []);
  assertEquals(f.finished(), null);
});

Deno.test('a Member Viserio does not have is added once, safe to retry, and linked as added', async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 2, name: 'Newbie', rank: 'officer', characters: ['Newbie-Area 52'] })]
  });
  const v = fakeViserio({
    [R]: roster(),
    [`POST ${M}`]: json({ memberId: 'vm-9', member: { displayName: 'Newbie' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  const post = v.calls.find((c) => c.key.startsWith('POST'))!;
  assertEquals(post.body.rank, 'Officer');
  assertEquals(post.body.characters, [{ name: 'Newbie', realm: 'Area 52', status: 'main' }]);
  assertEquals(post.idem, 'wga-1-2-2026-12-10T20:00:00+00:00');
  assertEquals(f.links()[0].matched_by, 'added');
});

Deno.test('a Member removed outright is found by a character they had and taken off', async () => {
  const f = fakeDb({
    queue: [
      pending({ team_member_id: 3, on_roster: false, name: null, characters: [], removed_characters: ['Gone-Illidan'] })
    ]
  });
  const v = fakeViserio({
    [R]: roster(member('vm-3', 'Gone', ['gone-illidan'])),
    [`DELETE ${M}/vm-3`]: json({ memberId: 'vm-3' })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `DELETE ${M}/vm-3`]
  );
  assertEquals(f.queue, []);
});

Deno.test('a character Viserio refuses is named on the team and leaves the queue', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 4, name: 'Alt' })] });
  const v = fakeViserio({
    [R]: roster(),
    [`POST ${M}`]: json({ error: { code: 'unknown_character', message: 'Unknown character katorrí-stormrage' } }, 400)
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(f.finished(), 'Viserio refused Alt: Unknown character katorrí-stormrage');
  assertEquals(f.queue, []);
});

Deno.test('Viserio busy stops the send and keeps the queue for the next minute', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 5 })] });
  const v = fakeViserio({ [R]: new Response('', { status: 429, headers: { 'Retry-After': '60' } }) });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(f.finished(), VISERIO_BUSY);
  assertEquals(f.queue.length, 1);
});

Deno.test('a Viserio member already paired with another Member is not matched again', async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 6 })],
    links: [{ team_member_id: 1, viserio_member_id: 'vm-1', viserio_name: 'Kat', matched_by: 'officer' }]
  });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'])),
    [`POST ${M}`]: json({ memberId: 'vm-6', member: { displayName: 'Katorri' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(v.calls[1].key, `POST ${M}`);
});

Deno.test('officer actions need a signed-in caller the database lets manage the team', async () => {
  const v = fakeViserio({});
  assertEquals(
    (await officer({ fetch: v.fetch, db: fakeDb().db, cronSecret: SECRET }, { action: 'roster' }, 'Bearer no')).status,
    401
  );
  assertEquals(
    (await officer({ fetch: v.fetch, db: fakeDb({ manage: false }).db, cronSecret: SECRET }, { action: 'disconnect' }))
      .status,
    403
  );
});

Deno.test('connect checks the key with Viserio before saving it, then sends everyone', async () => {
  const bad = fakeDb({ key: false });
  const refused = fakeViserio({ 'GET /v1/groups': new Response('', { status: 401 }) });
  const r1 = await officer(
    { fetch: refused.fetch, db: bad.db, cronSecret: SECRET },
    { action: 'connect', apiKey: 'not-a-real-key' }
  );
  assertEquals(r1.status, 502);
  assertEquals((await r1.json()).error, KEY_REFUSED);
  assertEquals(bad.log, []);

  const good = fakeDb({ key: false });
  const v = fakeViserio({ 'GET /v1/groups': json({ data: [{ groupId: GROUP, name: 'Phoenix' }] }), [R]: roster() });
  const r2 = await officer(
    { fetch: v.fetch, db: good.db, cronSecret: SECRET },
    { action: 'connect', apiKey: ' real-key-1234 ' }
  );
  assertEquals(await r2.json(), { success: true, groupName: 'Phoenix', error: null });
  assertEquals(good.log, [`save real-key-1234 ${GROUP} Phoenix`, 'queue team', 'Viserio Key Added']);
});

Deno.test("match moves a Viserio member to the picked Member and refuses one not on Viserio's roster", async () => {
  const f = fakeDb({
    links: [{ team_member_id: 1, viserio_member_id: 'vm-1', viserio_name: 'Kat', matched_by: 'character' }]
  });
  const v = fakeViserio({
    [R]: [roster(member('vm-1', 'Kat', [])), roster(member('vm-1', 'Kat', [])), roster(member('vm-1', 'Kat', []))],
    [`PUT ${M}/vm-1`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } })
  });
  const deps = { fetch: v.fetch, db: f.db, cronSecret: SECRET };
  assertEquals((await officer(deps, { action: 'match', teamMemberId: 2, viserioMemberId: 'vm-x' })).status, 404);
  assertEquals((await officer(deps, { action: 'match', teamMemberId: 2, viserioMemberId: 'vm-1' })).status, 200);
  assertEquals(
    f.links().map((l) => [l.team_member_id, l.matched_by]),
    [[2, 'officer']]
  );
  assertEquals(f.log, ['Viserio Match Changed']);
});

Deno.test('characters compare across both spellings of a realm', () => {
  assertEquals(charKey('Newbie-Area 52'), charKey('newbie-area52'));
  assertEquals(charKey('Gone-Azjol-Nerub'), charKey('gone-azjolnerub'));
});

Deno.test("Viserio's Retry-After is kept, and nothing calls the group before it", async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 5 })] });
  const v = fakeViserio({ [R]: new Response('', { status: 429, headers: { 'Retry-After': '3600' } }) });
  const deps = { fetch: v.fetch, db: f.db, cronSecret: SECRET };
  await send(deps);
  const wait = Date.parse(f.blocked()!) - Date.now();
  assertEquals(wait > 3500_000 && wait <= 3600_000, true);
  assertEquals(f.held(), false);
  await send(deps);
  assertEquals((await officer(deps, { action: 'roster' })).status, 503);
  assertEquals(v.calls.length, 1);
  assertEquals(f.queue.length, 1);
});

Deno.test('a send another call holds is left alone, so two never overlap', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })], held: true });
  const v = fakeViserio({});
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(v.calls.length, 0);
  assertEquals(f.queue.length, 1);
});

Deno.test('a removal Viserio refuses stays queued and is named on the team', async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 3, on_roster: false, characters: [], removed_characters: ['Gone-Illidan'] })]
  });
  const v = fakeViserio({
    [R]: roster(member('vm-3', 'Gone', ['gone-illidan'])),
    [`DELETE ${M}/vm-3`]: json({ error: { message: 'Not allowed now' } }, 400)
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(f.finished(), 'Viserio refused Gone: Not allowed now');
  assertEquals(f.queue.length, 1);
});

Deno.test('an archived Member is found by an archived character and taken off', async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 8, on_roster: false, characters: [], former_characters: ['Archived-Illidan'] })]
  });
  const v = fakeViserio({
    [R]: roster(member('vm-8', 'Archived', ['archived-illidan'])),
    [`DELETE ${M}/vm-8`]: json({ memberId: 'vm-8' })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `DELETE ${M}/vm-8`]
  );
  assertEquals(f.queue, []);
});

Deno.test('a member Viserio dropped between the roster read and the update is added again', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'])),
    [`PUT ${M}/vm-1`]: json({ error: { message: 'Not found' } }, 404),
    [`POST ${M}`]: json({ memberId: 'vm-2', member: { displayName: 'Katorri' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `PUT ${M}/vm-1`, `POST ${M}`]
  );
  assertEquals(v.calls[2].body.rank, 'Raider');
  assertEquals(
    f.links().map((l) => [l.viserio_member_id, l.matched_by]),
    [['vm-2', 'added']]
  );
  assertEquals(f.queue, []);
});

Deno.test("a queued id now paired with another Member never touches that Member's Viserio entry", async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 1, name: 'Old', viserio_member_id: 'vm-1', characters: ['Old-Illidan'] })],
    links: [{ team_member_id: 2, viserio_member_id: 'vm-1', viserio_name: 'B', matched_by: 'officer' }]
  });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'B', ['bee-illidan'])),
    [`POST ${M}`]: json({ memberId: 'vm-5', member: { displayName: 'Old' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `POST ${M}`]
  );
  assertEquals(f.links().find((l) => l.team_member_id === 2)?.viserio_member_id, 'vm-1');
});

Deno.test("the group's GM is never sent a lower rank", async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1, rank: 'owner' })] });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'], 'GM')),
    [`PUT ${M}/vm-1`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals('rank' in v.calls[1].body, false);
});

Deno.test('a trial goes as Trial, with their role', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1, trial: true, role: 'Heal' })] });
  const v = fakeViserio({
    [R]: roster(),
    [`POST ${M}`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } })
  });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals([v.calls[1].body.rank, v.calls[1].body.mainRole], ['Trial', 'healer']);
});

Deno.test('a key whose Vault secret is gone says to save it again, and frees the send', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const v = fakeViserio({});
  f.db.connection = () => Promise.resolve(null);
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(f.finished(), SAVE_AGAIN);
  assertEquals(f.held(), false);
  assertEquals(v.calls.length, 0);
});

Deno.test("one team's failure doesn't stop the other teams' sends", async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  f.db.queuedTeams = () => Promise.resolve([9, T]);
  const pendingOf = f.db.pending;
  f.db.pending = (teamId) => (teamId === 9 ? Promise.reject(new Error('boom')) : pendingOf(teamId));
  const v = fakeViserio({
    [R]: [roster(), roster()],
    [`POST ${M}`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } })
  });
  const res = await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(res.status, 200);
  assertEquals(f.queue, []);
});

Deno.test("a removal whose queued id now belongs to another Member leaves that Member's entry alone", async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 1, on_roster: false, characters: [], viserio_member_id: 'vm-1' })],
    links: [{ team_member_id: 2, viserio_member_id: 'vm-1', viserio_name: 'B', matched_by: 'officer' }]
  });
  const v = fakeViserio({ [R]: roster(member('vm-1', 'B', ['bee-illidan'])) });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(
    v.calls.map((c) => c.key),
    [R]
  );
  assertEquals(f.queue, []);
});

Deno.test('match queues the Member a Viserio member was taken from, so they are matched or added again', async () => {
  const f = fakeDb({
    links: [{ team_member_id: 1, viserio_member_id: 'vm-1', viserio_name: 'Kat', matched_by: 'character' }]
  });
  const v = fakeViserio({
    [R]: [roster(member('vm-1', 'Kat', [])), roster(member('vm-1', 'Kat', []))],
    [`PUT ${M}/vm-1`]: json({ memberId: 'vm-1', member: { displayName: 'Katorri' } }),
    [`POST ${M}`]: json({ memberId: 'vm-7', member: { displayName: 'Katorri' } })
  });
  await officer(
    { fetch: v.fetch, db: f.db, cronSecret: SECRET },
    { action: 'match', teamMemberId: 2, viserioMemberId: 'vm-1' }
  );
  assertEquals(
    f
      .links()
      .map((l) => [l.team_member_id, l.viserio_member_id])
      .sort(),
    [
      [1, 'vm-7'],
      [2, 'vm-1']
    ]
  );
});

// Member 2 is in Viserio twice (#2125): vm-old, there before us, and vm-copy.
function twice(matched_by: string, removal: Response, held = false) {
  const f = fakeDb({
    held,
    links: [{ team_member_id: 2, viserio_member_id: 'vm-copy', viserio_name: 'Katorri', matched_by }]
  });
  const both = () => roster(member('vm-old', 'Kat', ['oldmain-illidan']), member('vm-copy', 'Katorri', []));
  const v = fakeViserio({
    [R]: [both(), both()],
    [`DELETE ${M}/vm-copy`]: removal,
    [`PUT ${M}/vm-old`]: json({ memberId: 'vm-old', member: { displayName: 'Katorri' } }),
    [`PUT ${M}/vm-copy`]: json({ memberId: 'vm-copy', member: { displayName: 'Katorri' } })
  });
  const pick = (viserioMemberId: string) =>
    officer({ fetch: v.fetch, db: f.db, cronSecret: SECRET }, { action: 'match', teamMemberId: 2, viserioMemberId });
  const link = () => f.links().map((l) => [l.viserio_member_id, l.matched_by]);
  return { f, pick, link, keys: () => v.calls.map((c) => c.key) };
}

Deno.test('match removes the copy we added once the Member is someone else in Viserio (#2125)', async () => {
  // 404: someone already removed it there by hand.
  for (const removal of [json({ memberId: 'vm-copy' }), json({ error: { message: 'Not found' } }, 404)]) {
    const t = twice('added', removal);
    assertEquals((await t.pick('vm-old')).status, 200);
    assertEquals(t.keys(), [R, `DELETE ${M}/vm-copy`, R, `PUT ${M}/vm-old`]);
    assertEquals(t.link(), [['vm-old', 'officer']]);
  }
});

Deno.test('match never removes a Viserio member we did not add, or the one picked (#2125)', async () => {
  for (const [by, pick] of [
    ['character', 'vm-old'],
    ['officer', 'vm-old'],
    ['added', 'vm-copy']
  ]) {
    const t = twice(by, json({ memberId: 'vm-copy' }));
    assertEquals((await t.pick(pick)).status, 200);
    assertEquals(
      t.keys().some((k) => k.startsWith('DELETE')),
      false
    );
    assertEquals(t.link(), [[pick, 'officer']]);
  }
});

Deno.test('a copy Viserio will not remove, or a send running, leaves the match as it was (#2125)', async () => {
  const no = twice('added', json({ error: { message: 'Not allowed now' } }, 400));
  const res = await no.pick('vm-old');
  assertEquals([res.status, (await res.json()).error], [502, `${COPY_STAYS}: Not allowed now`]);
  assertEquals(no.link(), [['vm-copy', 'added']]);
  assertEquals([no.f.log, no.f.queue], [[], []]);

  // A running send would miss the copy and add it again.
  const busy = twice('added', json({ memberId: 'vm-copy' }), true);
  const wait = await busy.pick('vm-old');
  assertEquals([wait.status, (await wait.json()).error], [409, SENDING]);
  assertEquals(busy.keys(), [R]);
  assertEquals(busy.link(), [['vm-copy', 'added']]);
});

Deno.test('a send that fails for another reason keeps a wait Viserio asked for', async () => {
  const until = new Date(Date.now() - 1000).toISOString();
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })], blocked: until });
  const v = fakeViserio({ [R]: new Response('', { status: 503 }) });
  await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(f.finished(), VISERIO_BUSY);
  assertEquals(f.blocked(), until);
});

Deno.test('the key is not removed or replaced while a send holds the team', async () => {
  const f = fakeDb({ held: true });
  const v = fakeViserio({});
  const deps = { fetch: v.fetch, db: f.db, cronSecret: SECRET };
  const off = await officer(deps, { action: 'disconnect' });
  assertEquals([off.status, (await off.json()).error], [409, SENDING]);
  const on = await officer(deps, { action: 'connect', apiKey: 'another-key-5678' });
  assertEquals(on.status, 409);
  assertEquals(v.calls.length, 0);
  assertEquals(f.log, []);
});

Deno.test('a new key waits out a Retry-After Viserio asked for', async () => {
  const f = fakeDb({ blocked: new Date(Date.now() + 60_000).toISOString() });
  const v = fakeViserio({});
  const res = await officer(
    { fetch: v.fetch, db: f.db, cronSecret: SECRET },
    { action: 'connect', apiKey: 'another-key-5678' }
  );
  assertEquals(res.status, 503);
  assertEquals(v.calls.length, 0);
});

Deno.test('a key is not saved when a send claims the team while Viserio checks it', async () => {
  const f = fakeDb({ key: false });
  const v = fakeViserio({ 'GET /v1/groups': json({ data: [{ groupId: GROUP, name: 'Phoenix' }] }) });
  // The send claims between the connect's own check and its save.
  f.db.replaceKey = () => Promise.resolve(false);
  const res = await officer(
    { fetch: v.fetch, db: f.db, cronSecret: SECRET },
    { action: 'connect', apiKey: 'real-key-1234' }
  );
  assertEquals([res.status, (await res.json()).error], [409, SENDING]);
  assertEquals(f.log, []);
});

Deno.test('a send starts no new call after its window, and leaves the rest queued', async () => {
  const f = fakeDb({
    queue: [pending({ team_member_id: 1 }), pending({ team_member_id: 2, characters: ['Two-Illidan'] })]
  });
  const realNow = Date.now;
  let calls = 0;
  const v = fakeViserio({
    [R]: roster(),
    [`POST ${M}`]: [
      json({ memberId: 'vm-1', member: { displayName: 'Katorri' } }),
      json({ memberId: 'vm-2', member: { displayName: 'Two' } })
    ]
  });
  const fetch: typeof globalThis.fetch = (input, init) => {
    // Every call after the first moves the clock past the window.
    if (calls++ > 0) Date.now = () => realNow() + SEND_WINDOW_MS + 1;
    return v.fetch(input, init);
  };
  try {
    await send({ fetch, db: f.db, cronSecret: SECRET });
  } finally {
    Date.now = realNow;
  }
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `POST ${M}`]
  );
  assertEquals(
    f.queue.map((p) => p.team_member_id),
    [2]
  );
});

// Runs a send with the clock moved past the window at the given moment.
async function sendWithClock(f: ReturnType<typeof fakeDb>, fetch: typeof globalThis.fetch, pastAfter: () => boolean) {
  const realNow = Date.now;
  const timed: typeof globalThis.fetch = (input, init) => {
    if (pastAfter()) Date.now = () => realNow() + SEND_WINDOW_MS + 1;
    return fetch(input, init);
  };
  try {
    return await send({ fetch: timed, db: f.db, cronSecret: SECRET });
  } finally {
    Date.now = realNow;
  }
}

Deno.test('a send whose setup ran past the window calls Viserio no more, and frees the team', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const realNow = Date.now;
  // The claim is taken, then the key read is slow.
  const connection = f.db.connection;
  f.db.connection = async (t) => {
    Date.now = () => realNow() + SEND_WINDOW_MS + 1;
    return await connection(t);
  };
  const v = fakeViserio({ [R]: roster() });
  try {
    await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  } finally {
    Date.now = realNow;
  }
  assertEquals(v.calls.length, 0);
  assertEquals(f.queue.length, 1);
  assertEquals(f.held(), false);
});

Deno.test('the add after a 404 is not started past the window, and the Member stays queued', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const v = fakeViserio({
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'])),
    [`PUT ${M}/vm-1`]: json({ error: { message: 'Not found' } }, 404),
    [`POST ${M}`]: json({ memberId: 'vm-2', member: { displayName: 'Katorri' } })
  });
  let n = 0;
  // The PUT (second call) ends past the window.
  await sendWithClock(f, v.fetch, () => ++n === 2);
  assertEquals(
    v.calls.map((c) => c.key),
    [R, `PUT ${M}/vm-1`]
  );
  assertEquals(f.queue.length, 1);
  assertEquals(f.held(), false);
});

Deno.test('the window is counted from before the claim, so a slow claim answer only shortens it', async () => {
  const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
  const realNow = Date.now;
  const claim = f.db.claim;
  f.db.claim = async (t) => {
    // The claim's answer arrives past the window.
    Date.now = () => realNow() + SEND_WINDOW_MS + 1;
    return await claim(t);
  };
  const v = fakeViserio({ [R]: roster() });
  try {
    await send({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  } finally {
    Date.now = realNow;
  }
  assertEquals(v.calls.length, 0);
  assertEquals(f.queue.length, 1);
  assertEquals(f.held(), false);
});

Deno.test(
  'a call with no answer makes the team wait 2 minutes, so a late write lands before the next send',
  async () => {
    const f = fakeDb({ queue: [pending({ team_member_id: 1 })] });
    const fetch = (() => Promise.reject(new DOMException('timed out', 'TimeoutError'))) as typeof globalThis.fetch;
    await send({ fetch, db: f.db, cronSecret: SECRET });
    assertEquals(f.finished(), VISERIO_BUSY);
    const wait = Date.parse(f.blocked()!) - Date.now();
    assertEquals(wait > 110_000 && wait <= 120_000, true);
    assertEquals(f.queue.length, 1);
  }
);

// Send to Viserio (#1514 part 3)

const W = `/v1/groups/${GROUP}/latest-reset`;
const RESET = `/v1/groups/${GROUP}/resets/r1`;
const entry = (id: string, displayName = id) => ({ id, characterId: id, displayName });
const SAVED: SavedBoss[] = [
  {
    name: 'Imperator Averzian',
    skipped: false,
    players: [
      { nameRealm: 'Katorrí-Stormrage', spec: 'Demonology' },
      { nameRealm: 'Newbie-Area 52', spec: null }
    ]
  },
  { name: 'Vorasius', skipped: false, players: [{ nameRealm: 'Katorrí-Stormrage', spec: 'Affliction' }] },
  { name: 'Fallen-King Salhadaar', skipped: true, players: [{ nameRealm: 'Gone-Stormrage', spec: null }] },
  { name: 'Not In Viserio', skipped: false, players: [] }
];
const fullSetup = (inn: string[], bench: string[]) =>
  json({
    inSetupEntries: inn.map((i) => entry(i)),
    benchEntries: bench.map((i) => entry(i)),
    bossAssignments: [
      { bossSlug: 'the-voidspire', bossName: 'The Voidspire', wholeRaid: true },
      { bossSlug: 'imperator-averzian', bossName: 'Imperator Averzian', wholeRaid: false },
      { bossSlug: 'vorasius', bossName: 'Vorasius', wholeRaid: false },
      { bossSlug: 'fallen-king-salhadaar', bossName: 'Fallen-King Salhadaar', wholeRaid: false }
    ]
  });
const lineup = (deps: Parameters<typeof handle>[1], body: Record<string, unknown> = {}) =>
  officer(deps, { action: 'lineup', date: '2026-12-15', plan: 'heroic', ...body });

Deno.test('setup names: one per night, or one per difficulty', () => {
  assertEquals(setupName('night', '2026-12-15', 'heroic'), 'Tue Dec 15 Heroic');
  assertEquals(setupName('difficulty', '2026-12-15', 'mythic'), 'WGA Raid Hub Mythic');
  assertEquals(bossKey('Fallen-King Salhadaar'), bossKey('fallen king salhadaar'));
  assertEquals(bossKey("Belo'ren"), bossKey('Belóren'));
});

Deno.test('Send to Viserio makes the night its setup, benches and adds players, then fills each boss', async () => {
  const f = fakeDb({ saved: SAVED });
  const v = fakeViserio({
    [`GET ${W}`]: json({ resetId: 'r1', name: 'Week 1', setups: [{ setupId: 1, name: 'Main' }] }),
    [`POST ${RESET}/setups`]: json({ setupId: 2 }),
    [`GET ${RESET}/setups/2/full`]: fullSetup(['katorrí-stormrage', 'other-stormrage'], ['newbie-area52']),
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage']), member('vm-2', 'Newbie', ['newbie-area52'])),
    [`PUT ${RESET}/setups/2/players/other-stormrage/active`]: json({}),
    [`PUT ${RESET}/setups/2/players/newbie-area52/active`]: json({}),
    [`PUT ${RESET}/setups/2/bosses/imperator-averzian/assignments`]: json({}),
    [`PUT ${RESET}/setups/2/bosses/vorasius/assignments`]: json({}),
    [`PUT ${RESET}/setups/2/bosses/fallen-king-salhadaar/assignments`]: json({})
  });
  const res = await lineup({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals(res.status, 200);
  const out = await res.json();
  assertEquals(out.setup, 'Tue Dec 15 Heroic');
  assertEquals(out.problems, ['Not In Viserio: not in this Viserio setup']);
  const post = v.calls.find((c) => c.key === `POST ${RESET}/setups`)!;
  assertEquals(post.body, { name: 'Tue Dec 15 Heroic', difficulty: 'Heroic' });
  assertEquals(post.auth, 'Bearer team-key');
  // Benched before anyone is put in, and every boss after.
  const writes = v.calls
    .filter((c) => c.key.startsWith('PUT'))
    .map((c) => [c.key.replace(`PUT ${RESET}/setups/2`, ''), c.body]);
  assertEquals(writes, [
    ['/players/other-stormrage/active', { active: false }],
    ['/players/newbie-area52/active', { active: true }],
    [
      '/bosses/imperator-averzian/assignments',
      { assignments: [{ playerId: 'katorrí-stormrage', spec: 'Demonology' }, { playerId: 'newbie-area52' }] }
    ],
    ['/bosses/vorasius/assignments', { assignments: [{ playerId: 'katorrí-stormrage', spec: 'Affliction' }] }],
    // Skipped tonight: its old list is cleared.
    ['/bosses/fallen-king-salhadaar/assignments', { assignments: [] }]
  ]);
  assertEquals(f.log, ['Viserio Lineup Sent']);
  assertEquals(await f.db.ownsSetup(1, '2'), true);
});

Deno.test(
  'Send to Viserio fills every boss without someone missing from the setup, and names them once (#2162)',
  async () => {
    const f = fakeDb({ saved: SAVED.slice(0, 2), setups: 'difficulty', ours: ['4'] });
    const v = fakeViserio({
      [`GET ${W}`]: json({ resetId: 'r1', name: 'Week 1', setups: [{ setupId: 4, name: 'WGA Raid Hub Heroic' }] }),
      // Newbie joined the group after the setup was made.
      [`GET ${RESET}/setups/4/full`]: fullSetup(['katorrí-stormrage'], []),
      [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage']), member('vm-2', 'Newbie', ['newbie-area52'])),
      [`PUT ${RESET}/setups/4/bosses/imperator-averzian/assignments`]: json({}),
      [`PUT ${RESET}/setups/4/bosses/vorasius/assignments`]: json({}),
      [`PUT ${RESET}/setups/4/bosses/fallen-king-salhadaar/assignments`]: json({})
    });
    const out = await (await lineup({ fetch: v.fetch, db: f.db, cronSecret: SECRET })).json();
    assertEquals(out.problems, [NOT_IN_SETUP(['Newbie'])]);
    const writes = v.calls
      .filter((c) => c.key.startsWith('PUT'))
      .map((c) => [c.key.replace(`PUT ${RESET}/setups/4`, ''), c.body]);
    assertEquals(writes, [
      [
        '/bosses/imperator-averzian/assignments',
        { assignments: [{ playerId: 'katorrí-stormrage', spec: 'Demonology' }] }
      ],
      ['/bosses/vorasius/assignments', { assignments: [{ playerId: 'katorrí-stormrage', spec: 'Affliction' }] }],
      ['/bosses/fallen-king-salhadaar/assignments', { assignments: [] }]
    ]);
  }
);

Deno.test('Send to Viserio reuses the setup by name, so a second send overwrites it', async () => {
  const f = fakeDb({ saved: SAVED.slice(1, 2), setups: 'difficulty', ours: ['4'] });
  const v = fakeViserio({
    [`GET ${W}`]: json({ resetId: 'r1', name: 'Week 1', setups: [{ setupId: 4, name: 'WGA Raid Hub Heroic' }] }),
    [`GET ${RESET}/setups/4/full`]: fullSetup(['katorrí-stormrage'], []),
    [R]: roster(member('vm-1', 'Kat', ['katorrí-stormrage'])),
    [`PUT ${RESET}/setups/4/bosses/vorasius/assignments`]: json({}),
    [`PUT ${RESET}/setups/4/bosses/imperator-averzian/assignments`]: json({}),
    [`PUT ${RESET}/setups/4/bosses/fallen-king-salhadaar/assignments`]: json({})
  });
  const out = await (await lineup({ fetch: v.fetch, db: f.db, cronSecret: SECRET })).json();
  assertEquals(out.problems, []);
  assertEquals(
    v.calls.some((c) => c.key.startsWith('POST')),
    false
  );
});

Deno.test('Send to Viserio leaves alone a setup the team made under the same name', async () => {
  const f = fakeDb({ saved: SAVED, setups: 'difficulty' });
  const v = fakeViserio({
    [`GET ${W}`]: json({ resetId: 'r1', name: 'Week 1', setups: [{ setupId: 4, name: 'WGA Raid Hub Heroic' }] })
  });
  const res = await lineup({ fetch: v.fetch, db: f.db, cronSecret: SECRET });
  assertEquals([res.status, (await res.json()).error], [502, NOT_OURS('WGA Raid Hub Heroic')]);
  assertEquals(v.calls.length, 1);
});

Deno.test('Send to Viserio: who may, a lineup never saved, and no week plan in Viserio', async () => {
  const v = fakeViserio({});
  assertEquals(
    (await lineup({ fetch: v.fetch, db: fakeDb({ lineup: false, saved: SAVED }).db, cronSecret: SECRET })).status,
    403
  );
  assertEquals(
    (await lineup({ fetch: v.fetch, db: fakeDb({ saved: SAVED }).db, cronSecret: SECRET }, { plan: 'normal' })).status,
    400
  );
  const unsaved = await lineup({ fetch: v.fetch, db: fakeDb({ saved: null }).db, cronSecret: SECRET });
  assertEquals([unsaved.status, (await unsaved.json()).error], [409, SAVE_FIRST]);
  assertEquals(v.calls.length, 0);

  const none = await lineup({ fetch: fakeViserio({}).fetch, db: fakeDb({ saved: SAVED }).db, cronSecret: SECRET });
  assertEquals([none.status, (await none.json()).error], [502, NO_WEEK]);
});

Deno.test('Send to Viserio waits out a 429 or a 503 like the roster does', async () => {
  for (const status of [429, 503]) {
    const f = fakeDb({ saved: SAVED });
    const v = fakeViserio({ [`GET ${W}`]: new Response('{}', { status, headers: { 'Retry-After': '30' } }) });
    assertEquals((await lineup({ fetch: v.fetch, db: f.db, cronSecret: SECRET })).status, 502);
    assertEquals(f.blocked() !== null, true);
    const again = fakeViserio({});
    assertEquals((await lineup({ fetch: again.fetch, db: f.db, cronSecret: SECRET })).status, 503);
    assertEquals(again.calls.length, 0);
  }
});
