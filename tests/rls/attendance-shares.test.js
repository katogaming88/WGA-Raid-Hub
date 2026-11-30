// #1525: each team sets how much each attendance mark counts, and whether a
// change recounts the season or applies from the change on.
import { describe, it, expect } from 'vitest';
import { withTxn, seedTeam, seedPlayer, OFFICER_T1, RAIDER_T1, RLS_DENIED } from './helpers.js';

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

const DEFAULTS = {
  Present: 1,
  Bench: 1,
  'Medical Leave': 1,
  'Extended Leave': 1,
  Excused: 0.8,
  'Late (with notice)': 0.9,
  'Late (no notice)': 0.5,
  'No Show': 0
};

const save = (asUser, uid, shares, mode = 'recount', team = 1) =>
  asUser(uid, 'select public.set_team_attendance_shares($1, $2, $3)', [team, JSON.stringify(shares), mode]);

// MID2 runs from 2026-08-11 and is the live season on the stack.
const att = (q, player, date, status) =>
  q(
    `insert into public.attendance (team_id, player_id, raid_date, status, source, report_id, report_excluded)
     values (1, $1, $2, $3, 'WCL', $4, false)`,
    [player, date, status, 'rep-' + date]
  );

const pct = async (q, player) =>
  (
    await q(
      'select attendance_pct::float as p from public.scoring where player_id = $1 and season = public.current_season()',
      [player]
    )
  ).rows[0].p;

const commit = (q) => q('select public.commit_attendance_scores(1)');

describe('team attendance shares (#1525)', () => {
  it("a new team starts with today's numbers, which anyone can read", async () => {
    await withTxn(async ({ q, asAnon }) => {
      const team = await seedTeam(q);
      const { rows } = await asAnon(
        'select status, share::float as share from public.team_attendance_shares where team_id = $1',
        [team.teamId]
      );
      expect(Object.fromEntries(rows.map((r) => [r.status, r.share]))).toEqual(DEFAULTS);
    });
  });

  it('nobody writes the table directly', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(
          OFFICER_T1,
          "insert into public.team_attendance_shares (team_id, effective_from, status, share) values (1, '2026-09-01', 'Excused', 1)"
        )
      ).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });

  it('an officer saves a set; a raider cannot; every mark needs a share from 0 to 1', async () => {
    await withTxn(async ({ q, asUser }) => {
      await expect(save(asUser, RAIDER_T1, DEFAULTS)).rejects.toThrow(/Not authorized/);
      await expect(save(asUser, OFFICER_T1, { ...DEFAULTS, Excused: 1.2 })).rejects.toThrow(/Excused needs a share/);
      const missing = { ...DEFAULTS };
      delete missing['No Show'];
      await expect(save(asUser, OFFICER_T1, missing)).rejects.toThrow(/No Show needs a share/);
      await expect(save(asUser, OFFICER_T1, DEFAULTS, 'sometimes')).rejects.toThrow(/recounts the season/);

      await save(asUser, OFFICER_T1, { ...DEFAULTS, Excused: 1 }, 'from_change');
      const { rows } = await q(
        "select share::float as share from public.team_attendance_shares where team_id = 1 and effective_from = $1 and status = 'Excused'",
        [TODAY]
      );
      expect(rows).toEqual([{ share: 1 }]);
      const mode = await q("select config->>'attendanceShares' as m from public.team_settings where team_id = 1");
      expect(mode.rows[0].m).toBe('from_change');
      const audit = await q("select 1 from public.audit_log where team_id = 1 and action = 'Attendance Shares Saved'");
      expect(audit.rowCount).toBe(1);
    });
  });

  // Kat's example on #1525: 10 nights, one Excused, Excused moves 80% -> 100%.
  it('Recount counts every night by the newest set; From the change on keeps older nights on theirs', async () => {
    await withTxn(async ({ q }) => {
      await q('delete from public.attendance where team_id = 1');
      const p = await seedPlayer(q, { teamId: 1 });
      for (let d = 1; d <= 9; d++) await att(q, p, `2026-09-${String(d).padStart(2, '0')}`, 'Present');
      await att(q, p, '2026-09-10', 'Excused');

      await commit(q);
      expect(await pct(q, p)).toBe(98);

      // A set that took effect after every night so far.
      await q(
        `insert into public.team_attendance_shares (team_id, effective_from, status, share)
         select 1, date '2026-09-15', status, case when status = 'Excused' then 1 else share end
           from public.team_attendance_shares where team_id = 1 and effective_from = date '2000-01-01'`
      );

      await commit(q);
      expect(await pct(q, p)).toBe(100);

      await q(
        `update public.team_settings set config = config || '{"attendanceShares": "from_change"}' where team_id = 1`
      );
      await commit(q);
      expect(await pct(q, p)).toBe(98);

      // A later Excused night counts by the new set.
      await att(q, p, '2026-09-16', 'Excused');
      await commit(q);
      // (9 + 0.8 + 1) / 11 = 98.18
      expect(await pct(q, p)).toBe(98.2);
    });
  });
});
