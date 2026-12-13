// generate_priority_order() wishlist integration (#515, final piece):
// item_preferences is the candidate pool and feeds weighted_total, per
// 20260720165552_priority_wishlist_ranking.sql.
// Uses the shared withTxn from helpers.js, wrapped to stamp the season, since
// these tests need both a direct (RLS-bypassing) seed insert and an
// officer-role RPC call inside one rolled-back transaction.
//
// The wishlist tier used to be baked into status_label as pre-formatted
// text ("Wishlist: Good") -- 20260811122020_priority_order_raw_wishlist_status.sql
// split it into its own raw `wishlist_status` column instead, so the client
// can build the display label from the team's own custom status label
// overrides. Assertions below check wishlist_status directly.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn as withSharedTxn, OFFICER_T1, seedSeason } from './helpers.js';

// The seasons this file stamps (#932): every season column is a foreign
// key to seasons, so the fixture rows come first in every transaction.
// Wraps the shared harness.
async function withTxn(fn) {
  return withSharedTxn(async (t) => {
    await seedSeason(t.q, SEASON);
    await seedSeason(t.q, OTHER_SEASON);
    return fn(t);
  });
}

// Season kept distinct from seed.sql's 'seed-season' so the seed rclc_loot
// row (player 1 already has item 1 at Myth, in 'seed-season') doesn't bleed
// into these scenarios via the has_myth exclusion. Track is 'Hero' unless a
// test needs 'Myth' specifically, since the Hero item-ownership branch only
// applies a multiplier when the player already has Champion loot -- none of
// these fixtures do, so it stays a no-op and expected weighted_total math
// stays simple (raw_score only).
const SEASON = 'wishlist-rank-test';

// A second tier, for the cases that prove the wishlist CTE reads only the one
// it is generating for (#936). Never generated for.
const OTHER_SEASON = 'wishlist-rank-test-other';

function generate(asUser, itemId, track = 'Hero') {
  return asUser(OFFICER_T1, 'select * from public.generate_priority_order($1, $2, $3, $4)', [1, SEASON, itemId, track]);
}

async function seedScoring(q, playerId, performance, attendance) {
  await q(
    'insert into public.scoring (player_id, team_id, season, performance_score, attendance_score) values ($1, 1, $2, $3, $4)',
    [playerId, SEASON, performance, attendance]
  );
}

describe('generate_priority_order ranks only BiS (#1553)', () => {
  it('a raider who marked an item BiS is a candidate, at full score', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 2, 'bis', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      const row = res.rows.find((r) => r.player_id === 2);
      expect(row.weighted_total).toBe('100.0');
      expect(row.wishlist_status).toBe('bis');
    });
  });

  it('on an item with BiS and Sidegrade raiders, only the BiS raider is suggested', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 1, 100, 100);
      await seedScoring(q, 2, 10, 10);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 1, 2, 'ok', '${SEASON}'), (1, 2, 2, 'bis', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      expect(res.rows.map((r) => r.player_id)).toEqual([2]);
    });
  });

  it('Pass excludes the raider', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 2, 'pass', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      expect(res.rows).toHaveLength(0);
    });
  });

  it('a raider who never marked anything is not a candidate', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      const res = await generate(asUser, 2);
      expect(res.rows.find((r) => r.player_id === 2)).toBeFalsy();
    });
  });

  it('2nd Choice and Catalyst Only are no longer marks', async () => {
    await withTxn(async ({ q }) => {
      for (const status of ['good', 'catalyst']) {
        await q('savepoint s');
        await expect(
          q(
            `insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 2, $1, '${SEASON}')`,
            [status]
          )
        ).rejects.toThrow(/item_preferences_status_check/);
        await q('rollback to savepoint s');
      }
    });
  });
});

// #623 (Finger/Trinket) and #673 (Weapon/Off Hand dual-wield): a mark on an
// explicit-slot row counts, and the best mark across a raider's rows for the
// item wins (20260810163045_priority_order_wishlist_slot_aware.sql).
describe('generate_priority_order slot-aware wishlist matching (#623/#673 follow-up)', () => {
  it('a BiS mark on an explicit-slot row (e.g. Weapon) counts', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, slot, season) values (1, 2, 2, 'bis', 'Weapon', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      expect(res.rows.find((r) => r.player_id === 2)).toBeTruthy();
    });
  });

  it('BiS in one hand and Pass in the other still counts the raider as BiS', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, slot, season) values (1, 2, 2, 'bis', 'Weapon', '${SEASON}'), (1, 2, 2, 'pass', 'Off Hand', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      const row = res.rows.find((r) => r.player_id === 2);
      expect(row.weighted_total).toBe('100.0');
      expect(row.wishlist_status).toBe('bis');
    });
  });

  it('Sidegrade in one hand and Pass in the other is not a candidate', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, slot, season) values (1, 2, 2, 'ok', 'Weapon', '${SEASON}'), (1, 2, 2, 'pass', 'Off Hand', '${SEASON}')`
      );
      const res = await generate(asUser, 2);
      expect(res.rows).toHaveLength(0);
    });
  });
});

// The candidate pool is one season's picks (#936): a raider holds a separate
// pick for the same item in each season.
describe('generate_priority_order reads only the season it generates for', () => {
  it('a BiS pick stamped with another season makes nobody a candidate', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 2, 100, 100);
      await q(
        "insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, 2, 2, 'bis', $1)",
        [OTHER_SEASON]
      );
      const res = await generate(asUser, 2);
      expect(res.rows).toHaveLength(0);
    });
  });

  it('a raider who passed this season is not a candidate on a BiS mark left in another', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedScoring(q, 1, 50, 50);
      await seedScoring(q, 2, 100, 100);
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season) values
           (1, 1, 2, 'bis', $1), (1, 2, 2, 'pass', $1), (1, 2, 2, 'bis', $2)`,
        [SEASON, OTHER_SEASON]
      );
      const res = await generate(asUser, 2);
      expect(res.rows.map((r) => r.player_id)).toEqual([1]);
    });
  });
});

afterAll(() => pool.end());
