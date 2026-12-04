// battlenet-characters' handler against injected dependencies: the gate that
// the token belongs to the caller, the Blizzard reads, and that the roster
// link and the save run with what Blizzard said rather than what the body said.
import { assertEquals } from 'jsr:@std/assert@1';
import {
  API_BASE,
  BLIZZARD_DOWN,
  type CharactersDb,
  EXPIRED,
  type ForeverRow,
  NOT_CONNECTED,
  NOT_YOURS,
  type RosterLink,
  USERINFO_URL,
  handle
} from '../../../supabase/functions/battlenet-characters/handler.ts';
import { VERSION } from '../../../supabase/functions/battlenet-characters/version.ts';
import { recordingFetch } from '../_support/fetch.ts';
import { FOREVER_PROFILE, PROFILE } from './characters.test.ts';

const URL = 'http://edge.test/functions/v1/battlenet-characters';
const AUTH = 'Bearer caller-jwt';
const TOKEN = 'battlenet-access-token';
const USER_ID = '00000000-0000-0000-0000-00000000c0de';
const BNET_ID = '777';
const PERSON_ID = 42;

type State = {
  user?: { id: string } | null;
  linked?: string | null;
  personId?: number | null;
  roster?: RosterLink[];
  saved?: number[];
  savedForever?: ForeverRow[];
};

type Call = { method: string; args: unknown[] };

function fakeDb(state: State = {}): CharactersDb & { calls: Call[] } {
  const calls: Call[] = [];
  let saved = state.saved ?? [];
  let savedForever = state.savedForever ?? [];
  const record = (method: string, ...args: unknown[]) => calls.push({ method, args });
  return {
    calls,
    getUser(authHeader) {
      record('getUser', authHeader);
      return Promise.resolve(state.user === undefined ? { id: USER_ID } : state.user);
    },
    battlenetAccountId(userId) {
      record('battlenetAccountId', userId);
      return Promise.resolve(state.linked === undefined ? BNET_ID : state.linked);
    },
    personId(userId) {
      record('personId', userId);
      return Promise.resolve(state.personId === undefined ? PERSON_ID : state.personId);
    },
    linkRosterCharacters(personId, characters) {
      record('linkRosterCharacters', personId, characters);
      return Promise.resolve(state.roster ?? []);
    },
    saveCharacters(personId, characters) {
      record('saveCharacters', personId, characters);
      saved = characters.filter((c) => !('game' in c)).map((c) => c.blizzard_id);
      savedForever = characters.filter((c): c is ForeverRow => 'game' in c && c.game === 'forever');
      return Promise.resolve();
    },
    savedBlizzardIds(personId) {
      record('savedBlizzardIds', personId);
      return Promise.resolve(saved);
    },
    savedForever(personId) {
      record('savedForever', personId);
      return Promise.resolve(savedForever);
    }
  };
}

const jsonOk = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const status = (code: number) => new Response('', { status: code });

// userinfo, the account list, then one summary per max-level character (two).
const happyQueue = () => [
  jsonOk({ sub: BNET_ID, battletag: 'Grihz#1234' }),
  jsonOk(PROFILE),
  jsonOk({ active_spec: { name: 'Restoration' }, equipped_item_level: 704 }),
  status(404)
];

function post(body: unknown, headers: Record<string, string> = { Authorization: AUTH }) {
  return new Request(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

async function run(
  body: unknown,
  state: State = {},
  queue: Response[] = happyQueue(),
  headers?: Record<string, string>
) {
  const db = fakeDb(state);
  const rec = recordingFetch(queue);
  const res = await handle(post(body, headers), { fetch: rec.fetch, db });
  return { status: res.status, body: await res.json(), res, db, fetches: rec.calls };
}

Deno.test('refuses without a signed-in caller, before touching Blizzard', async () => {
  const noHeader = await run({ token: TOKEN }, {}, [], {});
  assertEquals([noHeader.status, noHeader.body], [401, { success: false, error: 'Not signed in' }]);

  const noUser = await run({ token: TOKEN }, { user: null }, []);
  assertEquals([noUser.status, noUser.body], [401, { success: false, error: 'Not signed in' }]);
  assertEquals(noUser.fetches.length, 0);
});

Deno.test('refuses a missing token', async () => {
  for (const body of [{}, { token: '' }, 'not json']) {
    const r = await run(body, {}, []);
    assertEquals([r.status, r.body], [400, { success: false, error: 'Missing token' }]);
  }
});

Deno.test('refuses an account with no Battle.net login connected', async () => {
  const r = await run({ token: TOKEN }, { linked: null }, []);
  assertEquals([r.status, r.body], [409, { success: false, error: NOT_CONNECTED }]);
  assertEquals(r.fetches.length, 0);
});

Deno.test("refuses a token for a different Battle.net login, and never reads that login's characters", async () => {
  const r = await run({ token: TOKEN, save: [101] }, {}, [jsonOk({ sub: '999' })]);
  assertEquals([r.status, r.body], [403, { success: false, error: NOT_YOURS }]);
  assertEquals(
    r.fetches.map((f) => f.url),
    [USERINFO_URL]
  );
  assertEquals(
    r.db.calls.map((c) => c.method),
    ['getUser', 'battlenetAccountId']
  );
});

Deno.test('an expired token says to sign in again; Blizzard failing says to try again', async () => {
  const expired = await run({ token: TOKEN }, {}, [status(401)]);
  assertEquals([expired.status, expired.body.error], [401, EXPIRED]);

  const down = await run({ token: TOKEN }, {}, [status(503)]);
  assertEquals([down.status, down.body.error], [502, BLIZZARD_DOWN]);

  const listDown = await run({ token: TOKEN }, {}, [jsonOk({ sub: BNET_ID }), status(500)]);
  assertEquals([listDown.status, listDown.body.error], [502, BLIZZARD_DOWN]);
});

Deno.test('sends the token only to Blizzard, as a bearer header', async () => {
  const r = await run({ token: TOKEN });
  assertEquals(r.status, 200);
  for (const f of r.fetches) {
    assertEquals(f.headers.authorization, 'Bearer ' + TOKEN);
    assertEquals(f.url.startsWith(USERINFO_URL) || f.url.startsWith(API_BASE), true);
  }
  assertEquals(r.res.headers.get('X-WGA-Version'), VERSION);
});

// Listed alphabetically at one level, so the accented Ëlune sorts before Grihz.
Deno.test(
  'lists max-level characters with spec and item level, and links roster matches from the whole list',
  async () => {
    const roster: RosterLink[] = [{ player_id: 5, team_id: 1, name_realm: 'Grihz-Illidan', outcome: 'linked' }];
    const r = await run({ token: TOKEN }, { roster });

    assertEquals(r.status, 200);
    assertEquals(r.body.success, true);
    assertEquals(
      r.body.characters.map((c: { blizzard_id: number; spec_name: string | null; roster: unknown; saved: boolean }) => [
        c.blizzard_id,
        c.spec_name,
        c.roster,
        c.saved
      ]),
      [
        [201, null, null, false],
        [101, 'Restoration', roster[0], false]
      ]
    );
    assertEquals(r.body.roster, roster);

    const linkCall = r.db.calls.find((c) => c.method === 'linkRosterCharacters')!;
    assertEquals(linkCall.args, [
      PERSON_ID,
      [
        { name: 'Grihz', realm: 'Illidan' },
        { name: 'Lowbie', realm: 'Area 52' },
        { name: 'Ëlune', realm: "Kel'Thuzad" }
      ]
    ]);
    // No save field: nothing saved, and the saved ids are still read for the answer.
    assertEquals(
      r.db.calls.some((c) => c.method === 'saveCharacters'),
      false
    );
    assertEquals(r.db.calls.at(-1)!.method, 'savedBlizzardIds');
  }
);

Deno.test("saves only picked ids that are on the raider's own max-level list", async () => {
  const r = await run({ token: TOKEN, save: [201, 102, 31337] });
  assertEquals(r.status, 200);

  const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
  assertEquals(saveCall.args[0], PERSON_ID);
  assertEquals(
    (saveCall.args[1] as Array<{ blizzard_id: number }>).map((c) => c.blizzard_id),
    [201]
  );
  assertEquals(
    r.body.characters.map((c: { blizzard_id: number; saved: boolean }) => [c.blizzard_id, c.saved]),
    [
      [201, true],
      [101, false]
    ]
  );
});

Deno.test(
  'a save keeps the raider’s own roster characters too, so the signup can offer their main (#1620)',
  async () => {
    const roster: RosterLink[] = [{ player_id: 5, team_id: 1, name_realm: 'Grihz-Illidan', outcome: 'already_yours' }];
    const ids = async (save: number[]) => {
      const r = await run({ token: TOKEN, save }, { roster });
      const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
      return (saveCall.args[1] as Array<{ blizzard_id: number }>).map((c) => c.blizzard_id).sort();
    };
    assertEquals(await ids([201]), [101, 201]);
    // 101 named in the body as well: still saved once.
    assertEquals(await ids([201, 101]), [101, 201]);
  }
);

Deno.test('a save leaves out roster characters that are not the raider’s own (#1620)', async () => {
  for (const outcome of ['claimed_by_someone_else', 'needs_discord', 'membership_ended'] as const) {
    const roster: RosterLink[] = [{ player_id: 5, team_id: 1, name_realm: 'Grihz-Illidan', outcome }];
    const r = await run({ token: TOKEN, save: [] }, { roster });
    const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
    assertEquals((saveCall.args[1] as unknown[]).length, 0, outcome);
  }
});

Deno.test(
  'a save keeps a roster character that is the raider’s on one team, whatever another team says (#1620)',
  async () => {
    const roster: RosterLink[] = [
      { player_id: 5, team_id: 1, name_realm: 'Grihz-Illidan', outcome: 'already_yours' },
      { player_id: 9, team_id: 2, name_realm: 'Grihz-Illidan', outcome: 'claimed_by_someone_else' }
    ];
    const r = await run({ token: TOKEN, save: [] }, { roster });
    const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
    assertEquals(
      (saveCall.args[1] as Array<{ blizzard_id: number }>).map((c) => c.blizzard_id),
      [101]
    );
  }
);

Deno.test('a save with no alts picked still keeps a linked roster character (#1620)', async () => {
  const roster: RosterLink[] = [{ player_id: 5, team_id: 1, name_realm: 'Grihz-Illidan', outcome: 'linked' }];
  const r = await run({ token: TOKEN, save: [] }, { roster });
  const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
  assertEquals(
    (saveCall.args[1] as Array<{ blizzard_id: number }>).map((c) => c.blizzard_id),
    [101]
  );
});

Deno.test('a save that matches nothing Blizzard returned refuses instead of clearing the set (#1319)', async () => {
  // Blizzard answers 404 for a login with no WoW characters, so a hiccup
  // mid-save reads as "this account holds nothing". Saving that would delete
  // every character the person has saved.
  const r = await run({ token: TOKEN, save: [201] }, { saved: [201] }, [jsonOk({ sub: BNET_ID }), status(404)]);
  assertEquals([r.status, r.body.error], [502, BLIZZARD_DOWN]);
  assertEquals(
    r.db.calls.some((c) => c.method === 'saveCharacters'),
    false
  );
});

Deno.test('clearing on purpose still works: no ids named, so nothing is being kept', async () => {
  const r = await run({ token: TOKEN, save: [] }, { saved: [201] });
  assertEquals(r.status, 200);
  const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
  assertEquals((saveCall.args[1] as Array<{ blizzard_id: number }>).length, 0);
});

Deno.test('allLevels widens the pool to every character, but only fetches detail for max level (#1162)', async () => {
  const r = await run({ token: TOKEN, allLevels: true });
  assertEquals(r.status, 200);
  assertEquals(
    r.body.characters.map((c: { blizzard_id: number; level: number; spec_name: string | null }) => [
      c.blizzard_id,
      c.level,
      c.spec_name
    ]),
    [
      [201, 90, null],
      [101, 90, 'Restoration'],
      [102, 12, null]
    ]
  );
  // Only the two max-level characters cost a summary call: userinfo, the list,
  // then one summary each for 101 and 201 -- none for the level-12 Lowbie.
  assertEquals(r.fetches.length, 4);
});

Deno.test(
  'a picked character below max level is read in full before it is saved, so it keeps its spec (#1724)',
  async () => {
    const r = await run({ token: TOKEN, allLevels: true, save: [102] }, {}, [
      ...happyQueue(),
      jsonOk({ active_spec: { name: 'Blood' }, equipped_item_level: 300 })
    ]);
    assertEquals(r.status, 200);
    // One more call than the list alone: the picked level-12 character's summary.
    assertEquals(r.fetches.length, 5);
    const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
    assertEquals(
      (saveCall.args[1] as Array<{ blizzard_id: number; spec_name: string | null }>).map((c) => [
        c.blizzard_id,
        c.spec_name
      ]),
      [[102, 'Blood']]
    );
  }
);

Deno.test(
  'the raider’s own roster character below max level, kept by a save, is read in full too (CodeRabbit on #1759)',
  async () => {
    const roster: RosterLink[] = [{ player_id: 6, team_id: 1, name_realm: 'Lowbie-Area 52', outcome: 'linked' }];
    const r = await run({ token: TOKEN, allLevels: true, save: [101] }, { roster }, [
      ...happyQueue(),
      jsonOk({ active_spec: { name: 'Frost' }, equipped_item_level: 300 })
    ]);
    assertEquals(r.fetches.length, 5);
    const saveCall = r.db.calls.find((c) => c.method === 'saveCharacters')!;
    const lowbie = (saveCall.args[1] as Array<{ blizzard_id: number; spec_name: string | null }>).find(
      (c) => c.blizzard_id === 102
    );
    assertEquals(lowbie?.spec_name, 'Frost');
  }
);

Deno.test('a picked character whose full read fails is still saved, as listed', async () => {
  const db = fakeDb();
  let n = 0;
  const queue = happyQueue();
  const fetch = ((_input: string | URL | Request) => {
    n++;
    if (n === 5) return Promise.reject(new Error('timed out'));
    return Promise.resolve(queue.shift()!);
  }) as typeof globalThis.fetch;
  const res = await handle(post({ token: TOKEN, allLevels: true, save: [102] }), { fetch, db });
  assertEquals(res.status, 200);
  const saveCall = db.calls.find((c) => c.method === 'saveCharacters')!;
  assertEquals(
    (saveCall.args[1] as Array<{ blizzard_id: number; spec_name: string | null }>).map((c) => [
      c.blizzard_id,
      c.spec_name
    ]),
    [[102, null]]
  );
});

Deno.test(
  'the full read of a kept character has a deadline, so a stalled Blizzard cannot hold up the save',
  async () => {
    const db = fakeDb();
    const queue = happyQueue();
    let n = 0;
    let signal: AbortSignal | null | undefined;
    const fetch = ((_input: string | URL | Request, init?: RequestInit) => {
      n++;
      if (n === 5) {
        signal = init?.signal;
        return Promise.reject(new DOMException('timed out', 'TimeoutError'));
      }
      return Promise.resolve(queue.shift()!);
    }) as typeof globalThis.fetch;
    const res = await handle(post({ token: TOKEN, allLevels: true, save: [102] }), { fetch, db });
    assertEquals(res.status, 200);
    assertEquals(signal instanceof AbortSignal, true);
  }
);

Deno.test('a character listed but not picked is never read in full', async () => {
  const r = await run({ token: TOKEN, allLevels: true, save: [101] });
  assertEquals(r.fetches.length, 4);
});

Deno.test('without allLevels the pool stays at max level only, same as before #1162', async () => {
  const r = await run({ token: TOKEN });
  assertEquals(
    r.body.characters.map((c: { blizzard_id: number }) => c.blizzard_id),
    [201, 101]
  );
});

Deno.test('a login with no WoW characters answers an empty list, not an error', async () => {
  const r = await run({ token: TOKEN, save: [] }, {}, [jsonOk({ sub: BNET_ID }), status(404)]);
  assertEquals([r.status, r.body.characters, r.body.roster], [200, [], []]);
});

Deno.test('answers the preflight and refuses other methods', async () => {
  const db = fakeDb();
  const options = await handle(new Request(URL, { method: 'OPTIONS' }), { fetch: recordingFetch().fetch, db });
  assertEquals(options.status, 200);
  const get = await handle(new Request(URL, { method: 'GET' }), { fetch: recordingFetch().fetch, db });
  assertEquals(get.status, 405);
});

// WoW: Forever (#2000). The Forever list comes right after the retail one.
const LOTHIAN: ForeverRow = {
  game: 'forever',
  blizzard_id: 101,
  name: 'Katorri',
  surname: 'Lothian',
  ruleset: 'Normal',
  class_name: 'Warlock',
  level: 1,
  spec_name: null,
  item_level: null
};
const foreverQueue = (forever: Response) => {
  const q = happyQueue();
  q.splice(2, 0, forever);
  return q;
};
type Listed = { game: string; blizzard_id: number; surname?: string; saved: boolean; roster: unknown };
const listed = (r: { body: { characters: Listed[] } }) =>
  r.body.characters.map((c) => [c.game, c.blizzard_id, c.surname ?? null, c.saved, c.roster]);
const savedRows = (r: { db: { calls: Call[] } }) =>
  (r.db.calls.find((c) => c.method === 'saveCharacters')!.args[1] as Array<{ game?: string; blizzard_id: number }>).map(
    (c) => `${c.game ?? 'retail'}:${c.blizzard_id}`
  );

Deno.test('forever lists Forever characters at every level after the retail ones, never on a roster', async () => {
  const r = await run(
    { token: TOKEN, forever: true },
    { savedForever: [LOTHIAN] },
    foreverQueue(jsonOk(FOREVER_PROFILE))
  );
  assertEquals(r.status, 200);
  assertEquals(r.fetches[2]!.url, API_BASE + '/profile/user/wow?namespace=profile-forever-us&locale=en_US');
  // 101 is both a retail and a Forever id: two characters, each saved or not in its own game.
  assertEquals(listed(r), [
    ['retail', 201, null, false, null],
    ['retail', 101, null, false, null],
    ['forever', 301, 'Vale', false, null],
    ['forever', 101, 'Lothian', true, null]
  ]);
  // Forever characters are never linked to a roster: that is retail names only.
  const linkCall = r.db.calls.find((c) => c.method === 'linkRosterCharacters')!;
  assertEquals((linkCall.args[1] as unknown[]).length, 3);
});

Deno.test('without forever, no Forever read and none listed', async () => {
  const r = await run({ token: TOKEN });
  assertEquals(r.fetches.length, 4);
  assertEquals(
    r.body.characters.map((c: Listed) => c.game),
    ['retail', 'retail']
  );
});

Deno.test('saveForever saves the picked Forever characters next to the retail ones, same id or not', async () => {
  const r = await run(
    { token: TOKEN, forever: true, save: [101], saveForever: [101, 999] },
    {},
    foreverQueue(jsonOk(FOREVER_PROFILE))
  );
  assertEquals(r.status, 200);
  assertEquals(savedRows(r), ['retail:101', 'forever:101']);
  const lothian = (r.db.calls.find((c) => c.method === 'saveCharacters')!.args[1] as ForeverRow[])[1];
  assertEquals(lothian, LOTHIAN);
  assertEquals(
    listed(r).map((c) => c[3]),
    [false, true, false, true]
  );
});

Deno.test('a save that did not read the Forever list keeps the saved Forever characters', async () => {
  // Not asked (the signup and join pages), and asked but Blizzard failing or answering 404.
  const cases: Array<[unknown, Response[]]> = [
    [{ token: TOKEN, save: [201] }, happyQueue()],
    [{ token: TOKEN, forever: true, save: [201] }, foreverQueue(status(500))],
    [{ token: TOKEN, forever: true, save: [201] }, foreverQueue(status(404))]
  ];
  for (const [body, queue] of cases) {
    const r = await run(body, { savedForever: [LOTHIAN] }, queue);
    assertEquals(r.status, 200);
    assertEquals(savedRows(r), ['retail:201', 'forever:101']);
  }
});

Deno.test('Forever picks that match nothing Blizzard listed refuse instead of clearing the set', async () => {
  const r = await run(
    { token: TOKEN, forever: true, save: [201], saveForever: [777] },
    { savedForever: [LOTHIAN] },
    foreverQueue(jsonOk(FOREVER_PROFILE))
  );
  assertEquals([r.status, r.body.error], [502, BLIZZARD_DOWN]);
  // Clearing them on purpose: no Forever ids at all.
  const cleared = await run(
    { token: TOKEN, forever: true, save: [201], saveForever: [] },
    { savedForever: [LOTHIAN] },
    foreverQueue(jsonOk(FOREVER_PROFILE))
  );
  assertEquals(savedRows(cleared), ['retail:201']);
});

Deno.test('Forever picks with no Forever list read now refuse, so the change is not dropped quietly', async () => {
  for (const forever of [status(500), status(404)]) {
    const r = await run(
      { token: TOKEN, forever: true, save: [201], saveForever: [101] },
      { savedForever: [LOTHIAN] },
      foreverQueue(forever)
    );
    assertEquals([r.status, r.body.error], [502, BLIZZARD_DOWN]);
    assertEquals(
      r.db.calls.some((c) => c.method === 'saveCharacters'),
      false
    );
  }
});
