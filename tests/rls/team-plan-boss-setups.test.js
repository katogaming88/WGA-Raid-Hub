// #1935: the team plan, which only a site admin turns on, and the boss tip's
// Recommended setup, read through team_boss_setups() and only for a team on
// the plan. Everything runs inside the shared withTxn and is rolled back.
import { describe, it, expect } from 'vitest';
import {
  withTxn,
  seedPlayer,
  seedSeason,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  RAIDER_T2,
  TEAM_LEADER_T1,
  SITE_ADMIN,
  GUILD_OFFICER
} from './helpers.js';

const RAIDER_T1_MEMBER = 3;

const planOf = async (q, team = 1) =>
  (await q('select team_plan from public.teams where id = $1', [team])).rows[0].team_plan;
const planAudit = async (q) =>
  (
    await q(
      "select action, actor_id, target_id from public.audit_log where action in ('Team Plan On', 'Team Plan Off') order by id"
    )
  ).rows;

// A boss of its own (the seed has none), and its counts, written as the daily
// job would (the service role).
async function seedSetups(q) {
  const season = `T${Math.random().toString(36).slice(2, 8)}`;
  await seedSeason(q, season);
  const zone = (
    await q("insert into public.raid_zones (wcl_zone_id, name, season) values (900001, 'Test Raid', $1) returning id", [
      season
    ])
  ).rows[0].id;
  const boss = (
    await q(
      "insert into public.raid_encounters (zone_id, wcl_encounter_id, name, sort_index) values ($1, 900002, 'Test Boss', 1) returning id",
      [zone]
    )
  ).rows[0].id;
  await q(
    `insert into public.boss_setups (encounter_id, role, raiders, kills) values
       ($1, 'Tank', 2, 990), ($1, 'Tank', 3, 10), ($1, 'Heal', 4, 1000)`,
    [boss]
  );
  return boss;
}
const read = (asUser, uid, team = 1) =>
  asUser(uid, 'select public.team_boss_setups($1) as r', [team]).then((res) => res.rows[0].r);

describe('admin_set_team_plan()', () => {
  it('a site admin turns it on and off, each change in the audit log; a call that changes nothing writes nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      expect(await planOf(q)).toBe(false);
      await asUser(SITE_ADMIN, 'select public.admin_set_team_plan(1, true)');
      expect(await planOf(q)).toBe(true);
      await asUser(SITE_ADMIN, 'select public.admin_set_team_plan(1, true)');
      await asUser(SITE_ADMIN, 'select public.admin_set_team_plan(1, false)');
      expect(await planOf(q)).toBe(false);
      expect(await planAudit(q)).toEqual([
        { action: 'Team Plan On', actor_id: SITE_ADMIN, target_id: 1 },
        { action: 'Team Plan Off', actor_id: SITE_ADMIN, target_id: 1 }
      ]);
    });
  });

  it("refuses the team's own leader and officers, a raider, a guild officer, and a signed-out caller, and leaves the team as it was", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      for (const uid of [TEAM_LEADER_T1, OFFICER_T1, RAIDER_T1, GUILD_OFFICER]) {
        await expect(asUser(uid, 'select public.admin_set_team_plan(1, true)')).rejects.toThrow(/Not authorized/);
      }
      await expect(asRole('anon', null)('select public.admin_set_team_plan(1, true)')).rejects.toThrow(
        /permission denied/
      );
      // Nor can a team write the column straight: teams has no write rule, so
      // the update finds no row.
      const direct = await asUser(TEAM_LEADER_T1, 'update public.teams set team_plan = true where id = 1');
      expect(direct.rowCount).toBe(0);
      expect(await planOf(q)).toBe(false);
      expect(await planAudit(q)).toEqual([]);
    });
  });

  it('refuses a team that does not exist, and a missing on or off, in plain words', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(SITE_ADMIN, 'select public.admin_set_team_plan(999999, true)')).rejects.toThrow(
        /no such team/
      );
      await expect(asUser(SITE_ADMIN, 'select public.admin_set_team_plan(1, null)')).rejects.toThrow(/Say whether/);
    });
  });
});

describe('team_boss_setups()', () => {
  it('gives a team not on the plan no counts, only that it is not on it', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedSetups(q);
      expect(await read(asUser, OFFICER_T1)).toEqual({ team_plan: false, setups: [] });
    });
  });

  it("gives a team on the plan every boss's counts, to its raiders, officers and a site admin", async () => {
    await withTxn(async ({ q, asUser }) => {
      const boss = await seedSetups(q);
      await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await q('update public.teams set team_plan = true where id = 1');
      for (const uid of [OFFICER_T1, TEAM_LEADER_T1, RAIDER_T1, SITE_ADMIN]) {
        expect(await read(asUser, uid), uid).toEqual({
          team_plan: true,
          setups: [
            { encounter_id: boss, role: 'Heal', raiders: 4, kills: 1000 },
            { encounter_id: boss, role: 'Tank', raiders: 2, kills: 990 },
            { encounter_id: boss, role: 'Tank', raiders: 3, kills: 10 }
          ]
        });
      }
    });
  });

  it("refuses another team's raider and officer, a guild officer with no team spot, and a signed-out caller", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await seedSetups(q);
      await q('update public.teams set team_plan = true where id = 1');
      for (const uid of [RAIDER_T2, OFFICER_T2, GUILD_OFFICER]) {
        await expect(read(asUser, uid)).rejects.toThrow(/Not authorized/);
      }
      await expect(asRole('anon', null)('select public.team_boss_setups(1)')).rejects.toThrow(/permission denied/);
    });
  });
});

describe('replace_boss_setups()', () => {
  it("replaces a boss's rows; a failed insert keeps the old ones; no client role may call it", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const boss = await seedSetups(q);
      const rows = () =>
        q('select role, raiders, kills from public.boss_setups where encounter_id = $1 order by role, raiders', [
          boss
        ]).then((r) => r.rows);
      const before = await rows();
      const call = `select public.replace_boss_setups(${boss}, $1::jsonb)`;
      const service = asRole('service_role', null);
      await expect(service(call, [JSON.stringify([{ role: 'Nope', raiders: 2, kills: 5 }])])).rejects.toThrow(/check/);
      expect(await rows()).toEqual(before);
      await service(call, [JSON.stringify([{ role: 'Melee', raiders: 6, kills: 7 }])]);
      expect(await rows()).toEqual([{ role: 'Melee', raiders: 6, kills: 7 }]);
      for (const uid of [SITE_ADMIN, OFFICER_T1]) {
        await expect(asUser(uid, call, ['[]'])).rejects.toThrow(/permission denied/);
      }
      await expect(asRole('anon', null)(call, ['[]'])).rejects.toThrow(/permission denied/);
    });
  });
});

describe('boss_setups', () => {
  it('is read and written by no client role: the function is the read, the daily job the write', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const boss = await seedSetups(q);
      await q('update public.teams set team_plan = true where id = 1');
      for (const sql of [
        'select count(*) from public.boss_setups',
        `insert into public.boss_setups (encounter_id, role, raiders, kills) values (${boss}, 'Melee', 6, 5)`,
        'update public.boss_setups set kills = 1',
        'delete from public.boss_setups'
      ]) {
        await expect(asUser(SITE_ADMIN, sql)).rejects.toThrow(/permission denied/);
        await expect(asUser(OFFICER_T1, sql)).rejects.toThrow(/permission denied/);
        await expect(asRole('anon', null)(sql)).rejects.toThrow(/permission denied/);
      }
    });
  });
});
