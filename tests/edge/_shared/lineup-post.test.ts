// The weekly boss lineup post (#1709): which week it covers, the grid (who
// comes in and goes out at each boss), its drawing, and posting, editing and
// leaving alone the week's message.
import { assert, assertEquals } from 'jsr:@std/assert@1';
import {
  type LineupBoss,
  type LineupContext,
  type LineupDb,
  type TeamLineup,
  WEEK_FINISHED,
  type WeekPost,
  currentWeek,
  finishLineups,
  lineupGrid,
  lineupSvg,
  postLineupNow,
  sweepLineups,
  weekNights,
  swapLines,
  syncLineup
} from '../../../supabase/functions/_shared/lineup-post.ts';
import type { Night, RosterRow } from '../../../supabase/functions/_shared/signup-sheet.ts';
import { CHANNEL, ROLE, SERVER, fakeDiscord } from '../_support/sheets.ts';

const player = (id: number, name: string, role: string, className = 'Mage', over = {}): RosterRow => ({
  id,
  nameRealm: `${name}-Stormrage`,
  nickname: null,
  isBench: false,
  role,
  className,
  spec: 'Frost',
  ...over
});
const ROSTER = [
  player(1, 'Fluffy', 'Tank', 'Warrior'),
  player(2, 'Kat', 'Ranged', 'Warlock'),
  player(3, 'Noc', 'Ranged', 'Shaman'),
  player(4, 'Brooke', 'Heal', 'Priest'),
  player(5, 'Benchy', 'Melee', 'Rogue', { isBench: true }),
  player(6, 'Sub', 'Melee', 'Rogue', { isBench: true })
];
// Kat out for the second boss, Noc in for her; Sub (bench) in for the third.
const BOSSES: LineupBoss[] = [
  { name: "Nek'zali", position: 1, playerIds: [1, 2, 4] },
  { name: 'Sentinels', position: 2, playerIds: [1, 3, 4] },
  { name: 'Vashnik', position: 3, playerIds: [1, 3, 4, 6] }
];
const SETTING = { channelId: CHANNEL, pingRoleId: ROLE, weekday: 3, time: '18:00:00', timezone: 'America/New_York' };
const LINEUP: TeamLineup = {
  team: { id: 1, name: 'Phoenix', slug: 'phoenix', serverId: SERVER, quietHours: null, afterRaid: 'finish' },
  setting: SETTING
};
const RAID: Night = { exists: true, startTime: '21:00:00', timezone: 'America/New_York', isOptional: false };

Deno.test('the week is the latest time the post was due: Wednesday 6 PM Eastern', () => {
  // Thursday 2026-11-05, noon Eastern.
  assertEquals(currentWeek(SETTING, new Date('2026-11-05T17:00:00Z')).weekOf, '2026-11-04');
  // Wednesday 5 PM Eastern, an hour before: still last week's.
  assertEquals(currentWeek(SETTING, new Date('2026-11-04T22:00:00Z')).weekOf, '2026-10-28');
  // Wednesday 6 PM Eastern exactly: this week's.
  const at = currentWeek(SETTING, new Date('2026-11-04T23:00:00Z'));
  assertEquals([at.weekOf, at.due.toISOString()], ['2026-11-04', '2026-11-04T23:00:00.000Z']);
});

Deno.test('the grid marks who comes in and who goes out at each boss', () => {
  const grid = lineupGrid(ROSTER, BOSSES);
  assertEquals(grid.bosses, ["Nek'zali", 'Sentinels', 'Vashnik']);
  assertEquals(
    grid.groups.map((g) => [g.label, g.rows.map((r) => `${r.name} ${r.cells.join(',')}`)]),
    [
      ['Tanks', ['Fluffy in,in,in']],
      ['Healers', ['Brooke in,in,in']],
      // The bench is left off unless in for a boss.
      ['Melee', ['Sub out,out,came']],
      ['Ranged', ['Kat in,went,out', 'Noc out,came,in']]
    ]
  );
  assertEquals(grid.swaps, [
    { came: [], went: [] },
    { came: ['Noc'], went: ['Kat'] },
    { came: ['Sub'], went: [] }
  ]);
  assertEquals(swapLines(grid), ['2. Sentinels: Noc in; Kat out', '3. Vashnik: Sub in']);
});

Deno.test('the drawing names each raider in class colour, marks swaps by direction, and lists them by boss', () => {
  const svg = lineupSvg(lineupGrid(ROSTER, BOSSES));
  assert(svg.includes('fill="#8788ee">Kat</text>'));
  // A green up-arrow for Noc coming in, a red down-arrow for Kat going out.
  assert(svg.includes('fill="#3fd68a"/>'));
  assert(svg.includes('fill="#ff6b6b"/>'));
  assert(svg.includes('>SWAPS BY BOSS</text>'));
  assert(svg.includes('>Noc in;</tspan> <tspan fill="#ff6b6b">Kat out</tspan>'));
});

// Kat plays Destruction on the first boss; Noc comes in on their Restoration
// Druid alt for the second and goes back to their main for the third (#1873).
const PICKED: LineupBoss[] = [
  { ...BOSSES[0], picks: { 2: { character: null, className: null, spec: 'Destruction' } } },
  { ...BOSSES[1], picks: { 3: { character: 'Nocheal', className: 'Druid', spec: 'Restoration' } } },
  { ...BOSSES[2], picks: {} }
];

Deno.test('the swaps name a character or spec picked for a boss, where it starts and ends (#1873)', () => {
  assertEquals(swapLines(lineupGrid(ROSTER, PICKED)), [
    "1. Nek'zali: Kat as Destruction",
    '2. Sentinels: Noc on Nocheal (Restoration Druid) in; Kat out',
    '3. Vashnik: Sub in; Noc back on their main'
  ]);
});

Deno.test('a raider with no picks has the same row as before picks, so the post is unchanged (#1873)', () => {
  const rows = lineupGrid(ROSTER, PICKED).groups.flatMap((g) => g.rows);
  assertEquals(
    rows.filter((r) => r.picks).map((r) => r.name),
    ['Kat', 'Noc']
  );
  assertEquals(
    lineupGrid(
      ROSTER,
      BOSSES.map((b) => ({ ...b, picks: {} }))
    ),
    lineupGrid(ROSTER, BOSSES)
  );
  assert(!lineupSvg(lineupGrid(ROSTER, BOSSES)).includes('spec-icon:'));
});

Deno.test('the drawing shows a picked cell as the spec’s icon framed in the class played (#1873)', () => {
  const svg = lineupSvg(lineupGrid(ROSTER, PICKED));
  assert(svg.includes('href="spec-icon:warlock-destruction"'));
  assert(svg.includes('href="spec-icon:druid-restoration"'));
  assert(svg.includes('stroke="#ff7c0a"'));
});

Deno.test('a boss nobody is picked for is not compared with, so nobody swaps around it (#2326)', () => {
  const none = (position: number): LineupBoss => ({ name: `Empty ${position}`, position, playerIds: [] });
  // First: the raid is simply in for the boss after it.
  const first = lineupGrid(ROSTER, [none(1), { ...BOSSES[0], position: 2 }]);
  assertEquals(first.swaps, [
    { came: [], went: [] },
    { came: [], went: [] }
  ]);
  assertEquals(swapLines(first), []);
  // In the middle: the boss after it is compared with the one before it, a
  // character picked on both included.
  const alt = { 1: { character: 'Tanky', className: 'Druid', spec: 'Guardian' } };
  const middle = lineupGrid(ROSTER, [{ ...BOSSES[0], picks: alt }, none(2), { ...BOSSES[1], position: 3, picks: alt }]);
  assertEquals(middle.swaps, [
    { came: [], went: [] },
    { came: [], went: [] },
    { came: ['Noc'], went: ['Kat'] }
  ]);
  assertEquals(swapLines(middle), ["1. Nek'zali: Fluffy on Tanky (Guardian Druid)", '3. Sentinels: Noc in; Kat out']);
});

Deno.test('a long swap list is cut short in the picture and the words, and the picture stays short (#2326)', () => {
  const ids = (from: number, count: number) => Array.from({ length: count }, (_, k) => from + k);
  const raid = ids(1, 40).map((id) => player(id, `P${String(id).padStart(2, '0')}`, 'Ranged'));
  const grid = (swapping: number) =>
    lineupGrid(raid, [
      { name: 'One', position: 1, playerIds: ids(1, 20) },
      { name: 'Two', position: 2, playerIds: [...ids(1 + swapping, 20 - swapping), ...ids(21, swapping)] }
    ]);
  const size = (svg: string) =>
    svg
      .match(/width="([\d.]+)" height="([\d.]+)"/)!
      .slice(1)
      .map(Number);

  assertEquals(swapLines(grid(20)), [
    '2. Two: P21, P22, P23, P24, P25, +15 more in; P01, P02, P03, P04, P05, +15 more out'
  ]);
  assertEquals(lineupSvg(grid(20)).match(/>\+15 more (in;|out)</g)?.length, 2);
  // Six names fit, so none is hidden behind "+1 more"; twenty take no more room.
  assert(!lineupSvg(grid(6)).includes('more'));
  assertEquals(size(lineupSvg(grid(20))), size(lineupSvg(grid(6))));
  // Every swap is still in the grid itself.
  assertEquals(grid(20).swaps[1].came.length, 20);
});

Deno.test('the drawing is wider than tall for a full raid, or Discord shrinks it (#2326)', () => {
  const roles = ['Tank', 'Tank', ...Array(4).fill('Heal'), ...Array(7).fill('Melee'), ...Array(9).fill('Ranged')];
  const raid = roles.map((role, i) => player(i + 1, `Raider${i + 1}`, role));
  const bosses = Array.from({ length: 10 }, (_, i) => ({
    name: `Boss ${i + 1}`,
    position: i + 1,
    playerIds: raid.map((p) => p.id).filter((id) => id !== 13 + (i % 2) && id !== 22)
  }));
  const [width, height] = lineupSvg(lineupGrid(raid, bosses))
    .match(/width="([\d.]+)" height="([\d.]+)"/)!
    .slice(1)
    .map(Number);
  assert(width > height * 1.3, `${width} by ${height}`);
  // A long name gets a wider column, not smaller letters.
  const long = lineupSvg(lineupGrid([...raid, player(99, 'Spoonsakimbööö', 'Ranged')], bosses));
  assertEquals(
    [...long.matchAll(/font-size="(\d+)" font-weight="700" fill="[^"]+">(?:Raider|Spoon)/g)].map((m) => m[1]),
    Array(23).fill('22')
  );
  assert(Number(long.match(/width="([\d.]+)"/)![1]) > width);
  // Only one role in: still drawn, its swaps beside it.
  assert(lineupSvg(lineupGrid([ROSTER[1], ROSTER[2]], BOSSES)).includes('>SWAPS BY BOSS</text>'));
});

// -- Posting -------------------------------------------------------------------

function fakeLineups(over: Partial<{ bosses: Record<string, LineupBoss[]>; nights: Record<string, Night> }> = {}) {
  const rows = new Map<string, WeekPost & { finished?: boolean }>();
  const log: string[] = [];
  const db: LineupDb = {
    allLineups: () => Promise.resolve([LINEUP]),
    teamLineup: () => Promise.resolve(LINEUP),
    night: (_t, date) => Promise.resolve((over.nights ?? { '2026-11-05': RAID })[date] ?? { ...RAID, exists: false }),
    roster: () => Promise.resolve(ROSTER),
    bosses: (_t, date) => Promise.resolve((over.bosses ?? { '2026-11-05': BOSSES })[date] ?? []),
    postedLineup: (_t, week) => {
      const row = rows.get(week);
      return Promise.resolve(row ? { ...row, finished: !!row.finished } : null);
    },
    saveLineup(_t, week, post) {
      log.push(`save ${week} ${post.messageId}`);
      if (rows.has(week)) return Promise.resolve(false);
      rows.set(week, post);
      return Promise.resolve(true);
    },
    updateLineup(_t, week, post) {
      log.push(`update ${week} ${post.messageId}`);
      rows.set(week, post);
      return Promise.resolve();
    },
    previousWeek: (_t, before) =>
      Promise.resolve(
        [...rows.keys()]
          .filter((w) => w < before)
          .sort()
          .at(-1) ?? null
      ),
    markPosted() {
      log.push('markPosted');
      return Promise.resolve();
    },
    unfinishedWeeks: () =>
      Promise.resolve(
        [...rows.entries()]
          .filter(([, r]) => r.messageId !== null && !r.finished)
          .map(([weekOf, r]) => ({
            weekOf,
            channelId: r.channelId!,
            messageId: r.messageId!,
            coversUntil: r.coversUntil ?? null
          }))
      ),
    finishLineup(_t, week) {
      log.push('finish ' + week);
      rows.get(week)!.finished = true;
      return Promise.resolve();
    }
  };
  return { db, rows, log };
}

const PNG = new Uint8Array([137, 80, 78, 71]);
// Thursday 2026-11-05 noon Eastern; that night's raid is at 9 PM.
const NOW = new Date('2026-11-05T17:00:00Z');
const MSG = `/channels/${CHANNEL}/messages`;
const WEEK = '2026-11-04';

function context(over: Parameters<typeof fakeLineups>[0] = {}, routes = {}) {
  const lineups = fakeLineups(over);
  const discord = fakeDiscord(routes);
  const ctx: LineupContext = { db: lineups.db, discord: discord.call, now: NOW, draw: () => Promise.resolve(PNG) };
  return { ctx, calls: discord.calls, ...lineups };
}

// The key a first post records, for the runs after it.
async function postedKey(draw = true): Promise<string> {
  const first = context();
  if (!draw) first.ctx.draw = undefined;
  await syncLineup(first.ctx, LINEUP);
  return first.rows.get(WEEK)!.key;
}

const pictures = (body: any): string[] =>
  body.components
    .flatMap((c: any) => c.components ?? [])
    .flatMap((c: any) => (c.items ?? []).map((i: any) => i.media.url));

Deno.test('the week’s post goes up with a grid per night, pinging the role, and is recorded', async () => {
  const { ctx, calls, rows, log } = context();
  assertEquals(await syncLineup(ctx, LINEUP), 'posted');
  const post = calls.find((c) => c.key === `POST ${MSG}`)!;
  // A component message: Discord refuses one that has content or embeds.
  assertEquals([post.body.flags, post.body.content, post.body.embeds], [1 << 15, undefined, undefined]);
  assertEquals(post.body.components[0].content, `<@&${ROLE}>`);
  assertEquals(post.body.allowed_mentions, { parse: [], roles: [ROLE] });
  assertEquals(post.files!.length, 1);
  assertEquals(pictures(post.body)[0], `attachment://${post.files![0].name}`);
  assert(post.body.attachments[0].description.includes('Sentinels: Noc in; Kat out'));
  assertEquals(rows.get(WEEK)?.messageId, 'm1');
  assert(log.includes('markPosted'));
});

Deno.test('a week with no lineup saved posts nothing', async () => {
  const { ctx, calls } = context({ bosses: {} });
  assertEquals(await syncLineup(ctx, LINEUP), 'no lineup');
  assertEquals(calls.length, 0);
});

Deno.test('a week whose nights have all started is not posted late', async () => {
  const { ctx, calls } = context({
    nights: { '2026-11-04': { ...RAID, startTime: '09:00:00' } },
    bosses: { '2026-11-04': BOSSES }
  });
  // The 11-04 raid at 9 AM is before the post was due; nothing else this week.
  assertEquals(await syncLineup(ctx, LINEUP), 'no lineup');
  assertEquals(calls.length, 0);
});

Deno.test('a posted week showing this lineup is left alone without asking Discord, picture or text', async () => {
  for (const draw of [true, false]) {
    const key = await postedKey(draw);
    const same = context();
    if (!draw) same.ctx.draw = undefined;
    same.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key });
    assertEquals(await syncLineup(same.ctx, LINEUP), 'unchanged');
    assertEquals(same.calls.length, 0);
  }
});

Deno.test('a changed lineup edits the post, pinging nobody, even one sent as text (CodeRabbit on #1761)', async () => {
  // Who's in for a boss changes; the boss list doesn't.
  const key = await postedKey(false);
  const moved = [BOSSES[0], { ...BOSSES[1], playerIds: [1, 2, 4] }, BOSSES[2]];
  const changed = context({ bosses: { '2026-11-05': moved } });
  changed.ctx.draw = undefined;
  changed.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key });
  assertEquals(await syncLineup(changed.ctx, LINEUP), 'edited');
  const edit = changed.calls.find((c) => c.key === `PATCH ${MSG}/m1`)!;
  assertEquals(edit.body.allowed_mentions, { parse: [] });
  assert(!JSON.stringify(edit.body.components).includes(ROLE));
  // A post from before #2326 loses its embed and tag text, which can't stay.
  assertEquals([edit.body.content, edit.body.embeds], [null, []]);
  assert(changed.rows.get(WEEK)!.key !== key);
});

Deno.test('a character or spec picked after the post went up edits it, and the alt text names it (#1873)', async () => {
  const key = await postedKey();
  const changed = context({ bosses: { '2026-11-05': PICKED } });
  changed.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key });
  assertEquals(await syncLineup(changed.ctx, LINEUP), 'edited');
  const edit = changed.calls.find((c) => c.key === `PATCH ${MSG}/m1`)!;
  assert(edit.body.attachments[0].description.includes('Noc on Nocheal (Restoration Druid) in'));
});

Deno.test('a night moved to another time edits the post, with the same bosses and players', async () => {
  const key = await postedKey();
  const moved = context({ nights: { '2026-11-05': { ...RAID, startTime: '20:00:00' } } });
  moved.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key });
  assertEquals(await syncLineup(moved.ctx, LINEUP), 'edited');
});

Deno.test('a schedule moved mid-week posts only the nights the last post didn’t cover', async () => {
  const two = { '2026-11-05': RAID, '2026-11-07': RAID };
  const both = { bosses: { '2026-11-05': BOSSES, '2026-11-07': BOSSES }, nights: two };
  const shown = (calls: { key: string; body: any }[]) =>
    calls.find((c) => c.key === `POST ${MSG}`)?.body.components.filter((c: any) => c.type === 17).length ?? 0;

  // Moved earlier: Fridays to Wednesdays. The Friday 10-30 post covered up
  // to 11-06, so this week's shows only Saturday 11-07.
  const earlier = context(both);
  earlier.rows.set('2026-10-30', { messageId: 'm0', channelId: CHANNEL, key: 'old' });
  assertEquals(await syncLineup(earlier.ctx, LINEUP), 'posted');
  assertEquals(shown(earlier.calls), 1);

  // Moved later: Mondays to Wednesdays. The Monday 11-02 post covered up to
  // 11-09: nothing left this week.
  const later = context(both);
  later.rows.set('2026-11-02', { messageId: 'm0', channelId: CHANNEL, key: 'old' });
  assertEquals(await syncLineup(later.ctx, LINEUP), 'no lineup');
  assertEquals(later.calls.length, 0);

  // The usual week, seven days after the last: both nights.
  const usual = context(both);
  usual.rows.set('2026-10-28', { messageId: 'm0', channelId: CHANNEL, key: 'old' });
  assertEquals(await syncLineup(usual.ctx, LINEUP), 'posted');
  assertEquals(shown(usual.calls), 2);
});

Deno.test('a repost that can’t be recorded is taken back down', async () => {
  const { ctx, calls, rows } = context();
  rows.set(WEEK, { messageId: null, channelId: null, key: 'empty' });
  ctx.db.updateLineup = () => Promise.reject(new Error('database hiccup'));
  let failed = false;
  await syncLineup(ctx, LINEUP).catch(() => (failed = true));
  assert(failed);
  assert(calls.some((c) => c.key === `DELETE ${MSG}/m1`));
});

Deno.test('the week’s message is edited in the channel it went to, after the channel changes', async () => {
  const OLD = '200000000000000009';
  const { ctx, calls, rows } = context();
  rows.set(WEEK, { messageId: 'm1', channelId: OLD, key: 'older' });
  assertEquals(await syncLineup(ctx, LINEUP), 'edited');
  assert(calls.some((c) => c.key === `PATCH /channels/${OLD}/messages/m1`));
});

Deno.test(
  'a lineup emptied after it posted takes the post down and keeps the week; back, it posts unpinged',
  async () => {
    const key = await postedKey();
    const emptied = context({ bosses: {} }, { [`DELETE ${MSG}/m1`]: { status: 204 } });
    emptied.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key });
    assertEquals(await syncLineup(emptied.ctx, LINEUP), 'edited');
    assertEquals(
      emptied.calls.map((c) => c.key),
      [`DELETE ${MSG}/m1`]
    );
    assertEquals(emptied.rows.get(WEEK), {
      messageId: null,
      channelId: null,
      key: 'empty',
      coversUntil: '2026-11-11T23:00:00.000Z'
    });

    const back = context();
    back.rows.set(WEEK, { messageId: null, channelId: null, key: 'empty' });
    assertEquals(await syncLineup(back.ctx, LINEUP), 'posted');
    const post = back.calls.find((c) => c.key === `POST ${MSG}`)!;
    assert(!JSON.stringify(post.body.components).includes(ROLE));
    assertEquals(post.body.allowed_mentions, { parse: [], roles: [] });
    assertEquals(back.rows.get(WEEK)?.messageId, 'm1');
  }
);

Deno.test('a take-down Discord doesn’t confirm is tried again on the next run', async () => {
  const emptied = context({ bosses: {} }, { [`DELETE ${MSG}/m1`]: { status: 500 } });
  emptied.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key: 'older' });
  let failed = false;
  await syncLineup(emptied.ctx, LINEUP).catch(() => (failed = true));
  assert(failed);
  assertEquals(emptied.rows.get(WEEK)?.messageId, 'm1');
});

Deno.test('the week ends at the same clock time seven days on, across a clock change', async () => {
  // Saturdays at 6 PM Eastern; the clocks went back overnight (2026-11-01).
  const setting = { ...SETTING, weekday: 6 };
  const week = currentWeek(setting, new Date('2026-11-01T12:00:00Z'));
  assertEquals(week.weekOf, '2026-10-31');
  // A raid at 5:30 PM Eastern on the next Saturday, half an hour before the
  // next post: in this week's.
  const nights = { '2026-11-07': { ...RAID, startTime: '17:30:00' } };
  const db = fakeLineups({ nights }).db;
  assertEquals(
    (await weekNights(db, 1, week, setting)).map((n) => n.raidDate),
    ['2026-11-07']
  );
});

Deno.test(
  'a post time the clocks skip still ends the week at the next post’s own time (CodeRabbit on #1761)',
  async () => {
    // Sundays at 2:30 AM Eastern; 2027-03-14 has no 2:30 (the clocks jump to 3:00).
    const setting = { ...SETTING, weekday: 0, time: '02:30:00' };
    const week = currentWeek(setting, new Date('2027-03-15T12:00:00Z'));
    assertEquals(week.weekOf, '2027-03-14');
    // A raid at 3 AM the next Sunday starts after the next post (2:30): not this week's.
    const db = fakeLineups({ nights: { '2027-03-21': { ...RAID, startTime: '03:00:00' } } }).db;
    assertEquals(await weekNights(db, 1, week, setting), []);
  }
);

Deno.test('a picture that can’t be drawn sends the night as text: its bosses and swaps', async () => {
  const { ctx, calls } = context();
  ctx.draw = () => Promise.reject(new Error('no fonts'));
  await syncLineup(ctx, LINEUP);
  const post = calls.find((c) => c.key === `POST ${MSG}`)!;
  assertEquals(post.files, undefined);
  assertEquals(pictures(post.body), []);
  assert(JSON.stringify(post.body.components).includes('**2** Sentinels: Noc in; Kat out'));
});

Deno.test('/officer post lineup posts one night now, pinging nobody, and is not recorded as the week’s', async () => {
  const { ctx, calls, rows } = context();
  assertEquals(await postLineupNow(ctx, 1, '2026-11-05'), 'posted');
  const post = calls.find((c) => c.key === `POST ${MSG}`)!;
  assertEquals(post.body.allowed_mentions, { parse: [] });
  assertEquals(rows.size, 0);
  assertEquals(await postLineupNow(context({ bosses: {} }).ctx, 1, '2026-11-05'), 'no lineup');
});

// -- Once the week's raids have passed (#1825) ------------------------------------

const keys = (calls: Array<{ key: string }>) => calls.map((c) => c.key);

// Thursday 11-05's raid starts 02:00Z on 11-06; Monday 11-09's at 02:00Z on 11-10.
const THURSDAY_OVER = new Date(Date.parse('2026-11-06T02:00:00Z') + 4 * 3_600_000);
const MONDAY_OVER = new Date(Date.parse('2026-11-10T02:00:00Z') + 4 * 3_600_000);
const EMBED_POST = { status: 200, body: { flags: 0, components: [] } };
const TWO_NIGHTS = {
  nights: { '2026-11-05': RAID, '2026-11-09': RAID },
  bosses: { '2026-11-05': BOSSES, '2026-11-09': BOSSES }
};

Deno.test('the week’s post is marked finished once its last raid night has passed, and not before', async () => {
  // An embed post, from before #2326.
  const { ctx, calls, rows } = context(TWO_NIGHTS, { [`GET ${MSG}/m1`]: EMBED_POST });
  await syncLineup(ctx, LINEUP);
  calls.length = 0;
  // Thursday is over, Monday still to come: left alone.
  ctx.now = THURSDAY_OVER;
  assertEquals((await sweepLineups(ctx)).finished, 0);
  assertEquals(
    calls.filter((c) => c.key === `PATCH ${MSG}/m1`).map((c) => c.body?.content ?? null),
    []
  );
  ctx.now = MONDAY_OVER;
  assertEquals((await sweepLineups(ctx)).finished, 1);
  const done = calls.filter((c) => c.body?.content === WEEK_FINISHED);
  assertEquals(keys(done), [`PATCH ${MSG}/m1`]);
  assertEquals(done[0].body.components, []);
  assert(rows.get(WEEK)!.finished);

  // Finished for good: a later change to the lineup neither edits nor reposts it.
  calls.length = 0;
  assertEquals(await syncLineup(ctx, LINEUP), 'passed');
  assertEquals((await sweepLineups(ctx)).finished, 0);
  assertEquals(calls, []);
});

Deno.test(
  'a finished component post keeps its lineup and picture, with the notice above and no button (#2326)',
  async () => {
    const sent = [
      {
        type: 17,
        id: 1,
        components: [
          { type: 10, content: 'Lineup' },
          {
            type: 12,
            items: [
              { media: { url: 'https://cdn.discordapp.com/attachments/1/2/lineup-k-0.png?ex=1' }, description: 'alt' }
            ]
          }
        ]
      },
      { type: 1, components: [{ type: 2 }] }
    ];
    const { ctx, calls, rows } = context(
      {},
      { [`GET ${MSG}/m1`]: { status: 200, body: { flags: 1 << 15, components: sent } } }
    );
    rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key: 'k' });
    ctx.now = THURSDAY_OVER;
    assertEquals((await finishLineups(ctx, LINEUP)).finished, 1);
    const { body } = calls.find((c) => c.key === `PATCH ${MSG}/m1`)!;
    assertEquals(body.content, undefined);
    assertEquals(body.components[0], { type: 10, content: WEEK_FINISHED });
    assertEquals(
      body.components.map((c: any) => c.type),
      [10, 17]
    );
    assertEquals(pictures(body), ['attachment://lineup-k-0.png']);

    // Deleted by hand: let go. Discord down: tried again.
    for (const [status, finished] of [
      [404, 1],
      [500, 0]
    ]) {
      const gone = context({}, { [`GET ${MSG}/m1`]: { status } });
      gone.rows.set(WEEK, { messageId: 'm1', channelId: CHANNEL, key: 'k' });
      gone.ctx.now = THURSDAY_OVER;
      assertEquals((await finishLineups(gone.ctx, LINEUP)).finished, finished);
    }
  }
);

Deno.test('a team that chose Delete has the week’s post deleted once its raids have passed', async () => {
  const deleting = { ...LINEUP, team: { ...LINEUP.team, afterRaid: 'delete' as const } };
  const { ctx, calls } = context();
  await syncLineup(ctx, deleting);
  ctx.db.allLineups = () => Promise.resolve([deleting]);
  calls.length = 0;
  ctx.now = THURSDAY_OVER;
  assertEquals((await sweepLineups(ctx)).finished, 1);
  assertEquals(keys(calls.filter((c) => c.key.startsWith('DELETE'))), [`DELETE ${MSG}/m1`]);
});

Deno.test('a posting time moved later in the season does not finish an older week early', async () => {
  // Wednesday 11-11's raid at 5 PM Eastern is in the 11-04 post, which runs
  // to Wednesday 6 PM. Then the post moves to 4 PM.
  const { ctx } = context({
    nights: { '2026-11-05': RAID, '2026-11-11': { ...RAID, startTime: '17:00:00' } },
    bosses: { '2026-11-05': BOSSES }
  });
  await syncLineup(ctx, LINEUP);
  const moved = { ...LINEUP, setting: { ...SETTING, time: '16:00:00' } };
  ctx.db.allLineups = () => Promise.resolve([moved]);
  // Wednesday 4:30 PM Eastern: Thursday's raid is over, Wednesday's not started.
  ctx.now = new Date('2026-11-11T21:30:00Z');
  assertEquals((await sweepLineups(ctx)).finished, 0);
  ctx.now = new Date('2026-11-12T02:00:00Z');
  assertEquals((await sweepLineups(ctx)).finished, 1);
});

Deno.test('one week failing to finish leaves it for the next run and finishes the rest', async () => {
  const { ctx, rows } = context(
    {},
    { [`GET ${MSG}/old`]: EMBED_POST, [`GET ${MSG}/older`]: EMBED_POST, [`PATCH ${MSG}/old`]: { status: 500 } }
  );
  rows.set('2026-10-21', { messageId: 'old', channelId: CHANNEL, key: 'k1' });
  rows.set('2026-10-28', { messageId: 'older', channelId: CHANNEL, key: 'k2' });
  ctx.now = THURSDAY_OVER;
  const counts = await sweepLineups(ctx);
  assertEquals([counts.finished, counts.failed], [1, 1]);
  assertEquals([!!rows.get('2026-10-21')!.finished, !!rows.get('2026-10-28')!.finished], [false, true]);
});
