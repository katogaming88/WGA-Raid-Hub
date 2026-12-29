// build_rclc_export() (#335, Phase 5) -- the RCLootCouncil priority export
// payload, computed live from item_preferences/priority_order/items/players
// instead of the retired Apps Script spreadsheet cache. Covers: slot-key
// derivation (item_preferences.slot override vs. legacy items.slot
// fallback), placeholder-item exclusion, track-split priority ordering,
// season scoping, and authorization.
//
// p_track became required (#859): a combined Hero+Myth export measured at
// ~91k base64 chars live, large enough to stall the WoW client on paste
// into the addon's import box. Every call below now passes an explicit
// track, and assertions that used to check both H and M off one combined
// payload now make two calls (one per track) instead.
import { describe, it, expect } from 'vitest';
import {
  pool,
  withTxn,
  seedPlayer,
  seedSeason,
  seedTeam,
  OFFICER_T1,
  TEAM_LEADER_T1,
  RAIDER_T1,
  OFFICER_T2
} from './helpers.js';

// The seasons this file stamps (#932): every season column is a foreign key
// to seasons, and an officer cannot insert one, so they are seeded as
// postgres before the role drops. Wraps the shared harness.
async function withSeasons(role, uid, fn) {
  return withTxn(async ({ q, asRole }) => {
    await seedSeason(q, 'export-test');
    await seedSeason(q, 'some-other-season');
    return fn(asRole(role, uid));
  });
}

// items has no authenticated-write policy (it's a read-only shared catalog,
// populated only via migrations/import scripts), and
// item_preferences' own "Raiders manage own item_preferences" RLS policy
// only lets a player insert rows for themselves, not an officer inserting on
// their behalf -- seed as the unrestricted pool connection, same as items,
// before withSeasons() drops to `authenticated`.
async function withItemsAndBisSeeded(role, uid, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    // The seasons this file stamps (#932), as postgres before the role drops.
    await seedSeason((text, params) => client.query(text, params), 'export-test');
    await seedSeason((text, params) => client.query(text, params), 'some-other-season');
    await client.query(
      `insert into public.items (id, wow_item_id, name, slot, armor_type, is_placeholder) values
         (900, 90001, 'Test Trinket', 'Trinket', null, false),
         (901, 90002, 'Test Placeholder', 'Placeholder', null, true),
         (905, 90005, 'Test Other Tier Helm', 'Head', null, false)`
    );
    // A season's M+ and crafted items (#1166): wishlist-able, never exported.
    await client.query(
      `insert into public.items (id, wow_item_id, name, slot, is_placeholder, source, expansion) values
         (902, 90003, 'Test Dungeon Cloak', 'Back', false, 'dungeon', null),
         (903, 90004, 'Test Crafted Belt', 'Waist', false, 'crafted', 'Testexp')`
    );
    // player 1: explicit slot override (Trinket 2) + a legacy row with no
    // slot override, falling back to items.slot ('Trinket' -> ambiguous ->
    // defaults to trinket1) + a placeholder-item row that must be excluded.
    // Only status='bis' rows feed the export -- 'good'/'ok'/etc are wishlist
    // entries, not BiS.
    await client.query(
      `insert into public.item_preferences (id, team_id, player_id, item_id, status, slot, season) values
         (900, 1, 1, 900, 'bis', 'Trinket 2', 'export-test'),
         (901, 1, 2, 900, 'bis', null, 'export-test'),
         (902, 1, 1, 901, 'bis', 'Trinket 1', 'export-test'),
         (903, 1, 1, 902, 'bis', 'Back', 'export-test'),
         (904, 1, 1, 903, 'bis', 'Waist', 'export-test')`
    );
    // A pick the same raider holds in another tier (#936). The export is asked
    // for 'export-test', so this one is not part of the list it hands the addon.
    await client.query(
      `insert into public.item_preferences (id, team_id, player_id, item_id, status, slot, season) values
         (905, 1, 1, 905, 'bis', 'Head', 'some-other-season')`
    );
    if (uid) {
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role })]);
    }
    await client.query(`set local role ${role}`);
    return await fn((text, params) => client.query(text, params));
  } finally {
    await client.query('rollback');
    client.release();
  }
}

async function seedPriority(q) {
  await q(
    `insert into public.priority_order (team_id, season, item_id, track, rank, player_id) values
       (1, 'export-test', 2, 'Hero', 1, 2),
       (1, 'export-test', 2, 'Hero', 2, 1),
       (1, 'export-test', 2, 'Myth', 1, 1)`
  );
}

// Same reasoning as withItemsAndBisSeeded above: item_preferences' RLS
// policy only lets a player manage their own rows, not an officer seeding
// rows for other players' wishlists, so this seeds both priority_order and
// item_preferences on the unrestricted pool connection before withRole()
// drops to `authenticated` for the actual export call.
async function withPriorityAndWishlistSeeded(role, uid, wishlistRows, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    // The seasons this file stamps (#932), as postgres before the role drops.
    await seedSeason((text, params) => client.query(text, params), 'export-test');
    await seedSeason((text, params) => client.query(text, params), 'some-other-season');
    await client.query(
      `insert into public.priority_order (team_id, season, item_id, track, rank, player_id) values
         (1, 'export-test', 2, 'Hero', 1, 2),
         (1, 'export-test', 2, 'Hero', 2, 1),
         (1, 'export-test', 2, 'Myth', 1, 1)`
    );
    if (wishlistRows) {
      await client.query(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values ${wishlistRows}`
      );
    }
    if (uid) {
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role })]);
    }
    await client.query(`set local role ${role}`);
    return await fn((text, params) => client.query(text, params));
  } finally {
    await client.query('rollback');
    client.release();
  }
}

describe('build_rclc_export excludes already-awarded recipients (#480)', () => {
  it('a Mythic recipient drops from both the Hero and Myth ranked lists for that item', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      // player 1 (Seedraider-Illidan) already has Mythic loot for item 2.
      await q(
        `insert into public.rclc_loot (team_id, player_id, item_id, track, season) values
           (1, 1, 2, 'Myth', 'export-test')`
      );
      const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      expect(hero.rows[0].payload.priority['100002'].H).toEqual(['Seedplayertwo-Illidan']);
      expect(myth.rows[0].payload.priority['100002']).toBeUndefined();
    });
  });

  it('a Hero recipient drops from the Hero list only, still eligible for Myth', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      // player 2 (Seedplayertwo-Illidan) already has Heroic loot for item 2.
      await q(
        `insert into public.rclc_loot (team_id, player_id, item_id, track, season) values
           (1, 2, 2, 'Hero', 'export-test')`
      );
      const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      expect(hero.rows[0].payload.priority['100002'].H).toEqual(['Seedraider-Illidan']);
      expect(myth.rows[0].payload.priority['100002'].M).toEqual(['Seedraider-Illidan']);
    });
  });

  it('rclc_loot for a different season does not exclude anyone', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      await q(
        `insert into public.rclc_loot (team_id, player_id, item_id, track, season) values
           (1, 1, 2, 'Myth', 'some-other-season')`
      );
      const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      expect(hero.rows[0].payload.priority['100002'].H).toEqual(['Seedplayertwo-Illidan', 'Seedraider-Illidan']);
      expect(myth.rows[0].payload.priority['100002'].M).toEqual(['Seedraider-Illidan']);
    });
  });
});

describe('build_rclc_export', () => {
  it('rejects a track that is not Hero or Myth', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await expect(q('select public.build_rclc_export(1, $1, $2)', ['export-test', 'Champion'])).rejects.toThrow(
        'Invalid track'
      );
    });
  });

  it('an officer gets players built from item_preferences with slot-key precedence and placeholders excluded', async () => {
    await withItemsAndBisSeeded('authenticated', OFFICER_T1, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const payload = res.rows[0].payload;

      expect(payload.players['Seedraider-Illidan'].trinket2.bis).toEqual([90001]);
      // Legacy row for player 2 has no item_preferences.slot, so it falls
      // back to items.slot 'Trinket' -> defaults to trinket1.
      expect(payload.players['Seedplayertwo-Illidan'].trinket1.bis).toEqual([90001]);
      // Placeholder item (id 901) must never appear in the export.
      const flatIds = JSON.stringify(payload.players);
      expect(flatIds).not.toContain('90002');
      // Nor may a dungeon or crafted item (ids 902, 903).
      expect(flatIds).not.toContain('90003');
      expect(flatIds).not.toContain('90004');
    });
  });

  // The BiS list is one tier's picks (#936). A raider holds a separate pick for
  // the same slot in each tier since the key carried the season (v3.154.6), and
  // both were reaching the addon as one slot's list.
  it('leaves a BiS pick from another tier out of the list it hands the addon', async () => {
    await withItemsAndBisSeeded('authenticated', OFFICER_T1, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const players = res.rows[0].payload.players;

      expect(players['Seedraider-Illidan'].helm).toBeUndefined();
      expect(JSON.stringify(players)).not.toContain('90005');
    });
  });

  it('scopes priority to the requested track only, keyed by wow_item_id and ordered by rank', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      // item 2 is Seed Test Robe, wow_item_id 100002 per seed.sql. No
      // item_preferences rows seeded here, so the status map comes back
      // empty rather than absent (#wishlist status export). Only that
      // track's H/H_status or M/M_status keys are present -- the other
      // track's data isn't in this payload at all.
      expect(hero.rows[0].payload.priority['100002']).toEqual({
        H: ['Seedplayertwo-Illidan', 'Seedraider-Illidan'],
        H_status: {}
      });
      expect(myth.rows[0].payload.priority['100002']).toEqual({
        M: ['Seedraider-Illidan'],
        M_status: {}
      });
    });
  });

  it("attaches each ranked player's wishlist status (bis/ok) for that item, keyed by name", async () => {
    await withPriorityAndWishlistSeeded(
      'authenticated',
      OFFICER_T1,
      `(1, 1, 2, 'bis', 'export-test'), (1, 2, 2, 'ok', 'export-test')`,
      async (q) => {
        const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
        const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

        expect(hero.rows[0].payload.priority['100002'].H_status).toEqual({
          'Seedraider-Illidan': 'bis',
          'Seedplayertwo-Illidan': 'ok'
        });
        expect(myth.rows[0].payload.priority['100002'].M_status).toEqual({ 'Seedraider-Illidan': 'bis' });
      }
    );
  });

  // The status beside a rank comes from the tier being exported (#936), the same
  // scope generate_priority_order() ranks in. A pick in another tier used to be
  // eligible to supply it, so the addon could show a BiS label on a rank
  // generated from a raider's pass.
  it('does not take a status from a pick the raider holds in another tier', async () => {
    await withPriorityAndWishlistSeeded(
      'authenticated',
      OFFICER_T1,
      `(1, 1, 2, 'bis', 'some-other-season'), (1, 2, 2, 'ok', 'export-test')`,
      async (q) => {
        const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);

        expect(res.rows[0].payload.priority['100002'].H_status).toEqual({ 'Seedplayertwo-Illidan': 'ok' });
      }
    );
  });

  it('leaves a ranked player out of the status map when they have no matching wishlist row', async () => {
    // Only player 1 has a wishlist entry for item 2 -- player 2 is ranked
    // (via priority_order) but has no item_preferences row at all here,
    // simulating a fallback-ranked player (e.g. tier-token matching) with
    // no backing wishlist tier to report.
    await withPriorityAndWishlistSeeded('authenticated', OFFICER_T1, `(1, 1, 2, 'ok', 'export-test')`, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const priority = res.rows[0].payload.priority['100002'];

      expect(priority.H_status).toEqual({ 'Seedraider-Illidan': 'ok' });
      expect(Object.keys(priority.H_status)).not.toContain('Seedplayertwo-Illidan');
    });
  });

  it("dedupes a player's multiple item_preferences rows for the same item (e.g. dual-wield Weapon + Off Hand), keeping only the best status", async () => {
    // player 1 has two rows for item 2 -- a 'bis' Weapon pick and an 'ok'
    // Off Hand pick, the same shape a dual-wield-capable class's real
    // wishlist can produce for one weapon (item_preferences_no_dupe_item_key
    // is unique on player_id/item_id/slot, not player_id/item_id, precisely
    // so both rows can coexist). Without dedup this joined twice, duplicating
    // the name in the H array and racing on which status won.
    const client = await pool.connect();
    try {
      await client.query('begin');
      // The season this case stamps (#932), as postgres before the role drops.
      await seedSeason((text, params) => client.query(text, params), 'export-test');
      await client.query(
        `insert into public.priority_order (team_id, season, item_id, track, rank, player_id) values
           (1, 'export-test', 2, 'Hero', 1, 2),
           (1, 'export-test', 2, 'Hero', 2, 1),
           (1, 'export-test', 2, 'Myth', 1, 1)`
      );
      await client.query(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season, slot) values
           (1, 1, 2, 'bis', 'export-test', 'Weapon'),
           (1, 1, 2, 'ok', 'export-test', 'Off Hand')`
      );
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
      ]);
      await client.query('set local role authenticated');
      const res = await client.query('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const priority = res.rows[0].payload.priority['100002'];

      expect(priority.H).toEqual(['Seedplayertwo-Illidan', 'Seedraider-Illidan']);
      expect(priority.H_status).toEqual({ 'Seedraider-Illidan': 'bis' });
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('ignores pass rows -- only bis/ok are wishlist status', async () => {
    await withPriorityAndWishlistSeeded('authenticated', OFFICER_T1, `(1, 1, 2, 'pass', 'export-test')`, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const priority = res.rows[0].payload.priority['100002'];

      expect(priority.H_status).toEqual({});
    });
  });

  it('says which team the export is for, on each track (addon #99)', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      const { rows } = await q('select name from public.teams where id = 1');
      for (const track of ['Hero', 'Myth']) {
        const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', track]);
        expect(res.rows[0].payload.team).toEqual({ id: 1, name: rows[0].name });
      }
    });
  });

  it('names the team asked for, not always the first (addon #99)', async () => {
    await withSeasons('authenticated', OFFICER_T2, async (q) => {
      const { rows } = await q('select name from public.teams where id = 2');
      const res = await q('select public.build_rclc_export(2, $1, $2) as payload', ['export-test', 'Hero']);
      expect(res.rows[0].payload.team).toEqual({ id: 2, name: rows[0].name });
    });
  });

  it('refuses a signed-out caller', async () => {
    await withSeasons('anon', null, async (q) => {
      await expect(q('select public.build_rclc_export(1, $1, $2)', ['export-test', 'Hero'])).rejects.toThrow(
        'permission denied'
      );
    });
  });

  it("attaches the site's default wishlist tier labels when the team has no overrides", async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      expect(res.rows[0].payload.statusLabels).toEqual({ bis: 'BiS', ok: 'Sidegrade' });
    });
  });

  it("merges a team's configured wishlist tier label overrides over the defaults", async () => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query(
        `update public.team_settings set config = config || '{"wishlistStatusLabels":{"good":"2nd Choice","ok":"Sidegrade Pick"}}'::jsonb where team_id = 1`
      );
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
      ]);
      await client.query('set local role authenticated');
      const res = await client.query('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      // 'bis' was never overridden -- falls back to the site default. A saved
      // 'good' label is dropped: 2nd Choice is no longer a mark (#1553).
      expect(res.rows[0].payload.statusLabels).toEqual({
        bis: 'BiS',
        ok: 'Sidegrade Pick'
      });
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('scopes priority to the given season, not other seasons for the same team', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['some-other-season', 'Hero']);
      expect(res.rows[0].payload.priority).toEqual({});
    });
  });

  it("an officer with no role on team 2 cannot request team 2's export", async () => {
    await withItemsAndBisSeeded('authenticated', OFFICER_T1, async (q) => {
      await seedPriority(q);
      await expect(q('select public.build_rclc_export(2, $1, $2)', ['export-test', 'Hero'])).rejects.toThrow(
        'Not authorized'
      );
    });
  });

  it('a team leader is also authorized', async () => {
    await withSeasons('authenticated', TEAM_LEADER_T1, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      // This test only asserts authorization succeeds and season-scoped
      // priority stays empty.
      expect(res.rows[0].payload.priority).toEqual({});
    });
  });

  it('a raider is not authorized', async () => {
    await withSeasons('authenticated', RAIDER_T1, async (q) => {
      await expect(q('select public.build_rclc_export(1, $1, $2)', ['export-test', 'Hero'])).rejects.toThrow(
        'Not authorized'
      );
    });
  });

  it('an officer on another team is not authorized for team 1', async () => {
    await withSeasons('authenticated', OFFICER_T2, async (q) => {
      await expect(q('select public.build_rclc_export(1, $1, $2)', ['export-test', 'Hero'])).rejects.toThrow(
        'Not authorized'
      );
    });
  });
});

// #2333: the addon reads `players` as who the data is for, so a raider missing
// from it was skipped by the leader's sync.
describe('build_rclc_export names the whole team (#2333)', () => {
  it('gives a raider with no picks an empty entry, and leaves out archived and other teams, on both exports', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const other = await seedTeam(q);
      await seedSeason(q, 'export-test');
      const name = (who) => `${who}${team.teamId}-Illidan`;
      const picker = await seedPlayer(q, { teamId: team.teamId, nameRealm: name('Picker') });
      await seedPlayer(q, { teamId: team.teamId, nameRealm: name('Nopicks') });
      const gone = await seedPlayer(q, {
        teamId: team.teamId,
        nameRealm: name('Gone'),
        archivedAt: new Date('2026-09-05T16:28:00Z')
      });
      await seedPlayer(q, { teamId: other.teamId, nameRealm: name('Elsewhere') });
      // The same character on both teams, with a pick only on the other one.
      const twin = await seedPlayer(q, { teamId: other.teamId, nameRealm: name('Nopicks') });
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, slot, season) values
           ($1, $2, 2, 'bis', 'Chest', 'export-test'),
           ($1, $3, 2, 'bis', 'Chest', 'export-test'),
           ($4, $5, 2, 'bis', 'Chest', 'export-test')`,
        [team.teamId, picker, gone, other.teamId, twin]
      );

      // Every active character on the team, whoever seedTeam put there too.
      const { rows } = await q('select name_realm from public.players where team_id = $1 and archived_at is null', [
        team.teamId
      ]);
      const expected = Object.fromEntries(rows.map((r) => [r.name_realm, {}]));
      expected[name('Picker')] = { chest: { bis: [100002] } };
      expect(expected[name('Nopicks')]).toEqual({});

      for (const track of ['Hero', 'Myth']) {
        const res = await asUser(team.officer.uid, 'select public.build_rclc_export($1, $2, $3) as payload', [
          team.teamId,
          'export-test',
          track
        ]);
        expect(res.rows[0].payload.players).toEqual(expected);
      }
      const sync = await asUser(team.officer.uid, 'select public.build_rclc_sync_export($1, $2) as payload', [
        team.teamId,
        'export-test'
      ]);
      expect(sync.rows[0].payload.tracks.Hero.players).toEqual(expected);
      expect(sync.rows[0].payload.tracks.Myth.players).toEqual(expected);
    });
  });
});

// #1553: Sidegrade raiders are never ranked, so the export lists the ones not
// ranked on an item under <track>_sidegrade, leaving H/H_status as they were.
describe('build_rclc_export carries unranked Sidegrade raiders (#1553)', () => {
  it('lists a Sidegrade raider not ranked on the track, and only there', async () => {
    // Player 2 is ranked on item 2's Heroic list, not its Mythic one.
    await withPriorityAndWishlistSeeded('authenticated', OFFICER_T1, `(1, 2, 2, 'ok', 'export-test')`, async (q) => {
      const hero = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      expect(hero.rows[0].payload.priority['100002'].H_sidegrade).toBeUndefined();
      expect(myth.rows[0].payload.priority['100002']).toEqual({
        M: ['Seedraider-Illidan'],
        M_status: {},
        M_sidegrade: ['Seedplayertwo-Illidan']
      });
    });
  });

  it('lists an item nobody is ranked on when someone marked it Sidegrade', async () => {
    await withPriorityAndWishlistSeeded('authenticated', OFFICER_T1, `(1, 2, 1, 'ok', 'export-test')`, async (q) => {
      const res = await q('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      // An empty ranked list rides along, so a pasted import clears an old one.
      expect(res.rows[0].payload.priority['100001']).toEqual({
        H: [],
        H_status: {},
        H_sidegrade: ['Seedplayertwo-Illidan']
      });
    });
  });

  it('leaves out dungeon and crafted items marked Sidegrade, and keeps raid ones (#2314)', async () => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await seedSeason((text, params) => client.query(text, params), 'export-test');
      await client.query(
        `insert into public.items (id, wow_item_id, name, slot, is_placeholder, source, expansion) values
           (902, 90003, 'Test Dungeon Cloak', 'Back', false, 'dungeon', null),
           (903, 90004, 'Test Crafted Belt', 'Waist', false, 'crafted', 'Testexp')`
      );
      await client.query(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values
           (1, 2, 1, 'ok', 'export-test'), (1, 2, 902, 'ok', 'export-test'), (1, 2, 903, 'ok', 'export-test')`
      );
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
      ]);
      await client.query('set local role authenticated');
      const res = await client.query('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);

      expect(res.rows[0].payload.priority).toEqual({
        100001: { H: [], H_status: {}, H_sidegrade: ['Seedplayertwo-Illidan'] }
      });
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('leaves out a Sidegrade raider who already received the item', async () => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await seedSeason((text, params) => client.query(text, params), 'export-test');
      await client.query(
        "insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 1, 'ok', 'export-test')"
      );
      await client.query(
        "insert into public.rclc_loot (team_id, player_id, item_id, track, season) values (1, 2, 1, 'Hero', 'export-test')"
      );
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
      ]);
      await client.query('set local role authenticated');
      const hero = await client.query('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Hero']);
      const myth = await client.query('select public.build_rclc_export(1, $1, $2) as payload', ['export-test', 'Myth']);

      // A Heroic copy takes them off the Heroic list only.
      expect(hero.rows[0].payload.priority['100001']).toBeUndefined();
      expect(myth.rows[0].payload.priority['100001']).toEqual({
        M: [],
        M_status: {},
        M_sidegrade: ['Seedplayertwo-Illidan']
      });
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('leaves out a Sidegrade raider with an approved receipt: Heroic off Heroic, Mythic off both', async () => {
    for (const [track, heroGone, mythGone] of [
      ['Hero', true, false],
      ['Myth', true, true]
    ]) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        await seedSeason((text, params) => client.query(text, params), 'export-test');
        await client.query(
          "insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 1, 'ok', 'export-test')"
        );
        await client.query(
          "insert into public.self_received_requests (team_id, player_id, self_item_id, track, status) values (1, 2, 1, $1, 'approved')",
          [track]
        );
        await client.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
        ]);
        await client.query('set local role authenticated');
        const hero = await client.query('select public.build_rclc_export(1, $1, $2) as payload', [
          'export-test',
          'Hero'
        ]);
        const myth = await client.query('select public.build_rclc_export(1, $1, $2) as payload', [
          'export-test',
          'Myth'
        ]);
        expect(hero.rows[0].payload.priority['100001'] === undefined).toBe(heroGone);
        expect(myth.rows[0].payload.priority['100001'] === undefined).toBe(mythGone);
      } finally {
        await client.query('rollback');
        client.release();
      }
    }
  });

  it('leaves out a Sidegrade raider wearing the item: Heroic off Heroic, Mythic off both', async () => {
    for (const [track, heroGone, mythGone] of [
      ['Hero', true, false],
      ['Myth', true, true]
    ]) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        await seedSeason((text, params) => client.query(text, params), 'export-test');
        await client.query(
          "insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 1, 'ok', 'export-test')"
        );
        await client.query(
          `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, item_level, track)
           values (2, 1, 'MAIN_HAND', 100001, 300, $1)`,
          [track]
        );
        await client.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' })
        ]);
        await client.query('set local role authenticated');
        const hero = await client.query('select public.build_rclc_export(1, $1, $2) as payload', [
          'export-test',
          'Hero'
        ]);
        const myth = await client.query('select public.build_rclc_export(1, $1, $2) as payload', [
          'export-test',
          'Myth'
        ]);
        expect(hero.rows[0].payload.priority['100001'] === undefined).toBe(heroGone);
        expect(myth.rows[0].payload.priority['100001'] === undefined).toBe(mythGone);
      } finally {
        await client.query('rollback');
        client.release();
      }
    }
  });

  // The Wishlist system (#1564): marks and notes, never a rank.
  it("gives a Wishlist team each raider's mark and note, who already has it, and no ranks", async () => {
    const client = await pool.connect();
    const q = (text, params) => client.query(text, params);
    try {
      await q('begin');
      await seedSeason(q, 'export-test');
      await seedSeason(q, 'some-other-season');
      await seedPriority(q);
      await q(
        `insert into public.items (id, wow_item_id, name, slot, is_placeholder, source) values
           (902, 90003, 'Test Dungeon Cloak', 'Back', false, 'dungeon')`
      );
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season, slot, note) values
           (1, 1, 2, 'bis', 'export-test', 'Trinket 1', '  Best for my build '),
           (1, 1, 2, 'ok', 'export-test', 'Trinket 2', 'Second copy'),
           (1, 2, 2, 'ok', 'export-test', null, null),
           (1, 1, 902, 'bis', 'export-test', 'Back', null),
           (1, 2, 3, 'pass', 'export-test', null, 'No thanks'),
           (1, 2, 3, 'bis', 'some-other-season', null, null)`
      );
      const officer = JSON.stringify({ sub: OFFICER_T1, role: 'authenticated' });
      const ask = async (track) => {
        await q("select set_config('request.jwt.claims', $1, true)", [officer]);
        await q('set local role authenticated');
        const { rows } = await q('select public.build_rclc_export(1, $1, $2) as p', ['export-test', track]);
        await q('reset role');
        return rows[0].p;
      };

      const ranked = await ask('Hero');
      expect(ranked).not.toHaveProperty('system');
      expect(ranked).not.toHaveProperty('notes');
      expect(ranked.priority['100002'].H).toEqual(['Seedplayertwo-Illidan', 'Seedraider-Illidan']);

      await q(
        `insert into public.team_settings (team_id, config) values (1, '{"lootSystem":"wishlist"}')
         on conflict (team_id) do update set config = team_settings.config || excluded.config`
      );
      await q(
        `insert into public.self_received_requests (team_id, player_id, self_item_id, track, source, status)
         values (1, 2, 2, 'Hero', 'Great Vault', 'approved')`
      );
      const hero = await ask('Hero');
      expect(hero.system).toBe('wishlist');
      // One raid item is marked this season: the dungeon pick, the Pass and the other season's pick are not here.
      expect(hero.priority).toEqual({
        100002: {
          H: [],
          H_status: { 'Seedraider-Illidan': 'bis', 'Seedplayertwo-Illidan': 'ok' },
          H_received: ['Seedplayertwo-Illidan']
        }
      });
      // Beside the lists, which the addon shares with the whole raid.
      expect(hero.notes).toEqual({ 100002: { 'Seedraider-Illidan': 'Best for my build' } });
      const myth = await ask('Myth');
      expect(myth.priority['100002']).toMatchObject({ M: [], M_received: [] });

      // Switching back: the saved order is as it was.
      await q(`update public.team_settings set config = config - 'lootSystem' where team_id = 1`);
      const back = await ask('Myth');
      expect(back).not.toHaveProperty('system');
      expect(back.priority['100002'].M).toEqual(['Seedraider-Illidan']);
    } finally {
      await q('rollback');
      client.release();
    }
  });

  it('refuses a missing track', async () => {
    await withSeasons('authenticated', OFFICER_T1, async (q) => {
      await expect(q('select public.build_rclc_export(1, $1, null)', ['export-test'])).rejects.toThrow('Invalid track');
    });
  });
});

// The Sync app's export (#1441): both tracks in one call, each exactly what
// build_rclc_export() returns for it, with a format version and a time.
describe('build_rclc_sync_export', () => {
  it("returns each track's build_rclc_export() payload, a format version and the time written", async () => {
    await withPriorityAndWishlistSeeded(
      'authenticated',
      OFFICER_T1,
      `(1, 1, 2, 'bis', 'export-test'), (1, 2, 2, 'ok', 'export-test')`,
      async (q) => {
        const res = await q(
          `select public.build_rclc_sync_export(1, $1) as sync,
                  public.build_rclc_export(1, $1, 'Hero') as hero,
                  public.build_rclc_export(1, $1, 'Myth') as myth,
                  now() as at`,
          ['export-test']
        );
        const { sync, hero, myth, at } = res.rows[0];
        // Plus each track's sim gains (#1991); team 1 is on the Priority system with no sims.
        const noSims = { sims: { gains: {}, outOfDate: [], otherSpecs: {}, otherSpecsOutOfDate: {} } };
        expect(sync.tracks).toEqual({ Hero: { ...hero, ...noSims }, Myth: { ...myth, ...noSims } });
        expect(hero.priority['100002'].H).toEqual(['Seedplayertwo-Illidan', 'Seedraider-Illidan']);
        expect(myth.priority['100002'].M).toEqual(['Seedraider-Illidan']);
        expect(sync).toMatchObject({ formatVersion: 1, teamId: 1, season: 'export-test' });
        expect(Date.parse(sync.writtenAt)).toBe(at.getTime());
      }
    );
  });

  it('refuses a raider and an officer on another team, as build_rclc_export() does', async () => {
    for (const uid of [RAIDER_T1, OFFICER_T2]) {
      await withSeasons('authenticated', uid, async (q) => {
        await expect(q('select public.build_rclc_sync_export(1, $1)', ['export-test'])).rejects.toThrow(
          'Not authorized'
        );
      });
    }
  });

  it('is not callable by anon', async () => {
    await withSeasons('anon', null, async (q) => {
      await expect(q('select public.build_rclc_sync_export(1, $1)', ['export-test'])).rejects.toThrow(
        'permission denied'
      );
    });
  });
});
