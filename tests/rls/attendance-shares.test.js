// #1525: each team sets how much each attendance mark counts, and whether a
// change recounts the season or applies from the change on.
import { describe, it, expect } from 'vitest';
import { withTxn, seedTeam, seedPlayer, RLS_DENIED } from './helpers.js';

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

const DEFAULTS = {
  Present: 1,
  Bench: 1,
  'Extended Leave': 1,
  Excused: 0.8,
  'Late (with notice)': 0.9,
  'Late (no notice)': 0.5,
  'No Show': 0
};

const save = (asUser, uid, team, shares, mode = 'recount') =>
  asUser(uid, 'select public.set_team_attendance_shares($1, $2, $3)', [team, JSON.stringify(shares), mode]);

// MID2 runs from 2026-08-11 and is the live season on the stack.
const att = (q, team, player, date, status) =>
  q(
    `insert into public.attendance (team_id, player_id, raid_date, status, source, report_id, report_excluded)
     values ($1, $2, $3, $4, 'WCL', $5, false)`,
    [team, player, date, status, 'rep-' + date]
  );

const pct = async (q, player) =>
  (
    await q(
      'select attendance_pct::float as p from public.scoring where player_id = $1 and season = public.current_season()',
      [player]
    )
  ).rows[0].p;

const commit = (q, team) => q('select public.commit_attendance_scores($1)', [team]);

describe('team attendance shares (#1525)', () => {
  it("a new team starts with today's numbers, which its members can read", async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const { rows } = await asUser(
        team.raider.uid,
        'select status, share::float as share from public.team_attendance_shares where team_id = $1',
        [team.teamId]
      );
      expect(Object.fromEntries(rows.map((r) => [r.status, r.share]))).toEqual(DEFAULTS);
    });
  });

  it('nobody writes the table directly', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await expect(
        asUser(
          team.officer.uid,
          "insert into public.team_attendance_shares (team_id, effective_from, status, share) values ($1, '2026-09-01', 'Excused', 1)",
          [team.teamId]
        )
      ).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });

  it('an officer saves a set; a raider cannot; every mark needs a share from 0 to 1', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const t = team.teamId;
      await expect(save(asUser, team.raider.uid, t, DEFAULTS)).rejects.toThrow(/Not authorized/);
      const other = await seedTeam(q);
      await expect(save(asUser, other.officer.uid, t, DEFAULTS)).rejects.toThrow(/Not authorized/);
      await expect(save(asUser, null, t, DEFAULTS)).rejects.toThrow(/Not authorized|permission denied/);
      await expect(save(asUser, team.officer.uid, t, { ...DEFAULTS, Excused: 1.2 })).rejects.toThrow(
        /Excused needs a percentage/
      );
      const missing = { ...DEFAULTS };
      delete missing['No Show'];
      await expect(save(asUser, team.officer.uid, t, missing)).rejects.toThrow(/No Show needs a percentage/);
      await expect(save(asUser, team.officer.uid, t, DEFAULTS, 'sometimes')).rejects.toThrow(/recounts the season/);

      await save(asUser, team.officer.uid, t, { ...DEFAULTS, Excused: 1 }, 'from_change');
      const { rows } = await q(
        "select share::float as share from public.team_attendance_shares where team_id = $1 and effective_from = $2 and status = 'Excused'",
        [t, TODAY]
      );
      expect(rows).toEqual([{ share: 1 }]);
      const mode = await q("select config->>'attendanceShares' as m from public.team_settings where team_id = $1", [t]);
      expect(mode.rows[0].m).toBe('from_change');
      const audit = await q(
        "select 1 from public.audit_log where team_id = $1 and action = 'Attendance Shares Saved'",
        [t]
      );
      expect(audit.rowCount).toBe(1);
    });
  });

  // Kat's example on #1525: 10 nights, one Excused, Excused moves 80% -> 100%.
  it('Recount counts every night by the newest set; From the change on keeps older nights on theirs', async () => {
    await withTxn(async ({ q }) => {
      const t = (await seedTeam(q)).teamId;
      const p = await seedPlayer(q, { teamId: t });
      for (let d = 1; d <= 9; d++) await att(q, t, p, `2026-09-${String(d).padStart(2, '0')}`, 'Present');
      await att(q, t, p, '2026-09-10', 'Excused');

      await commit(q, t);
      expect(await pct(q, p)).toBe(98);

      // A set that took effect after every night so far.
      await q(
        `insert into public.team_attendance_shares (team_id, effective_from, status, share)
         select $1, date '2026-09-15', status, case when status = 'Excused' then 1 else share end
           from public.team_attendance_shares where team_id = $1 and effective_from = date '2000-01-01'`,
        [t]
      );

      await commit(q, t);
      expect(await pct(q, p)).toBe(100);

      await q(
        `update public.team_settings set config = config || '{"attendanceShares": "from_change"}' where team_id = $1`,
        [t]
      );
      await commit(q, t);
      expect(await pct(q, p)).toBe(98);

      // A later Excused night counts by the new set.
      await att(q, t, p, '2026-09-16', 'Excused');
      await commit(q, t);
      // (9 + 0.8 + 1) / 11 = 98.18
      expect(await pct(q, p)).toBe(98.2);
    });
  });

  it('switching from Recount to From the change on moves no night already raided', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const t = team.teamId;
      const p = await seedPlayer(q, { teamId: t });
      for (let d = 1; d <= 9; d++) await att(q, t, p, `2026-09-${String(d).padStart(2, '0')}`, 'Present');
      await att(q, t, p, '2026-09-10', 'Excused');
      // Under Recount, a set from after every night makes Excused count in full.
      await q(
        `insert into public.team_attendance_shares (team_id, effective_from, status, share)
         select $1, date '2026-09-15', status, case when status = 'Excused' then 1 else share end
           from public.team_attendance_shares where team_id = $1 and effective_from = date '2000-01-01'`,
        [t]
      );
      await commit(q, t);
      expect(await pct(q, p)).toBe(100);

      // The switch, with the same numbers: the Sept 10 night stays at 100%.
      await save(asUser, team.officer.uid, t, { ...DEFAULTS, Excused: 1 }, 'from_change');
      await commit(q, t);
      expect(await pct(q, p)).toBe(100);
      const sets = await q(
        'select distinct effective_from::text as d from public.team_attendance_shares where team_id = $1 order by 1',
        [t]
      );
      expect(sets.rows.map((r) => r.d)).toEqual(['2000-01-01', TODAY]);
    });
  });
});

describe('Medical Leave is gone (#1986)', () => {
  it('is refused as an attendance status and as a share', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = (await seedTeam(q)).teamId;
      const player = await seedPlayer(q, { teamId: t });
      await q('savepoint s');
      await expect(att(q, t, player, '2026-09-01', 'Medical Leave')).rejects.toThrow(/attendance_status_check/);
      await q('rollback to savepoint s');
      await expect(
        q(
          "insert into public.team_attendance_shares (team_id, effective_from, status, share) values ($1, '2026-09-01', 'Medical Leave', 1)",
          [t]
        )
      ).rejects.toThrow(/team_attendance_shares_status_check/);
      await q('rollback to savepoint s');
      const seeded = await q('select count(*)::int as n from public.team_attendance_shares where team_id = $1', [t]);
      expect(seeded.rows[0].n).toBe(7);
    });
  });
});
