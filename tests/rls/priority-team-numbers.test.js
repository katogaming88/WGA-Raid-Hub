// Custom priority numbers (#1566): a team on the team plan changes the score
// mix; every other call keeps today's numbers.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn as withSharedTxn, OFFICER_T1, OFFICER_T2, RAIDER_T1, seedSeason } from './helpers.js';

const SEASON = 'team-numbers-test';
const ITEM_ID = 89400;

afterAll(() => pool.end());

// Players 1 and 2: player 1 scores higher by default, player 2 has the bigger sim gain.
async function setup(q, { plan, calc }) {
  await seedSeason(q, SEASON);
  await q("insert into public.items (id, wow_item_id, name, slot) values ($1, 294000, 'Seed Numbers Ring', 'Finger')", [
    ITEM_ID
  ]);
  for (const [id, score] of [
    [1, 100],
    [2, 50]
  ]) {
    await q(
      'insert into public.scoring (player_id, team_id, season, performance_score, attendance_score) values ($1, 1, $2, $3, $3)',
      [id, SEASON, score]
    );
    await q(
      `insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, $1, $2, 'bis', $3)`,
      [id, ITEM_ID, SEASON]
    );
  }
  await q('update public.teams set team_plan = $1 where id = 1', [plan]);
  await q(
    "update public.team_settings set config = config || jsonb_build_object('priorityCalc', $1::jsonb) where team_id = 1",
    [JSON.stringify(calc)]
  );
}

const SIM_ONLY = { perf: { on: false, share: 0 }, attend: { on: false, share: 0 }, sim: { on: true, share: 100 } };
const GAINS = JSON.stringify({ 1: 10, 2: 90 });

const order = async (asUser, gains) =>
  (
    await asUser(OFFICER_T1, 'select player_id from public.generate_priority_order(1, $1, $2, $3, $4::jsonb)', [
      SEASON,
      ITEM_ID,
      'Myth',
      gains
    ])
  ).rows.map((r) => r.player_id);

const run = (opts, fn) => withSharedTxn(async ({ q, asUser, asAnon }) => (await setup(q, opts), fn(asUser, asAnon, q)));

describe('generate_priority_order with the team numbers', () => {
  it('uses the saved mix for a team on the plan', () =>
    run({ plan: true, calc: SIM_ONLY }, async (asUser) => {
      expect(await order(asUser, GAINS)).toEqual([2, 1]);
    }));

  it('keeps the defaults without the plan, without sim gains, or when shares do not add to 100', async () => {
    await run({ plan: false, calc: SIM_ONLY }, async (asUser) => expect(await order(asUser, GAINS)).toEqual([1, 2]));
    await run({ plan: true, calc: SIM_ONLY }, async (asUser) => expect(await order(asUser, null)).toEqual([1, 2]));
    await run({ plan: true, calc: { ...SIM_ONLY, sim: { on: true, share: 60 } } }, async (asUser) =>
      expect(await order(asUser, GAINS)).toEqual([1, 2])
    );
  });

  it('keeps the defaults when a share is outside 0 to 100, even when they add up to 100', () =>
    run(
      {
        plan: true,
        calc: { perf: { on: true, share: -10 }, attend: { on: true, share: 90 }, sim: { on: true, share: 20 } }
      },
      async (asUser) => expect(await order(asUser, GAINS)).toEqual([1, 2])
    ));

  it('is refused to another team’s officer, a raider and a signed-out caller, with gains passed', () =>
    run({ plan: true, calc: SIM_ONLY }, async (asUser, asAnon) => {
      const call = 'select player_id from public.generate_priority_order(1, $1, $2, $3, $4::jsonb)';
      const args = [SEASON, ITEM_ID, 'Myth', GAINS];
      await expect(asUser(OFFICER_T2, call, args)).rejects.toThrow(/not authorized/i);
      await expect(asUser(RAIDER_T1, call, args)).rejects.toThrow(/not authorized/i);
      await expect(asAnon(call, args)).rejects.toThrow(/permission denied/i);
    }));

  it('gives a raider with no scoring row no score, as before', () =>
    run({ plan: false, calc: SIM_ONLY }, async (asUser, _asAnon, q) => {
      await q('delete from public.scoring where player_id = 2 and season = $1', [SEASON]);
      const rows = (
        await asUser(
          OFFICER_T1,
          'select player_id, weighted_total from public.generate_priority_order(1, $1, $2, $3)',
          [SEASON, ITEM_ID, 'Myth']
        )
      ).rows;
      expect(rows.find((r) => r.player_id === 2)?.weighted_total).toBeNull();
    }));

  it('leaves out a raider with no sim when the team chose that', () =>
    run({ plan: true, calc: { ...SIM_ONLY, simMissing: 'skip' } }, async (asUser) => {
      expect(await order(asUser, JSON.stringify({ 2: 90 }))).toEqual([2]);
    }));
});
