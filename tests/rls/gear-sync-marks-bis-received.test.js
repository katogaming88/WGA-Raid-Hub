// #1934: a player_equipped_gear write marks an equipped BiS wishlist item as
// received (20261204152653_gear_sync_marks_bis_received.sql).
//
// The trigger is what both callers of blizzard-gear-sync reach: the sweep
// writes as the service role, an officer's sync with the officer's own
// token. Items are given wow_item_ids distinct from their items.id, as on
// production, so a join on the wrong id space cannot pass by coincidence.
// Each test runs in one rolled-back transaction.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, OFFICER_T1, OFFICER_T2, RAIDER_T1, seedPlayer } from './helpers.js';

afterAll(() => pool.end());

const RING = 89340;
const RING_WOW = 293400;
const TOKEN = 89341;
const PIECE = 89342;
const PIECE_WOW = 293420;

async function seed(q) {
  await q(
    `insert into public.items (id, wow_item_id, name, slot) values
       ($1, $2, 'Seed Synced Ring', 'Finger'),
       ($3, null, 'Seed Synced Token', 'Hands'),
       ($4, $5, 'Seed Synced Gloves', 'Hands')`,
    [RING, RING_WOW, TOKEN, PIECE, PIECE_WOW]
  );
  const playerId = await seedPlayer(q, { teamId: 1 });
  return playerId;
}

// A BiS pick on this season's wishlist unless a season is named.
const wish = (q, playerId, itemId, status = 'bis', season = null) =>
  q(
    `insert into public.item_preferences (team_id, player_id, item_id, status, season)
     values (1, $1, $2, $3, coalesce($4, public.current_season()))`,
    [playerId, itemId, status, season]
  );

const wear = (q, playerId, slot, wowItemId, track) =>
  q(
    `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, item_level, track)
     values ($1, 1, $2, $3, 700, $4)
     on conflict (player_id, equipment_slot) do update set wow_item_id = excluded.wow_item_id, track = excluded.track`,
    [playerId, slot, wowItemId, track]
  );

const receipts = async (q, playerId) =>
  (
    await q(
      'select self_item_id, track, source, slot, status from public.self_received_requests where player_id = $1 order by id',
      [playerId]
    )
  ).rows;

describe('the gear sync marks an equipped BiS wishlist item as received (#1934)', () => {
  it('marks a worn BiS item approved, from the gear sync, with its catalog slot and track', async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING);
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      expect(await receipts(q, playerId)).toEqual([
        { self_item_id: RING, track: 'Hero', source: 'Gear sync', slot: 'Finger', status: 'approved' }
      ]);
    });
  });

  it('leaves a worn item that is not BiS alone', async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING, 'good');
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      expect(await receipts(q, playerId)).toEqual([]);
    });
  });

  it('adds nothing on a re-sync of the same gear, one row for an upgrade, and never un-marks', async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING);
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      expect(await receipts(q, playerId)).toHaveLength(1);
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Myth');
      expect((await receipts(q, playerId)).map((r) => r.track)).toEqual(['Hero', 'Myth']);
      // Back to the Heroic copy, then off altogether: both receipts stay.
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      await q('delete from public.player_equipped_gear where player_id = $1', [playerId]);
      expect((await receipts(q, playerId)).map((r) => r.track)).toEqual(['Hero', 'Myth']);
    });
  });

  it('saves a track below Champion as none', async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING);
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Veteran');
      expect((await receipts(q, playerId)).map((r) => r.track)).toEqual([null]);
    });
  });

  it("matches a tier token through the piece it becomes in this season's map only", async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      const { rows } = await q('select public.current_season() as code');
      await q(
        "insert into public.tier_token_map (token_item_id, class, resolved_item_id, season) values ($1, 'Warrior', $2, $3)",
        [TOKEN, PIECE, rows[0].code]
      );
      await wish(q, playerId, TOKEN);
      await wear(q, playerId, 'HANDS', PIECE_WOW, 'Myth');
      expect(await receipts(q, playerId)).toEqual([
        { self_item_id: TOKEN, track: 'Myth', source: 'Gear sync', slot: 'Hands', status: 'approved' }
      ]);
    });
  });

  it("does not match a token through another season's map", async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await q(
        "insert into public.seasons (code, display_name, starts_at, ends_at) values ('gear-sync-old', 'Old', '2001-01-01', '2001-02-01')"
      );
      await q(
        "insert into public.tier_token_map (token_item_id, class, resolved_item_id, season) values ($1, 'Warrior', $2, 'gear-sync-old')",
        [TOKEN, PIECE]
      );
      await wish(q, playerId, TOKEN);
      await wear(q, playerId, 'HANDS', PIECE_WOW, 'Myth');
      expect(await receipts(q, playerId)).toEqual([]);
    });
  });

  it("marks it on an officer's sync too, which writes with the officer's own token", async () => {
    await withTxn(async ({ q, asUser }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING);
      await asUser(
        OFFICER_T1,
        `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, item_level, track)
         values ($1, 1, 'FINGER_1', $2, 700, 'Hero')`,
        [playerId, RING_WOW]
      );
      expect(await receipts(q, playerId)).toHaveLength(1);
    });
  });

  it("writes an audit row per receipt: the officer's on their sync, automatic on the nightly sweep", async () => {
    await withTxn(async ({ q, asUser }) => {
      const playerId = await seed(q);
      await wish(q, playerId, RING);
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      await asUser(
        OFFICER_T1,
        `update public.player_equipped_gear set track = 'Myth' where player_id = $1 and equipment_slot = 'FINGER_1'`,
        [playerId]
      );
      // A re-sync that adds nothing logs nothing.
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Myth');
      const { rows } = await q(
        "select actor_id, automatic, detail from public.audit_log where target_id = $1 and action = 'Self-Received Gear Sync' order by id",
        [playerId]
      );
      expect(rows).toEqual([
        {
          actor_id: null,
          automatic: true,
          detail: { item: 'Seed Synced Ring', track: 'Hero', myth_top: false, source: 'Gear sync' }
        },
        {
          actor_id: OFFICER_T1,
          automatic: false,
          detail: { item: 'Seed Synced Ring', track: 'Myth', myth_top: false, source: 'Gear sync' }
        }
      ]);
    });
  });

  it("leaves an old season's BiS pick alone", async () => {
    await withTxn(async ({ q }) => {
      const playerId = await seed(q);
      await q(
        "insert into public.seasons (code, display_name, starts_at, ends_at) values ('gear-sync-old-pick', 'Old', '2001-01-01', '2001-02-01')"
      );
      await wish(q, playerId, RING, 'bis', 'gear-sync-old-pick');
      await wear(q, playerId, 'FINGER_1', RING_WOW, 'Hero');
      expect(await receipts(q, playerId)).toEqual([]);
    });
  });

  for (const [who, run] of [
    ['an officer on another team', (t, sql, args) => t.asUser(OFFICER_T2, sql, args)],
    ['a raider', (t, sql, args) => t.asUser(RAIDER_T1, sql, args)],
    ['a signed-out caller', (t, sql, args) => t.asAnon(sql, args)]
  ]) {
    it(`refuses ${who} a gear write, so no receipt appears`, async () => {
      await withTxn(async (t) => {
        const playerId = await seed(t.q);
        await wish(t.q, playerId, RING);
        await expect(
          run(
            t,
            `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, item_level, track)
             values ($1, 1, 'FINGER_1', $2, 700, 'Hero')`,
            [playerId, RING_WOW]
          )
        ).rejects.toThrow();
        expect(await receipts(t.q, playerId)).toEqual([]);
      });
    });
  }
});
