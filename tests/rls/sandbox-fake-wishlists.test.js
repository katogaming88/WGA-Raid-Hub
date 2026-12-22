// #2263 (20261221223032_sandbox_fake_wishlists_open_season.sql): the Sandbox's
// fake raiders get a full wishlist for each season the Sandbox has open for
// wishlists; no one else does, and nothing happens anywhere else. Each test
// runs the migration file itself inside one rolled-back transaction.
import { readFileSync } from 'node:fs';
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn } from './helpers.js';

afterAll(() => pool.end());

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261221223032_sandbox_fake_wishlists_open_season.sql', import.meta.url),
  'utf8'
);

const SEASON = 'TSTWL';
const STR = '["STRENGTH", "INTELLECT"]';

// A Sandbox team in the given guild, with season TSTWL open for wishlists, a
// raid of PTR items (the next season's all are), and three people: a fake
// Protection Warrior (plate, strength), a fake Mage (cloth, intellect) and a
// real tester (Warrior too) who must stay untouched.
async function sandbox(q, guildId) {
  const team = (
    await q("insert into public.teams (name, guild_id, slug) values ('Sandbox', $1, 'sandbox') returning id", [guildId])
  ).rows[0].id;
  await q("insert into public.seasons (code, display_name) values ($1, 'Wishlist test')", [SEASON]);
  await q('insert into public.team_seasons (team_id, season_code, wishlist_open) values ($1, $2, true)', [
    team,
    SEASON
  ]);
  await q("insert into public.raid_zones (wcl_zone_id, name, season) values (99992, 'Wishlist test raid', $1)", [
    SEASON
  ]);
  let wowId = 991000;
  const item = async (name, slot, extra = {}) => {
    wowId += 1;
    return (
      await q(
        `insert into public.items (name, slot, armor_type, wcl_zone_id, wow_item_id, is_ptr, main_stats, weapon_subtype)
         values ($1, $2, $3, 99992, $4, true, $5::jsonb, $6) returning id`,
        [name, slot, extra.armor ?? null, wowId, extra.stats ?? '[]', extra.subtype ?? null]
      )
    ).rows[0].id;
  };
  const items = {
    plateHead: await item('Test plate head', 'Head', { armor: 'Plate', stats: STR }),
    plateHead2: await item('Test plate head 2', 'Head', { armor: 'Plate', stats: STR }),
    clothHead: await item('Test cloth head', 'Head', { armor: 'Cloth', stats: '["INTELLECT"]' }),
    plateToken: await item('Test plate head token', 'Head', { armor: 'Plate' }),
    clothToken: await item('Test cloth head token', 'Head', { armor: 'Cloth' }),
    neck: await item('Test neck', 'Neck'),
    ring1: await item('Test ring 1', 'Finger'),
    ring2: await item('Test ring 2', 'Finger'),
    strTrinket: await item('Test strength trinket', 'Trinket', { stats: '["STRENGTH"]' }),
    intTrinket: await item('Test intellect trinket', 'Trinket', { stats: '["INTELLECT"]' }),
    sword: await item('Test one-hand sword', 'One-Hand', { stats: '["STRENGTH"]', subtype: 'Sword' }),
    staff: await item('Test staff', 'Two-Hand', { stats: '["INTELLECT"]', subtype: 'Staff' }),
    dagger: await item('Test dagger', 'One-Hand', { stats: '["INTELLECT"]', subtype: 'Dagger' }),
    shield: await item('Test shield', 'Off Hand', { stats: STR, subtype: 'Shield' }),
    heldOff: await item('Test held off-hand', 'Held In Off-hand', { stats: '["INTELLECT"]' })
  };
  for (const [token, cls, piece] of [
    [items.plateToken, 'Warrior', items.plateHead2],
    [items.clothToken, 'Mage', items.clothHead]
  ])
    await q(
      'insert into public.tier_token_map (token_item_id, class, resolved_item_id, season) values ($1, $2, $3, $4)',
      [token, cls, piece, SEASON]
    );
  // The seed has only Mage / Frost, so the specs this test needs are made here.
  for (const [cls, sp, role] of [
    ['Warrior', 'Protection', 'Tank'],
    ['Warrior', 'Fury', 'Melee'],
    ['Mage', 'Fire', 'Ranged']
  ])
    await q('insert into public.classes_specs (class, spec, role) values ($1, $2, $3) on conflict do nothing', [
      cls,
      sp,
      role
    ]);
  const spec = async (cls, name) =>
    (await q('select id from public.classes_specs where class = $1 and spec = $2', [cls, name])).rows[0].id;
  const players = {};
  for (const [name, cls, sp] of [
    ['Fakewarrior-Sandbox', 'Warrior', 'Protection'],
    ['Fakemage-Sandbox', 'Mage', 'Fire'],
    ['Realtester-Dalaran', 'Warrior', 'Fury']
  ])
    players[name] = (
      await q('insert into public.players (team_id, name_realm, class_spec_id) values ($1, $2, $3) returning id', [
        team,
        name,
        await spec(cls, sp)
      ])
    ).rows[0].id;
  return { team, items, players };
}

const marks = async (q, player) =>
  (
    await q(
      `select ip.item_id, ip.status, ip.slot, ip.season from public.item_preferences ip
        where ip.player_id = $1 order by ip.item_id, ip.slot nulls first`,
      [player]
    )
  ).rows;

describe('the Sandbox fake wishlists', () => {
  it('gives each fake raider BiS picks they can use, in every slot, for the open season', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { items, players } = await sandbox(q, guild);
      await q(MIGRATION);

      const warrior = await marks(q, players['Fakewarrior-Sandbox']);
      const bis = (rows) => rows.filter((r) => r.status === 'bis');
      expect(warrior.every((r) => r.season === SEASON)).toBe(true);
      // Their own armor and a token for their class, never another's.
      const ids = warrior.map((r) => r.item_id);
      expect(ids).not.toContain(items.clothHead);
      expect(ids).not.toContain(items.clothToken);
      expect(ids).toContain(items.plateHead);
      // One BiS in the head slot, and two rings and two trinkets in their own slots.
      expect(
        bis(warrior).filter((r) => [items.plateHead, items.plateHead2, items.plateToken].includes(r.item_id)).length
      ).toBe(1);
      expect(
        bis(warrior)
          .filter((r) => [items.ring1, items.ring2].includes(r.item_id))
          .map((r) => r.slot)
          .sort()
      ).toEqual(['Finger 1', 'Finger 2']);
      // Strength users take the strength trinket and never the intellect one, or a staff.
      expect(ids).toContain(items.strTrinket);
      expect(ids).not.toContain(items.intTrinket);
      expect(ids).not.toContain(items.staff);
      expect(bis(warrior).find((r) => r.slot === 'Weapon').item_id).toBe(items.sword);
      // A one-handed weapon goes with an off-hand a tank can use: the shield.
      expect(bis(warrior).find((r) => r.slot === 'Off Hand').item_id).toBe(items.shield);
      expect(neckOf(warrior, items)).toBe('bis');
      // The second choice in a slot is a sidegrade.
      expect(warrior.filter((r) => r.status === 'ok').length).toBeGreaterThan(0);

      const mage = await marks(q, players['Fakemage-Sandbox']);
      const mageIds = mage.map((r) => r.item_id);
      expect(mageIds).toContain(items.clothHead);
      expect(mageIds).not.toContain(items.plateHead);
      expect(mageIds).not.toContain(items.shield);
      expect(mageIds).not.toContain(items.sword);
      expect([items.staff, items.dagger]).toContain(
        mage.find((r) => r.slot === 'Weapon' && r.status === 'bis').item_id
      );
    });
  });

  it('leaves the real tester, other seasons and priority lists alone', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, players } = await sandbox(q, guild);
      const lists = async () =>
        (await q('select count(*)::int as n from public.priority_order where team_id = $1', [team])).rows[0].n;
      const before = await lists();
      await q(MIGRATION);
      expect(await marks(q, players['Realtester-Dalaran'])).toEqual([]);
      expect(await lists()).toBe(before);
    });
  });

  it('adds nothing on a second run, and leaves a raider who already has picks alone', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, items, players } = await sandbox(q, guild);
      await q(
        "insert into public.item_preferences (team_id, player_id, item_id, status, season) values ($1, $2, $3, 'bis', $4)",
        [team, players['Fakemage-Sandbox'], items.neck, SEASON]
      );
      await q(MIGRATION);
      expect(await marks(q, players['Fakemage-Sandbox'])).toHaveLength(1);
      const once = (await marks(q, players['Fakewarrior-Sandbox'])).length;
      expect(once).toBeGreaterThan(5);
      await q(MIGRATION);
      expect(await marks(q, players['Fakewarrior-Sandbox'])).toHaveLength(once);
    });
  });

  it("adds nothing to another guild's team keyed sandbox, or when no season is open", async () => {
    await withTxn(async ({ q }) => {
      const other = (await q("insert into public.guilds (name, url_key) values ('Other', 'other-guild') returning id"))
        .rows[0].id;
      const { players } = await sandbox(q, other);
      await q(MIGRATION);
      expect(await marks(q, players['Fakewarrior-Sandbox'])).toEqual([]);
    });
    await withTxn(async ({ q }) => {
      const guild = (await q("select id from public.guilds where url_key = 'wga'")).rows[0].id;
      const { team, players } = await sandbox(q, guild);
      await q('update public.team_seasons set wishlist_open = false where team_id = $1', [team]);
      await q(MIGRATION);
      expect(await marks(q, players['Fakewarrior-Sandbox'])).toEqual([]);
    });
  });
});

function neckOf(rows, items) {
  return rows.find((r) => r.item_id === items.neck)?.status;
}
