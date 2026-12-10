// #2118 (20261210174724_sandbox_fake_loot.sql): the Sandbox's fake raiders and
// Kat's Sandbox character receive some of their BiS picks and a few other boss
// drops, Heroic and Mythic, and get Heroic and Mythic priority lists; no one
// else does, and nothing happens anywhere else. Each test runs the migration
// file itself inside one rolled-back transaction.
import { readFileSync } from 'node:fs';
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn } from './helpers.js';

afterAll(() => pool.end());

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261210174724_sandbox_fake_loot.sql', import.meta.url),
  'utf8'
);

const ELIGIBLE = ['Onefake-Sandbox', 'Twofake-Sandbox', 'Threefake-Sandbox', 'Katorrí-Stormrage'];
const TESTER = 'Realtester-Dalaran';

// A Sandbox team in the given guild with: four boss drops and a tier piece
// (no boss) that everyone wishes for as BiS, the first one in two ring slots;
// a boss drop everyone marks "good" (so no one receives it), which Kat wears
// at Heroic and Onefake at Mythic; and three cloth boss drops of this
// season's raid that no one wishes for.
async function sandbox(q, guildId) {
  const team = (
    await q("insert into public.teams (name, guild_id, slug) values ('Sandbox', $1, 'sandbox') returning id", [guildId])
  ).rows[0].id;
  let wowId = 990000;
  const item = async (name, boss, extra = {}) => {
    wowId += 1;
    const id = (
      await q(
        "insert into public.items (name, slot, armor_type, wcl_zone_id, wow_item_id) values ($1, 'Back', $2, $3, $4) returning id",
        [name, extra.armor ?? null, extra.zone ?? null, wowId]
      )
    ).rows[0].id;
    if (boss) await q("insert into public.item_bosses (item_id, boss) values ($1, 'Test Boss')", [id]);
    return id;
  };
  const wished = [];
  for (const n of [1, 2, 3, 4]) wished.push(await item(`Fake loot test item ${n}`, true));
  const tier = await item('Fake loot test tier piece', false);
  const good = await item('Fake loot test good item', true);
  const goodWow = wowId;
  await q('insert into public.raid_zones (wcl_zone_id, name, season) values (99991, $1, public.current_season())', [
    'Fake loot test raid'
  ]);
  const extras = [];
  for (const n of [1, 2, 3])
    extras.push(await item(`Fake loot test cloth ${n}`, true, { armor: 'Cloth', zone: 99991 }));

  const players = {};
  for (const name of [...ELIGIBLE, TESTER]) {
    players[name] = (
      await q('insert into public.players (team_id, name_realm) values ($1, $2) returning id', [team, name])
    ).rows[0].id;
    const wish = async (it, slot = null, status = 'bis') =>
      q(
        'insert into public.item_preferences (team_id, player_id, item_id, status, slot, season) values ($1, $2, $3, $5, $4, public.current_season())',
        [team, players[name], it, slot, status]
      );
    await wish(wished[0], 'Finger 1');
    await wish(wished[0], 'Finger 2');
    for (const it of [...wished.slice(1), tier]) await wish(it);
    await wish(good, null, 'good');
  }
  for (const [name, track] of [
    ['Katorrí-Stormrage', 'Hero'],
    ['Onefake-Sandbox', 'Myth']
  ]) {
    await q(
      "insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, track) values ($1, $2, 'BACK', $3, $4)",
      [players[name], team, goodWow, track]
    );
  }
  return { team, wished, tier, good, extras, players };
}

const loot = async (q, team) =>
  (
    await q(
      'select player_id, item_id, track, response, boss, season, extract(isodow from awarded_at at time zone $2)::int as dow from public.rclc_loot where team_id = $1',
      [team, 'America/New_York']
    )
  ).rows;
const ranks = async (q, team) =>
  (
    await q(
      'select item_id, track, rank, player_id from public.priority_order where team_id = $1 order by item_id, track, rank',
      [team]
    )
  ).rows;

describe('the Sandbox fake loot', () => {
  it('gives each fake raider and Kat loot on Heroic Tuesdays and Mythic Thursdays, and the tester none', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, wished, tier, extras, players } = await sandbox(q, guild);
      await q(MIGRATION);
      const got = await loot(q, team);
      const season = (await q('select public.current_season() as s')).rows[0].s;

      expect(got.filter((l) => l.player_id === players[TESTER])).toEqual([]);
      for (const name of ELIGIBLE) {
        const mine = got.filter((l) => l.player_id === players[name]);
        const bis = mine.filter((l) => l.response === 'BiS');
        expect(bis.length).toBeGreaterThanOrEqual(1);
        expect(bis.length).toBeLessThanOrEqual(4);
        expect(mine.length - bis.length).toBeLessThanOrEqual(2);
      }
      for (const l of got) {
        expect(l.season).toBe(season);
        expect(l.boss).toBe('Test Boss');
        expect(l.item_id).not.toBe(tier);
        expect(l.track).toBe(l.dow === 4 ? 'Myth' : 'Hero');
        expect([2, 4]).toContain(l.dow);
        if (l.response === 'BiS') expect(wished).toContain(l.item_id);
        else {
          expect(['Upgrade', 'OS/M+']).toContain(l.response);
          expect(extras).toContain(l.item_id);
        }
      }
    });
  });

  it('lists, per track, exactly who still wants each item, counting a two-slot wish once', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, wished, tier, players } = await sandbox(q, guild);
      await q(MIGRATION);
      const got = await loot(q, team);
      const lists = await ranks(q, team);
      const wanters = ELIGIBLE.map((n) => players[n]);

      for (const item of wished) {
        for (const track of ['Hero', 'Myth']) {
          // Any copy takes a raider off the Heroic list; only a Mythic one off the Mythic list.
          const want = wanters.filter(
            (p) => !got.some((l) => l.player_id === p && l.item_id === item && (track === 'Hero' || l.track === 'Myth'))
          );
          const list = lists.filter((r) => r.item_id === item && r.track === track);
          if (want.length < 2) {
            expect(list).toEqual([]);
          } else {
            expect(list.map((r) => r.rank)).toEqual(want.map((_, i) => i + 1));
            expect(list.map((r) => r.player_id).sort()).toEqual([...want].sort());
          }
        }
      }
      expect(lists.some((r) => r.item_id === tier || r.player_id === players[TESTER])).toBe(false);
      expect(lists.length).toBeGreaterThan(0);
    });
  });

  it('lists any wish but a pass, and counts worn gear as owned', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, good, players } = await sandbox(q, guild);
      await q(MIGRATION);
      const on = async (track) =>
        (await ranks(q, team))
          .filter((r) => r.item_id === good && r.track === track)
          .map((r) => r.player_id)
          .sort();
      // Kat wears it at Heroic (off the Heroic list only); Onefake at Mythic (off both).
      const two = players['Twofake-Sandbox'];
      const three = players['Threefake-Sandbox'];
      expect(await on('Hero')).toEqual([two, three].sort());
      expect(await on('Myth')).toEqual([two, three, players['Katorrí-Stormrage']].sort());
    });
  });

  it('adds nothing on a second run', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team } = await sandbox(q, guild);
      await q(MIGRATION);
      const once = [(await loot(q, team)).length, (await ranks(q, team)).length];
      expect(once[0]).toBeGreaterThan(0);
      expect(once[1]).toBeGreaterThan(0);
      await q(MIGRATION);
      expect([(await loot(q, team)).length, (await ranks(q, team)).length]).toEqual(once);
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
