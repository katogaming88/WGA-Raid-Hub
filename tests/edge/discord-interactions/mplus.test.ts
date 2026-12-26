// /mplus start and /mplus find (#1889): what the when box reads, what each
// reply says, and that a button only ever acts for the raider who pressed it.
import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import {
  BROKE,
  type Deps,
  type InteractionsDb,
  type Member,
  NO_CHARACTER,
  handle
} from '../../../supabase/functions/discord-interactions/handler.ts';
import type { Group, GroupMember } from '../../../supabase/functions/_shared/mplus-group.ts';
import {
  ALREADY,
  BAD_DUNGEON,
  BAD_DAY,
  BAD_TIME,
  FULL,
  GONE,
  MPLUS_OFF,
  type MplusDb,
  NOT_YOURS,
  PICK_CHARACTER,
  PLACE_CHOICES,
  STARTED,
  OTHER_ZONE,
  PASSED,
  TYPE_A_DAY,
  TYPE_A_TIME,
  UNSURE,
  findMessage,
  dayChoices,
  readStart,
  timeChoices
} from '../../../supabase/functions/discord-interactions/mplus.ts';
import { recordingFetch } from '../_support/fetch.ts';

const NY = 'America/New_York';
// Saturday, December 26, 2026, 3 PM in New York.
const NOW = new Date('2026-12-26T20:00:00Z');
const RAIDER = '700000000000000007';

// -- When --------------------------------------------------------------------

Deno.test('the day and time boxes read what people type', () => {
  const cases: [string, string, string][] = [
    ['Sat', '8pm', '2026-12-27T01:00:00.000Z'],
    ['saturday', '8:30 PM', '2026-12-27T01:30:00.000Z'],
    ['today', '8', '2026-12-27T01:00:00.000Z'],
    ['tonight', '20:00', '2026-12-27T01:00:00.000Z'],
    ['tomorrow', '11am', '2026-12-27T16:00:00.000Z'],
    ['Dec 30', '7:30pm', '2026-12-31T00:30:00.000Z'],
    ['1/3', '9pm', '2027-01-04T02:00:00.000Z'],
    ['2026-12-30', '19:30', '2026-12-31T00:30:00.000Z'],
    ['Mon, Dec 28', '10:00PM EST', '2026-12-29T03:00:00.000Z'],
    ['today', '8pm et', '2026-12-27T01:00:00.000Z'],
    // Picked before the day, when the clocks were on the other time.
    ['Jul 9', '8:00 PM EST', '2027-07-10T00:00:00.000Z'],
    ['Mar 20', '8:00 PM EST', '2027-03-21T00:00:00.000Z'],
    ['today', '8pm EDT', '2026-12-27T01:00:00.000Z'],
    // The night the clocks go back has two of these; the first is taken.
    ['Nov 7', '1:30 AM EST', '2027-11-07T05:30:00.000Z'],
    // Another zone, or a weekday that isn't that date's: refused, not guessed.
    ['today', '8pm PST', OTHER_ZONE('8pm PST', 'EST')],
    ['Mon, Dec 29', '8pm', BAD_DAY('Mon, Dec 29')],
    ['Sat', '2pm', PASSED],
    ['2026-12-01', '8pm', BAD_DAY('2026-12-01')],
    ['Sat 8pm', '8pm', BAD_DAY('Sat 8pm')],
    ['', '8pm', BAD_DAY('')],
    ['Sat', '25:00', BAD_TIME('25:00')],
    ['Sat', '13pm', BAD_TIME('13pm')],
    ['Sat', '', BAD_TIME('')]
  ];
  for (const [day, time, want] of cases) {
    const got = readStart(day, time, NOW, NY);
    assertEquals(typeof got === 'string' ? got : got.toISOString(), want, `${day} / ${time}`);
  }
});

// Kat changed the 9 in a time from the list to 10, and the bot refused it (#2302).
Deno.test('every day and time the lists offer can also be typed', () => {
  for (const zone of [NY, 'America/Los_Angeles', 'Europe/Berlin']) {
    for (const day of dayChoices('', NOW, zone)) {
      for (const time of ['', '9am', '11am', '12am'].flatMap((typed) => timeChoices(typed, day.value, NOW, zone))) {
        if (time.value === '?') continue;
        const picked = readStart(day.value, time.value, NOW, zone);
        assert(picked instanceof Date, `${day.value} ${time.value}`);
        assertEquals(readStart(day.name, time.name, NOW, zone), picked, `${day.name} ${time.name} in ${zone}`);
      }
    }
  }
});

// Found by CodeRabbit on #2303: 11am was offered as 11:00 AM and saved as 11 PM.
Deno.test('a time picked from the list is saved as it reads', () => {
  const [picked] = timeChoices('11am', 'mon', NOW, NY);
  assertEquals(picked.name, '11:00 AM EST');
  assertEquals(readStart('mon', picked.value, NOW, NY), new Date('2026-12-28T16:00:00Z'));
  // Listed in the usual zone before a team in another one was picked.
  assertEquals(readStart('mon', picked.value, NOW, 'America/Los_Angeles'), OTHER_ZONE('11:00 AM EST', 'PST'));
});

Deno.test('the day box lists the coming week, or the day typed', () => {
  const names = (typed: string) => dayChoices(typed, NOW, NY).map((c) => c.name);
  assertEquals(names(''), [
    'Today',
    'Tomorrow',
    'Mon, Dec 28',
    'Tue, Dec 29',
    'Wed, Dec 30',
    'Thu, Dec 31',
    'Fri, Jan 1'
  ]);
  assertEquals(dayChoices('sat', NOW, NY), [{ name: 'Today', value: '2026-12-26' }]);
  assertEquals(names('to'), ['Today', 'Tomorrow']);
  assertEquals(names('1/9'), ['Sat, Jan 9']);
  // Without its year this would read as next week's.
  assertEquals(names('2027-12-30'), ['Thu, Dec 30, 2027']);
  assertEquals(names('Thu, Dec 30, 2027'), ['Thu, Dec 30, 2027']);
  assertEquals(dayChoices('someday', NOW, NY), TYPE_A_DAY);
});

Deno.test('the time box lists the half hours still to come that day, naming the zone', () => {
  const list = (typed: string, day: string) => timeChoices(typed, day, NOW, NY).map((c) => c.name.replace(/\s/g, ' '));
  const all = list('', 'mon');
  assertEquals([all.length, all[0], all.at(-1)], [24, '12:00 PM EST', '11:30 PM EST']);
  // 3 PM now.
  assertEquals(list('', 'today')[0], '3:30 PM EST');
  assertEquals(list('', '').length, 24);
  assertEquals(list('10', 'mon'), ['10:00 PM EST', '10:30 PM EST']);
  assertEquals(list('11am', 'mon'), ['11:00 AM EST']);
  assertEquals(timeChoices('whenever', 'mon', NOW, NY), TYPE_A_TIME);
});

Deno.test('the need box offers each mix that fits beside the leader, once', () => {
  assertEquals(PLACE_CHOICES.length, 15);
  assertEquals(new Set(PLACE_CHOICES.map((c) => c.name)).size, 15);
  assert(PLACE_CHOICES.some((c) => c.name === 'A healer and 2 DPS' && c.value === '0-1-2'));
  assert(PLACE_CHOICES.some((c) => c.name === 'Nobody'));
});

// -- The commands --------------------------------------------------------------

const keys = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const PUBLIC_KEY = hex(await crypto.subtle.exportKey('raw', keys.publicKey));

const KAT: Member = {
  personId: 3,
  authUserId: 'a',
  onTeam: true,
  players: [{ id: 1, nameRealm: 'Katorrí-Stormrage', archived: false }]
};
const TWO: Member = { ...KAT, players: [...KAT.players, { id: 2, nameRealm: 'Katalt-Illidan', archived: false }] };

const member = (player_id: number, name: string, className: string, role: GroupMember['role'], status = 'member') =>
  ({ player_id, name, className, role, status }) as GroupMember;
const GROUP: Group = {
  id: 7,
  teamId: 1,
  path: '/g/wga/t/phoenix/calendar/mplus#group-7',
  leader_player_id: 50,
  startsAt: '2026-12-27T01:00:00Z',
  dungeon: null,
  key_min: 10,
  key_max: 12,
  need_tank: 0,
  need_healer: 1,
  need_dps: 2,
  armor: 'Leather',
  note: 'Vault run',
  members: [member(50, 'Bo', 'Rogue', 'DPS')]
};
const full = { ...GROUP, members: [1, 2, 3, 4, 5].map((n) => member(49 + n, `P${n}`, 'Mage', 'DPS')) };

type State = {
  member?: Member | null;
  off?: boolean;
  groups?: Group[];
  group?: Group | null;
  canDm?: boolean | null;
  refuse?: string;
  breaks?: boolean;
};

async function run(interaction: Record<string, unknown>, state: State = {}, discord: Response[] = []) {
  const saved: unknown[][] = [];
  const pending: Promise<unknown>[] = [];
  const answer = <T>(value: T) => {
    if (state.breaks) return Promise.reject(new Error('connection lost'));
    return Promise.resolve(state.refuse ? { ok: false as const, message: state.refuse } : { ok: true as const, value });
  };
  const mplus: MplusDb = {
    team: () => Promise.resolve(state.off ? null : { zone: NY, path: '/g/wga/t/phoenix/calendar/mplus' }),
    dungeons: () => Promise.resolve([{ id: 585, name: 'Voidscar Arena' }]),
    roles: (ids) => Promise.resolve(new Map(ids.map((id) => [id, id === 1 ? 'Ranged' : 'Heal']))),
    groups: () => Promise.resolve(state.groups ?? [GROUP]),
    group: () => Promise.resolve(state.group === undefined ? GROUP : state.group),
    start: (...args) => (saved.push(['start', ...args]), answer(99)),
    ask: (...args) => (saved.push(['ask', ...args]), answer(null)),
    setReminder: (...args) => (saved.push(['setReminder', ...args]), answer(null)),
    canDm: () => Promise.resolve(state.canDm === undefined ? true : state.canDm),
    saveDm: (...args) => (saved.push(['saveDm', ...args]), Promise.resolve())
  };
  const db = {
    teamsInServer: () => Promise.resolve([{ id: 1, name: 'Phoenix' }]),
    member: () => Promise.resolve(state.member === undefined ? KAT : state.member)
  } as unknown as InteractionsDb;
  const rec = recordingFetch(discord);
  const env: Record<string, string> = {
    DISCORD_PUBLIC_KEY: PUBLIC_KEY,
    DISCORD_BOT_TOKEN: 't',
    SITE_URL: 'https://site.test'
  };
  const body = JSON.stringify({
    application_id: '4',
    token: 'tok',
    guild_id: '1',
    member: { user: { id: RAIDER } },
    ...interaction
  });
  const signature = await crypto.subtle.sign('Ed25519', keys.privateKey, new TextEncoder().encode('1' + body));
  const res = await handle(
    new Request('http://edge.test', {
      method: 'POST',
      body,
      headers: { 'X-Signature-Ed25519': hex(signature), 'X-Signature-Timestamp': '1' }
    }),
    {
      fetch: rec.fetch,
      env: { get: (k: string) => env[k] },
      db,
      sheets: {} as Deps['sheets'],
      mplus,
      now: () => NOW,
      sleep: () => Promise.resolve(),
      waitUntil: (work: Promise<unknown>) => void pending.push(work)
    }
  );
  await Promise.all(pending);
  const sent = rec.calls.map((c) => JSON.parse(String(c.body ?? '{}')));
  return { answer: await res.json(), last: sent.at(-1), sent, saved };
}

const ok = (body: unknown = {}) => new Response(JSON.stringify(body), { status: 200 });
const start = (options: Record<string, unknown>) => ({
  type: 2,
  data: {
    name: 'mplus',
    options: [{ type: 1, name: 'start', options: Object.entries(options).map(([name, value]) => ({ name, value })) }]
  }
});
const press = (custom_id: string, values?: string[]) => ({ type: 3, data: { custom_id, values } });
const find = { type: 2, data: { name: 'mplus', options: [{ type: 1, name: 'find', options: [] }] } };

Deno.test("/mplus start makes the group with a usual group's places and a 30-minute reminder", async () => {
  const { answer, last, saved } = await run(start({ day: 'Sat', time: '8pm', key: 10, 'up-to': 12 }), {}, [ok()]);
  assertEquals(answer, { type: 5, data: { flags: 64 } });
  assertEquals(saved, [
    [
      'start',
      RAIDER,
      {
        playerId: 1,
        role: 'DPS',
        startsAt: '2026-12-27T01:00:00.000Z',
        dungeonId: null,
        keyMin: 10,
        keyMax: 12,
        places: { tank: 1, healer: 1, dps: 2 },
        armor: null,
        note: null,
        remind: 30
      }
    ]
  ]);
  assertStringIncludes(
    last.content,
    'Your group is up for **Phoenix**: <t:1798333200:F>. Any dungeon, +10 to +12, needs a tank, a healer and 2 DPS.'
  );
  assertStringIncludes(last.content, "You'll get a direct message 30 minutes before.");
  assertStringIncludes(last.content, '(<https://site.test/g/wga/t/phoenix/calendar/mplus>)');
  assertEquals(last.components[0].components[0].custom_id, 'mplus-remind:99:1');
  assertEquals(last.allowed_mentions, { parse: [] });
});

Deno.test('/mplus start takes every box', async () => {
  const { saved } = await run(
    start({
      day: '2026-12-27',
      time: '20:00',
      key: 14,
      'up-to': 14,
      dungeon: 'Voidscar Arena',
      need: '1-0-0',
      role: 'Healer',
      armor: 'Mail',
      note: ' Chill ',
      character: 'katalt-illidan'
    }),
    { member: TWO },
    [ok()]
  );
  assertEquals(saved[0][2], {
    playerId: 2,
    role: 'Healer',
    startsAt: '2026-12-28T01:00:00.000Z',
    dungeonId: 585,
    keyMin: 14,
    keyMax: null,
    places: { tank: 1, healer: 0, dps: 0 },
    armor: 'Mail',
    note: 'Chill',
    remind: 30
  });
});

Deno.test('/mplus start tells two characters apart by their accents, and asks when it cannot', async () => {
  const both: Member = {
    ...KAT,
    players: [
      { id: 1, nameRealm: 'Ana-Illidan', archived: false },
      { id: 2, nameRealm: 'Ána-Illidan', archived: false }
    ]
  };
  const go = (character: string) =>
    run(start({ day: 'Sat', time: '8pm', key: 10, character }), { member: both }, [ok()]);
  assertEquals(((await go('Ána-Illidan')).saved[0][2] as { playerId: number }).playerId, 2);
  const unclear = await go('ANA-illidan');
  assertEquals([unclear.last.content, unclear.saved], [PICK_CHARACTER, []]);
});

Deno.test('/mplus start says what is wrong and saves nothing', async () => {
  const good = { day: 'Sat', time: '8pm', key: 10 };
  const cases: [Record<string, unknown>, State, string][] = [
    [{ ...good, day: 'someday' }, {}, BAD_DAY('someday')],
    [{ ...good, time: 'late' }, {}, BAD_TIME('late')],
    [{ ...good, time: '2pm' }, {}, PASSED],
    [{ ...good, dungeon: 'Deadmines' }, {}, BAD_DUNGEON],
    [good, { member: TWO }, PICK_CHARACTER],
    [{ ...good, character: 'Someone-Else' }, {}, NOT_YOURS],
    [good, { member: { ...KAT, players: [] } }, NO_CHARACTER],
    [good, { off: true }, MPLUS_OFF('Phoenix')]
  ];
  for (const [options, state, want] of cases) {
    const { last, saved } = await run(start(options), state, [ok()]);
    assertEquals([last.content, saved], [want, []]);
  }
});

Deno.test('/mplus start: a refusal is told as worded, and a save that broke never says try again', async () => {
  const refused = await run(start({ day: 'Sat', time: '8pm', key: 10 }), { refuse: 'This team has M+ turned off.' }, [
    ok()
  ]);
  assertEquals(refused.last.content, 'This team has M+ turned off.');
  const broke = await run(start({ day: 'Sat', time: '8pm', key: 10 }), { breaks: true }, [ok()]);
  assertEquals(broke.last.content, UNSURE);
  assert(broke.last.content !== BROKE);
});

Deno.test('someone the bot never messaged gets one hello, and one it cannot message is told', async () => {
  const opened = () => ok({ id: '900' });
  const fine = await run(start({ day: 'Sat', time: '8pm', key: 10 }), { canDm: null }, [opened(), ok(), ok()]);
  assertEquals(fine.saved.at(-1), ['saveDm', RAIDER, true]);
  assertStringIncludes(fine.last.content, "You'll get a direct message");
  const closed = await run(start({ day: 'Sat', time: '8pm', key: 10 }), { canDm: false }, [
    opened(),
    new Response('{"code":50007}', { status: 403 }),
    ok()
  ]);
  assertEquals(closed.saved.at(-1), ['saveDm', RAIDER, false]);
  assertStringIncludes(closed.last.content, "The bot can't message you");
  // Discord did not answer the check: no promise.
  const unknown = await run(start({ day: 'Sat', time: '8pm', key: 10 }), { canDm: null }, [
    new Response('{}', { status: 500 }),
    ok()
  ]);
  assertStringIncludes(unknown.last.content, "if the bot can message you. It couldn't check just now.");
});

Deno.test('/mplus find lists the groups with armor types and open places, and a button for each to ask', async () => {
  const { last } = await run(find, {}, [ok()]);
  assertEquals(last.embeds[0].title, 'Phoenix M+ groups (1 open)');
  assertEquals(
    last.embeds[0].description,
    [
      '**<t:1798333200:F>**: Any dungeon, +10 to +12',
      'Needs a healer and 2 DPS · Leather preferred · led by Bo',
      'In it: Bo (DPS, Leather)',
      '"Vault run"'
    ].join('\n')
  );
  assertEquals(last.components[0].components, [
    { type: 2, style: 1, label: 'Ask to join Sat, 8:00 PM EST', custom_id: 'mplus-ask:7' }
  ]);
});

Deno.test('/mplus find gives no button for a full group or one they are in or asked, and says which', () => {
  const at = (id: number, status: string) => ({
    ...GROUP,
    id,
    members: [...GROUP.members, member(1, 'Katorrí', 'Warlock', 'DPS', status)]
  });
  const message = findMessage('Phoenix', [at(1, 'member'), at(2, 'requested'), full], [{ id: 1 }], NY, null) as any;
  assertEquals(message.components, []);
  assertStringIncludes(message.embeds[0].description, "You're in this one");
  assertStringIncludes(message.embeds[0].description, "Bo hasn't answered yet");
  assertStringIncludes(message.embeds[0].description, 'Full ·');
});

Deno.test('/mplus find shows a group with room ahead of full ones, in start order', () => {
  const many = [...Array.from({ length: 8 }, (_, n) => ({ ...full, id: n + 100 })), GROUP];
  const message = findMessage('Phoenix', many, [{ id: 1 }], NY, null) as any;
  assertEquals(message.components[0].components[0].custom_id, 'mplus-ask:7');
  // Even when they are in all of the full ones.
  const theirs = findMessage('Phoenix', many, [{ id: 50 }, { id: 1 }], NY, null) as any;
  assertStringIncludes(theirs.embeds[0].description, 'Vault run');
  assertStringIncludes(message.embeds[0].description, 'And 1 more');
  assert(message.embeds[0].description.indexOf('Full') < message.embeds[0].description.indexOf('Vault run'));
});

Deno.test("/mplus find fits Discord's limits with many long groups", () => {
  const long = { ...full, note: 'x'.repeat(200), dungeon: 'y'.repeat(40) };
  long.members = long.members.slice(1).map((m) => ({ ...m, name: 'Twelvelettrs' }));
  const many = Array.from({ length: 30 }, (_, n) => ({ ...long, id: n }));
  const message = findMessage('Phoenix', many, [{ id: 1 }], NY, 'https://site.test/x') as any;
  assert(message.embeds[0].description.length <= 4096);
  assert(message.components.length <= 5);
  assertStringIncludes(message.embeds[0].description, 'And 22 more');
});

Deno.test('Ask to join offers each character and role, and leaves out one that already asked', async () => {
  const { answer, last } = await run(press('mplus-ask:7'), { member: TWO }, [ok()]);
  // A reply only they see, never a change to the card it was pressed on (#2304).
  assertEquals(answer, { type: 5, data: { flags: 64 } });
  assertEquals(
    last.components.map((r: any) => r.components.map((b: any) => [b.label, b.style, b.custom_id])),
    [
      [
        ['Katorrí: Tank', 2, 'mplus-join:7:1:Tank'],
        ['Katorrí: Healer', 2, 'mplus-join:7:1:Healer'],
        ['Katorrí: DPS', 1, 'mplus-join:7:1:DPS']
      ],
      [
        ['Katalt: Tank', 2, 'mplus-join:7:2:Tank'],
        ['Katalt: Healer', 1, 'mplus-join:7:2:Healer'],
        ['Katalt: DPS', 2, 'mplus-join:7:2:DPS']
      ]
    ]
  );
  const asked = { ...GROUP, members: [...GROUP.members, member(1, 'Katorrí', 'Warlock', 'DPS', 'requested')] };
  const one = await run(press('mplus-ask:7'), { member: TWO, group: asked }, [ok()]);
  assertEquals(one.last.components.length, 1);
});

Deno.test('Ask to join on an old message says when the group is gone, started, full or already asked', async () => {
  const asked = { ...GROUP, members: [...GROUP.members, member(1, 'Katorrí', 'Warlock', 'DPS', 'requested')] };
  const cases: [State, string][] = [
    [{ group: null }, GONE],
    [{ group: { ...GROUP, startsAt: '2026-12-26T19:00:00Z' } }, STARTED],
    [{ group: full }, FULL],
    [{ group: asked }, ALREADY],
    // Someone off the team learns nothing about the group.
    [{ member: null }, NO_CHARACTER]
  ];
  for (const [state, want] of cases) {
    const { last } = await run(press('mplus-ask:7'), state, [ok()]);
    assertEquals(last.content, want);
  }
});

Deno.test(
  "the character button sends the page's request for the raider who pressed it, never someone else's character",
  async () => {
    const { last, saved } = await run(press('mplus-join:7:1:DPS'), {}, [ok()]);
    assertEquals(saved, [['ask', RAIDER, 7, 1, 'DPS', 30]]);
    assertStringIncludes(last.content, 'Asked to join with **Katorrí** as DPS');
    assertStringIncludes(last.content, "If Bo accepts, you'll get a direct message 30 minutes before.");
    const other = await run(press('mplus-join:7:50:DPS'), {}, [ok()]);
    assertEquals([other.last.content, other.saved], [NOT_YOURS, []]);
  }
);

Deno.test('the reminder menu saves a time or none', async () => {
  const hour = await run(press('mplus-remind:7:1', ['60']), {}, [ok()]);
  assertEquals(hour.saved, [['setReminder', RAIDER, 7, 1, 60]]);
  assertStringIncludes(hour.last.content, '1 hour before');
  const none = await run(press('mplus-remind:7:1', ['0']), {}, [ok()]);
  assertEquals(none.saved, [['setReminder', RAIDER, 7, 1, null]]);
  assertStringIncludes(none.last.content, 'No reminder');
});

Deno.test('the boxes of /mplus start list times, dungeons and characters as they are typed', async () => {
  const typing = (name: string, value: string, ...others: unknown[]) => ({
    type: 4,
    data: { name: 'mplus', options: [{ type: 1, name: 'start', options: [...others, { name, value, focused: true }] }] }
  });
  const names = async (name: string, value: string, ...others: unknown[]) =>
    (await run(typing(name, value, ...others), { member: TWO })).answer.data.choices.map((c: any) => c.name);
  assertEquals(await names('day', 'mon'), ['Mon, Dec 28']);
  assertEquals(await names('time', '2pm'), ['2:00 PM EST']);
  // 2 PM has passed once today is picked.
  assertEquals(
    await names('time', '2pm', { name: 'day', value: '2026-12-26' }),
    TYPE_A_TIME.map((c) => c.name)
  );
  assertEquals(await names('dungeon', ''), ['Any', 'Voidscar Arena']);
  assertEquals(await names('character', 'kator'), ['Katorrí-Stormrage']);
});
