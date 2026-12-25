// The sims reminder (#1891): when a day is due, who it tags and why, and that
// one day posts once at most.
import { assert, assertEquals } from 'jsr:@std/assert@1';
import {
  dueDay,
  type ReminderPlayer,
  reminderMessages,
  type SimsReminder,
  type SimsReminderDb,
  sweepSimsReminders,
  whoNeedsSims
} from '../../../supabase/functions/discord-bot-webhook/sims-reminder.ts';
import type { TeamSim } from '../../../supabase/functions/_shared/sims.ts';

// Monday 2026-12-28, 6:10 PM Eastern.
const NOW = new Date('2026-12-28T23:10:00Z');
const at = (iso: string) => new Date(iso);
const REMINDER: SimsReminder = {
  teamId: 1,
  teamName: 'Phoenix',
  serverId: '100',
  channelId: '200',
  weekdays: [1, 2],
  time: '18:00:00',
  timezone: 'America/New_York',
  doneOn: '2026-12-22',
  lastPostedAt: null,
  revision: '0',
  quietHours: null
};

Deno.test("a day is due from its time, in the team's time zone, until it is dealt with", () => {
  assertEquals(dueDay(REMINDER, at('2026-12-28T22:59:00Z')), null);
  assertEquals(dueDay(REMINDER, NOW), '2026-12-28');
  assertEquals(dueDay({ ...REMINDER, doneOn: '2026-12-28' }, NOW), null);
  // Wednesday isn't picked, and Tuesday's was dealt with.
  assertEquals(dueDay({ ...REMINDER, doneOn: '2026-12-29' }, at('2026-12-30T23:30:00Z')), null);
  // Held overnight, a day still counts the next morning, but not a day later.
  const tuesday = { ...REMINDER, weekdays: [2] };
  assertEquals(dueDay(tuesday, at('2026-12-30T14:00:00Z')), '2026-12-29');
  assertEquals(dueDay(tuesday, at('2026-12-31T01:00:00Z')), null);
  // 25 hours on the night the clocks go back, held until 21:45.
  const saturday = { ...REMINDER, weekdays: [6], time: '22:00', doneOn: null };
  assertEquals(dueDay(saturday, at('2026-11-02T02:45:00Z')), '2026-10-31');
  // Two hours longer where the clocks move by two.
  const troll = { ...saturday, timezone: 'Antarctica/Troll' };
  assertEquals(dueDay(troll, at('2026-10-25T21:45:00Z')), '2026-10-24');
});

Deno.test("a day is the team's own, ahead of or behind the UTC date", () => {
  // 11 PM Monday in Los Angeles is Tuesday in UTC.
  const west = { ...REMINDER, weekdays: [1], time: '23:00', timezone: 'America/Los_Angeles' };
  assertEquals(dueDay(west, at('2026-12-29T07:05:00Z')), '2026-12-28');
  // 8 AM Tuesday in Sydney is still Monday in UTC.
  const east = { ...REMINDER, weekdays: [2], time: '08:00', timezone: 'Australia/Sydney' };
  assertEquals(dueDay(east, at('2026-12-28T21:05:00Z')), '2026-12-29');
});

const player = (id: number, name: string, over: Partial<ReminderPlayer> = {}): ReminderPlayer => ({
  id,
  name_realm: `${name}-Stormrage`,
  nickname: null,
  classes_specs: { class: 'Warlock', spec: 'Demonology' },
  discordId: String(500 + id),
  ...over
});
const sim = (
  playerId: number,
  difficulty: 'heroic' | 'mythic',
  simmed_at = '2026-12-27T00:00:00Z',
  over = {}
): TeamSim => ({
  player_id: playerId,
  difficulty,
  source: 'raidbots',
  simmed_at,
  fight_style: 'Patchwerk',
  target_count: 1,
  fight_length: 300,
  gear_item_level: null,
  gear_now: null,
  className: 'Warlock',
  spec: 'Demonology',
  character_sim_results: [],
  ...over
});
const OLD = '2026-12-12T00:00:00Z';

const PLAYERS = [
  player(1, 'Fresh'),
  player(2, 'Nosims'),
  player(3, 'Old'),
  player(4, 'Half'),
  player(5, 'Offspec'),
  player(6, 'Healer', { classes_specs: { class: 'Shaman', spec: 'Restoration' } })
];
const SIMS = [
  sim(1, 'heroic'),
  sim(1, 'mythic'),
  sim(3, 'heroic', OLD),
  sim(3, 'mythic', OLD),
  sim(4, 'heroic'),
  // Another spec's sim doesn't count for the roster spec.
  sim(5, 'heroic', undefined, { spec: 'Affliction' }),
  sim(5, 'mythic', undefined, { spec: 'Affliction' }),
  // A QE Live sim stands in for every setup.
  ...(['heroic', 'mythic'] as const).map((d) =>
    sim(6, d, undefined, {
      source: 'qe_live',
      fight_style: null,
      target_count: null,
      fight_length: null,
      className: 'Shaman',
      spec: 'Restoration'
    })
  )
];
const told = (config: unknown, players = PLAYERS) =>
  Object.fromEntries(whoNeedsSims(players, SIMS, config, NOW).map((n) => [n.player.name_realm.split('-')[0], n.text]));

Deno.test('it names exactly the raiders with no sim or an out-of-date one, and why', () => {
  assertEquals(told(null), {
    Nosims: 'No Heroic or Mythic sim',
    Old: 'Heroic and Mythic sims out of date',
    Half: 'No Mythic sim',
    Offspec: 'No Heroic or Mythic sim'
  });
});

Deno.test("it follows the team's sim settings", () => {
  assertEquals(told({ simDifficulties: ['heroic'] }), {
    Nosims: 'No Heroic sim',
    Old: 'Heroic sim out of date',
    Offspec: 'No Heroic sim'
  });
  // One at any difficulty is enough, so Half needs nothing.
  assertEquals(Object.keys(told({ simNeedEach: false })), ['Nosims', 'Offspec', 'Old']);
  // 16 days old counts where the team counts 20.
  assert(!('Old' in told({ simStaleDays: 20 })));
  const setups = [
    { id: 'a', name: 'Single target', fightStyle: 'Patchwerk', targets: 1, minutes: 5, weight: 1 },
    { id: 'b', name: 'Several targets', fightStyle: 'Patchwerk', targets: 3, minutes: 5, weight: 1 }
  ];
  assertEquals(told({ simSetups: setups, simDifficulties: ['heroic'] }).Fresh, 'Heroic: no Several targets sim');
  // Loot switched off: the team doesn't use sims.
  assertEquals(told({ features: { loot: false } }), {});
});

Deno.test('the post groups raiders by reason, tags only them, and names whoever has no Discord account', () => {
  const needs = whoNeedsSims(
    [...PLAYERS, player(7, 'Unlinked', { discordId: null }), player(8, 'Secondchar', { discordId: '502' })],
    SIMS,
    null,
    NOW
  );
  const [message, ...more] = reminderMessages('Phoenix', needs, false);
  assertEquals(more, []);
  assertEquals(message.content.split('\n').slice(0, -1), [
    '**Phoenix: 6 raiders need a sim**',
    'No Heroic or Mythic sim: <@502> (Nosims), <@505>, <@502> (Secondchar), Unlinked',
    'Heroic and Mythic sims out of date: <@503>',
    'No Mythic sim: <@504>'
  ]);
  assertEquals(message.allowed_mentions.parse, []);
  assertEquals([...message.allowed_mentions.users].sort(), ['502', '503', '504', '505']);
});

Deno.test('a mention typed into a nickname pings nobody', () => {
  const needs = whoNeedsSims(
    [player(2, 'Nosims'), player(3, 'Old', { nickname: '<@502> <@999>', discordId: null })],
    [],
    null,
    NOW
  );
  const [message] = reminderMessages('Phoenix <@502>', needs, false);
  assertEquals(message.content.match(/<@\d+>/g), ['<@502>']);
  assertEquals(message.allowed_mentions.users, ['502']);
});

Deno.test('a long list goes out as several messages, each under the limit, with nobody lost', () => {
  const many = Array.from({ length: 150 }, (_, i) => player(i, `Raider${i}`, { discordId: String(5e17 + i * 1000) }));
  const messages = reminderMessages('Phoenix', whoNeedsSims(many, [], null, NOW), false);
  assert(messages.length > 1);
  for (const m of messages) assert(m.content.length <= 2000 && m.allowed_mentions.users.length <= 100);
  assertEquals(new Set(messages.flatMap((m) => m.allowed_mentions.users)).size, 150);
});

// The database's rule: a change lands only on the revision that was read.
function setup(
  over: Partial<SimsReminder> = {},
  players = PLAYERS,
  answers: Record<string, number> = {},
  during?: (method: string, state: SimsReminder) => void
) {
  const state = { ...REMINDER, ...over };
  const log: string[] = [];
  const posts: any[] = [];
  const db: SimsReminderDb = {
    reminders: () => Promise.resolve([{ ...state }]),
    takeDay(r, day) {
      if (r.revision !== state.revision) return Promise.resolve(null);
      log.push('take ' + day);
      state.doneOn = day;
      return Promise.resolve((state.revision += '+'));
    },
    giveBack(r, claim) {
      if (claim !== state.revision) return Promise.resolve();
      log.push('give back');
      state.doneOn = r.doneOn;
      state.revision += '+';
      return Promise.resolve();
    },
    teamConfig: () => Promise.resolve(null),
    players: () => Promise.resolve(players),
    sims: () => Promise.resolve(SIMS)
  };
  const run = (now = NOW) =>
    sweepSimsReminders({
      db,
      now,
      discord: (method, path, body) => {
        log.push(`${method} ${path}`);
        during?.(method, state);
        if (method === 'GET') return Promise.resolve({ status: 200, body: { guild_id: answers.guild ?? '100' } });
        posts.push(body);
        return Promise.resolve({ status: answers.post ?? 200, body: { id: '1' } });
      }
    });
  return { run, log, posts, state };
}

Deno.test('the day is taken before anything posts, and later runs that day post nothing', async () => {
  const { run, log, posts } = setup();
  assertEquals(await run(), { posted: 1, failed: 0 });
  assertEquals(log, ['GET /channels/200', 'take 2026-12-28', 'POST /channels/200/messages']);
  assertEquals(await run(at('2026-12-28T23:25:00Z')), { posted: 0, failed: 0 });
  assertEquals(posts.length, 1);
});

Deno.test('two runs at once post once', async () => {
  const { run, posts } = setup();
  await Promise.all([run(), run()]);
  assertEquals(posts.length, 1);
});

Deno.test('nobody needing a sim posts nothing, and the day is done', async () => {
  const { run, log, state } = setup({}, [PLAYERS[0]]);
  assertEquals(await run(), { posted: 0, failed: 0 });
  assertEquals(log, ['take 2026-12-28']);
  assertEquals(state.doneOn, '2026-12-28');
});

Deno.test('quiet hours hold the post until they end', async () => {
  const quietHours = { start: '18:00:00', end: '20:00:00', timezone: 'America/New_York' };
  const { run, posts } = setup({ quietHours });
  assertEquals(await run(), { posted: 0, failed: 0 });
  assertEquals(await run(at('2026-12-29T01:05:00Z')), { posted: 1, failed: 0 });
  assertEquals(posts.length, 1);
});

for (const [what, answers] of [
  ['a post Discord refuses', { post: 500 }],
  ["a channel in another team's server", { guild: 999 }]
] as [string, Record<string, number>][]) {
  Deno.test(`${what} leaves the day for the next run to try`, async () => {
    const { run, state } = setup({}, PLAYERS, answers);
    assertEquals(await run(), { posted: 0, failed: 1 });
    assertEquals(state.doneOn, '2026-12-22');
  });
}

Deno.test('a reminder turned off, moved or changed while the post is prepared does not post', async () => {
  const { run, posts } = setup({}, PLAYERS, {}, (method, state) => {
    if (method === 'GET') state.revision = 'saved';
  });
  assertEquals(await run(), { posted: 0, failed: 0 });
  assertEquals(posts.length, 0);
});

Deno.test('a failed post does not undo a save made meanwhile', async () => {
  const { run, state } = setup({}, PLAYERS, { post: 500 }, (method, s) => {
    if (method === 'POST') Object.assign(s, { revision: 'saved', doneOn: '2026-12-28' });
  });
  assertEquals(await run(), { posted: 0, failed: 1 });
  assertEquals(state.doneOn, '2026-12-28');
});

Deno.test('reminders that cannot be read are counted as failed, not thrown', async () => {
  const db = { reminders: () => Promise.reject(new Error('down')) } as unknown as SimsReminderDb;
  const discord = () => Promise.reject(new Error('not called'));
  assertEquals(await sweepSimsReminders({ db, now: NOW, discord }), { posted: 0, failed: 1 });
});
