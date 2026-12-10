// #2118 (20261210174724_sandbox_fake_loot.sql): the Sandbox's fake raiders and
// Kat's Sandbox character receive some of their BiS picks and get Heroic
// priority lists; no one else does, and nothing happens anywhere else. Each
// test runs the migration file itself inside one rolled-back transaction.
import { readFileSync } from 'node:fs';
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn } from './helpers.js';

afterAll(() => pool.end());

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261210174724_sandbox_fake_loot.sql', import.meta.url),
  'utf8'
);

// A Sandbox team in the given guild, four boss drops and one tier piece (no
// boss), three fake raiders, Kat's character and a real tester, each wishing
// for every item.
async function sandbox(q, guildId) {
  const team = (
    await q("insert into public.teams (name, guild_id, slug) values ('Sandbox', $1, 'sandbox') returning id", [guildId])
  ).rows[0].id;
  const items = [];
  for (const n of [1, 2, 3, 4, 5]) {
    const id = (
      await q("insert into public.items (name, slot) values ($1, 'Back') returning id", [`Fake loot test item ${n}`])
    ).rows[0].id;
    if (n < 5) await q("insert into public.item_bosses (item_id, boss) values ($1, 'Test Boss')", [id]);
    items.push(id);
  }
  const players = {};
  for (const name of [
    'Onefake-Sandbox',
    'Twofake-Sandbox',
    'Threefake-Sandbox',
    'Katorrí-Stormrage',
    'Realtester-Dalaran'
  ]) {
    players[name] = (
      await q('insert into public.players (team_id, name_realm) values ($1, $2) returning id', [team, name])
    ).rows[0].id;
    for (const item of items) {
      await q(
        "insert into public.item_preferences (team_id, player_id, item_id, status, season) values ($1, $2, $3, 'bis', public.current_season())",
        [team, players[name], item]
      );
    }
  }
  return { team, items, players };
}

const loot = async (q, team) =>
  (await q('select player_id, item_id, track, response, boss, season from public.rclc_loot where team_id = $1', [team]))
    .rows;
const ranks = async (q, team) =>
  (
    await q(
      'select item_id, rank, player_id, track from public.priority_order where team_id = $1 order by item_id, rank',
      [team]
    )
  ).rows;

describe('the Sandbox fake loot', () => {
  it('gives the fake raiders and Kat boss drops they wished for, and ranks who still wants each', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, items, players } = await sandbox(q, guild);
      await q(MIGRATION);
      const got = await loot(q, team);
      const season = (await q('select public.current_season() as s')).rows[0].s;

      const takers = new Set(got.map((l) => l.player_id));
      expect(takers.has(players['Realtester-Dalaran'])).toBe(false);
      expect(takers.has(players['Katorrí-Stormrage'])).toBe(true);
      for (const l of got) {
        expect(l).toMatchObject({ track: 'Hero', response: 'BiS', boss: 'Test Boss', season });
        expect(l.item_id).not.toBe(items[4]); // the tier piece has no boss
      }
      const perPlayer = Object.values(players).map((p) => got.filter((l) => l.player_id === p).length);
      expect(Math.max(...perPlayer)).toBeLessThanOrEqual(4);

      // Each list ranks, from 1, exactly the fake raiders and Kat who wish for
      // the item and haven't received it, and only items two or more want.
      const lists = await ranks(q, team);
      const wanters = Object.entries(players)
        .filter(([name]) => name !== 'Realtester-Dalaran')
        .map(([, id]) => id);
      for (const item of items.slice(0, 4)) {
        const want = wanters.filter((p) => !got.some((l) => l.player_id === p && l.item_id === item));
        const list = lists.filter((r) => r.item_id === item);
        if (want.length < 2) {
          expect(list).toEqual([]);
        } else {
          expect(list.map((r) => r.rank)).toEqual(want.map((_, i) => i + 1));
          expect(list.map((r) => r.player_id).sort()).toEqual([...want].sort());
          expect(list.every((r) => r.track === 'Hero')).toBe(true);
        }
      }
      expect(lists.some((r) => r.item_id === items[4])).toBe(false);
    });
  });

  it('adds nothing on a second run', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team } = await sandbox(q, guild);
      await q(MIGRATION);
      const once = [(await loot(q, team)).length, (await ranks(q, team)).length];
      await q(MIGRATION);
      expect([(await loot(q, team)).length, (await ranks(q, team)).length]).toEqual(once);
      expect(once[0]).toBeGreaterThan(0);
    });
  });

  it("adds nothing to another guild's team keyed sandbox, or anywhere else", async () => {
    await withTxn(async ({ q }) => {
      const other = (await q("insert into public.guilds (name, url_key) values ('Other', 'other-guild') returning id"))
        .rows[0].id;
      const { team } = await sandbox(q, other);
      const count = async () =>
        (await q('select (select count(*) from public.rclc_loot) + (select count(*) from public.priority_order) as n'))
          .rows[0].n;
      const before = await count();
      await q(MIGRATION);
      expect(await loot(q, team)).toEqual([]);
      expect(await count()).toBe(before);
    });
  });
});
