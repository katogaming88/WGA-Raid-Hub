// #1932: a team picks which RSVP answers its raiders can use. The database
// half: set_team_rsvp_off() (who may save the list, what it may hold),
// rsvp_answer_off(), and the three writes that refuse a turned-off answer
// (set_own_rsvp(), discord_set_rsvp(), officer_set_rsvp()). An RSVP already
// saved with an answer that is then turned off keeps it.
//
// Everything runs inside the shared withTxn and is rolled back (#1021).
import { describe, it, expect } from 'vitest';
import { withTxn, seedPlayer, seedMember, RAIDER_T1, OFFICER_T1, OFFICER_T2 } from './helpers.js';

const DATE = '2026-11-05';
const RAIDER_T1_MEMBER = 3;

const turnOff = (asUser, uid, answers, teamId = 1) =>
  asUser(uid, 'select public.set_team_rsvp_off($1, $2::text[])', [teamId, answers]);
const stored = async (q) =>
  (await q("select config -> 'rsvpOff' as off from public.team_settings where team_id = 1")).rows[0].off;
const setOwn = (asUser, status, note = 'traffic') =>
  asUser(RAIDER_T1, 'select public.set_own_rsvp(1, $1, $2, $3)', [DATE, status, note]);
const rsvps = async (q, pid) =>
  (await q('select status from public.raid_rsvps where player_id = $1 and raid_date = $2', [pid, DATE])).rows;

describe('set_team_rsvp_off()', () => {
  it('saves the answers, sorted and without repeats; an empty list turns none off', async () => {
    await withTxn(async ({ q, asUser }) => {
      await turnOff(asUser, OFFICER_T1, ['Tentative', 'Late', 'Tentative']);
      expect(await stored(q)).toEqual(['Late', 'Tentative']);
      await turnOff(asUser, OFFICER_T1, []);
      expect(await stored(q)).toEqual([]);
    });
  });

  it('refuses Absent, Present, Attending and anything else: a raider can always say yes or no', async () => {
    await withTxn(async ({ asUser }) => {
      for (const answer of ['Absent', 'Present', 'Attending', 'Maybe']) {
        await expect(turnOff(asUser, OFFICER_T1, [answer])).rejects.toThrow(/Only Late, Leaving Early and Tentative/);
      }
    });
  });

  it("refuses a raider, and another team's officer", async () => {
    await withTxn(async ({ asUser }) => {
      await expect(turnOff(asUser, RAIDER_T1, ['Tentative'])).rejects.toThrow(/Not authorized/);
      await expect(turnOff(asUser, OFFICER_T2, ['Tentative'])).rejects.toThrow(/Not authorized/);
    });
  });

  it("is not run by an anonymous caller, and writes one team's list only", async () => {
    await withTxn(async ({ q, asRole, asUser }) => {
      await expect(
        asRole('anon', null)('select public.set_team_rsvp_off(1, $1::text[])', [['Tentative']])
      ).rejects.toThrow(/permission denied/);
      await turnOff(asUser, OFFICER_T1, ['Tentative']);
      const other = (await q("select config -> 'rsvpOff' as off from public.team_settings where team_id = 2")).rows[0];
      expect(other?.off ?? null).toBe(null);
    });
  });
});

describe('a turned-off answer', () => {
  it('is refused for a raider, while Absent and clearing still work', async () => {
    await withTxn(async ({ q, asUser }) => {
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await turnOff(asUser, OFFICER_T1, ['Tentative', 'Late']);
      await expect(setOwn(asUser, 'Tentative')).rejects.toThrow(/turned off the Tentative answer/);
      await expect(setOwn(asUser, 'Late')).rejects.toThrow(/turned off the Late answer/);
      await setOwn(asUser, 'Leaving Early');
      await setOwn(asUser, 'Absent', 'sick');
      expect(await rsvps(q, pid)).toEqual([{ status: 'Absent' }]);
      await setOwn(asUser, null, null);
      expect(await rsvps(q, pid)).toEqual([]);
    });
  });

  it('leaves an RSVP already saved with it as it was', async () => {
    await withTxn(async ({ q, asUser }) => {
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await setOwn(asUser, 'Tentative', 'maybe');
      await turnOff(asUser, OFFICER_T1, ['Tentative']);
      expect(await rsvps(q, pid)).toEqual([{ status: 'Tentative' }]);
    });
  });

  it('is refused for an officer changing a raider, who can still clear it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await setOwn(asUser, 'Tentative', 'maybe');
      await turnOff(asUser, OFFICER_T1, ['Tentative']);
      const set = (status) =>
        asUser(OFFICER_T1, 'select public.officer_set_rsvp(1, $1, $2, $3, $4)', [pid, DATE, status, 'Changed']);
      await expect(set('Tentative')).rejects.toThrow(/turned off the Tentative answer/);
      await set('Absent');
      expect(await rsvps(q, pid)).toEqual([{ status: 'Absent' }]);
      await set(null);
      expect(await rsvps(q, pid)).toEqual([]);
    });
  });

  it('is refused from the Discord sheet too', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const { memberId, discordId } = await seedMember(q, { teamId: 1 });
      await seedPlayer(q, { memberId });
      await turnOff(asUser, OFFICER_T1, ['Tentative']);
      await expect(
        asRole('service_role', null)('select public.discord_set_rsvp($1, 1, $2, $3, $4)', [
          discordId,
          DATE,
          'Tentative',
          'maybe'
        ])
      ).rejects.toThrow(/turned off the Tentative answer/);
    });
  });
});

// Every allowed write above has its refusal here (wrong team, wrong role,
// signed out), and a refused call leaves the saved RSVP as it was.
describe('the RSVP writes still refuse the wrong caller', () => {
  it('set_own_rsvp(): refuses a raider with no character on that team, and a signed-out caller', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await setOwn(asUser, 'Absent', 'sick');
      await expect(asUser(RAIDER_T1, 'select public.set_own_rsvp(2, $1, $2, $3)', [DATE, 'Late', 'x'])).rejects.toThrow(
        /No active roster character/
      );
      await expect(
        asRole('anon', null)('select public.set_own_rsvp(1, $1, $2, $3)', [DATE, 'Late', 'x'])
      ).rejects.toThrow(/permission denied/);
      expect(await rsvps(q, pid)).toEqual([{ status: 'Absent' }]);
    });
  });

  it("officer_set_rsvp(): refuses another team's officer, a raider, and a signed-out caller", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      await setOwn(asUser, 'Absent', 'sick');
      const call = 'select public.officer_set_rsvp(1, $1, $2, $3, $4)';
      const args = [pid, DATE, 'Late', 'Changed'];
      await expect(asUser(OFFICER_T2, call, args)).rejects.toThrow(/Not authorized/);
      await expect(asUser(RAIDER_T1, call, args)).rejects.toThrow(/Not authorized/);
      await expect(asRole('anon', null)(call, args)).rejects.toThrow(/permission denied/);
      expect(await rsvps(q, pid)).toEqual([{ status: 'Absent' }]);
    });
  });
});

describe('rsvp_answer_off()', () => {
  it('is false for every answer until a team turns one off', async () => {
    await withTxn(async ({ q, asUser }) => {
      const off = async (status) => (await q('select public.rsvp_answer_off(1, $1) as off', [status])).rows[0].off;
      expect(await off('Tentative')).toBe(false);
      await turnOff(asUser, OFFICER_T1, ['Tentative']);
      expect(await off('Tentative')).toBe(true);
      expect(await off('Late')).toBe(false);
    });
  });
});
