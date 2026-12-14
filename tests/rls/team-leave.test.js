// #1860: a raider's leave. No approval: the raider sets, changes or ends
// their own, and anyone with the team's attendance permission does the same
// for anyone. Nights in range that read Absent? fill in as Extended Leave.
// Everything runs inside the shared withTxn and is rolled back.
import { describe, it, expect } from 'vitest';
import {
  withTxn,
  seedPlayer,
  seedMember,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  RAIDER_T2,
  TEAM_LEADER_T1,
  SITE_ADMIN,
  GUILD_OFFICER
} from './helpers.js';

const RAIDER_T1_MEMBER = 3;
// The Eastern day, as end_team_leave() reads it.
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const set = (asUser, uid, member, from, until, reason = 'Surgery') =>
  asUser(uid, 'select public.set_team_leave($1, $2, $3, $4)', [member, from, until, reason]);
const end = (asUser, uid, member) => asUser(uid, 'select public.end_team_leave($1)', [member]);
const leaveOf = async (q, member) =>
  (await q('select starts_on::text, ends_on::text, reason from public.team_leave where team_member_id = $1', [member]))
    .rows[0] ?? null;

async function night(q, player, date, status, source) {
  await q(
    `insert into public.attendance (team_id, player_id, raid_date, status, source, report_excluded)
     values (1, $1, $2, $3, $4, false)`,
    [player, date, status, source]
  );
}
const nights = async (q, player) =>
  (
    await q(
      'select raid_date::text as date, status, source from public.attendance where player_id = $1 order by raid_date',
      [player]
    )
  ).rows;

describe('set_team_leave()', () => {
  it('the raider sets their own, with no approval; it fills Absent? nights in range and leaves the rest', async () => {
    await withTxn(async ({ q, asUser }) => {
      const player = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const t = today();
      await night(q, player, addDays(t, -9), null, 'WCL (Absent?)');
      await night(q, player, addDays(t, -6), null, 'WCL (Absent?)');
      await night(q, player, addDays(t, -5), 'No Show', 'Officer');
      await night(q, player, addDays(t, -2), 'Present', 'WCL');

      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -7), null, '  Military deployment ');
      expect(await leaveOf(q, RAIDER_T1_MEMBER)).toEqual({
        starts_on: addDays(t, -7),
        ends_on: null,
        reason: 'Military deployment'
      });
      expect(await nights(q, player)).toEqual([
        { date: addDays(t, -9), status: null, source: 'WCL (Absent?)' },
        { date: addDays(t, -6), status: 'Extended Leave', source: 'Leave' },
        { date: addDays(t, -5), status: 'No Show', source: 'Officer' },
        { date: addDays(t, -2), status: 'Present', source: 'WCL' }
      ]);

      // Changing the dates puts back a night now out of range.
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -4), addDays(t, 10));
      expect((await nights(q, player))[1]).toEqual({ date: addDays(t, -6), status: null, source: 'WCL (Absent?)' });

      const audit = await q(
        "select action from public.audit_log where action like 'Leave%' and target_id = $1 order by id",
        [RAIDER_T1_MEMBER]
      );
      expect(audit.rows.map((r) => r.action)).toEqual(['Leave Set', 'Leave Changed']);
    });
  });

  it('new leave after one that ended keeps the old leave nights (CodeRabbit, PR #1987)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const player = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const t = today();
      await night(q, player, addDays(t, -20), null, 'WCL (Absent?)');
      await set(asUser, OFFICER_T1, RAIDER_T1_MEMBER, addDays(t, -22), addDays(t, -15));
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, 5), addDays(t, 8), 'Moving');
      expect(await nights(q, player)).toEqual([{ date: addDays(t, -20), status: 'Extended Leave', source: 'Leave' }]);
      const audit = await q(
        "select action from public.audit_log where action like 'Leave%' and target_id = $1 order by id",
        [RAIDER_T1_MEMBER]
      );
      expect(audit.rows.map((r) => r.action)).toEqual(['Leave Set', 'Leave Set']);
    });
  });

  it('tells the officer channel each time, saying whether an officer did it', async () => {
    await withTxn(async ({ q, asUser }) => {
      await seedPlayer(q, { memberId: RAIDER_T1_MEMBER, nameRealm: 'Leavetest-Stormrage' });
      // A team with no officer channel queues nothing (queue_discord_post).
      await q('insert into public.team_discord_config (team_id, guild_id) values (1, $1) on conflict do nothing', [
        '900000000000000001'
      ]);
      await q(
        "insert into public.team_discord_posts (team_id, kind, channel_id) values (1, 'officer_requests', '900000000000000002') on conflict (team_id, kind) do update set channel_id = excluded.channel_id"
      );
      const t = today();
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, t, null);
      await set(asUser, OFFICER_T1, RAIDER_T1_MEMBER, t, addDays(t, 5));
      await end(asUser, RAIDER_T1, RAIDER_T1_MEMBER);
      const posts = await q(
        "select kind, payload from public.discord_post_queue where action = 'leave' and team_id = 1 order by id"
      );
      expect(
        posts.rows.map((r) => [r.kind, r.payload.event, r.payload.nameRealm, r.payload.byOfficer, r.payload.reason])
      ).toEqual([
        ['officer_requests', 'set', 'Leavetest-Stormrage', false, 'Surgery'],
        ['officer_requests', 'changed', 'Leavetest-Stormrage', true, 'Surgery'],
        ['officer_requests', 'ended', 'Leavetest-Stormrage', false, 'Surgery']
      ]);
    });
  });

  it("an officer sets anyone's; another raider, another team's officer and a signed-out caller are refused", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const t = today();
      await set(asUser, OFFICER_T1, RAIDER_T1_MEMBER, t, null);
      const other = await seedMember(q, { teamId: 1 });
      for (const uid of [other.uid, OFFICER_T2, RAIDER_T2]) {
        await expect(set(asUser, uid, RAIDER_T1_MEMBER, t, null)).rejects.toThrow(/Not authorized/);
        await expect(end(asUser, uid, RAIDER_T1_MEMBER)).rejects.toThrow(/Not authorized/);
      }
      await expect(
        asRole('anon', null)('select public.set_team_leave(3, current_date, null, $1)', ['x'])
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('needs a reason and an end on or after the start, in plain words', async () => {
    await withTxn(async ({ asUser }) => {
      const t = today();
      await expect(set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, t, null, '   ')).rejects.toThrow(/Say why you are away/);
      await expect(set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, t, addDays(t, -1))).rejects.toThrow(/ends before/);
      await expect(set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, t, null, 'x'.repeat(501))).rejects.toThrow(/at most 500/);
    });
  });
});

describe('end_team_leave()', () => {
  it('ends it yesterday, so tonight counts again, and puts back nights it filled from today', async () => {
    await withTxn(async ({ q, asUser }) => {
      const player = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const t = today();
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -7), null);
      await night(q, player, addDays(t, -3), 'Extended Leave', 'Leave');
      await night(q, player, t, 'Extended Leave', 'Leave');
      await end(asUser, RAIDER_T1, RAIDER_T1_MEMBER);
      expect((await leaveOf(q, RAIDER_T1_MEMBER)).ends_on).toBe(addDays(t, -1));
      expect(await nights(q, player)).toEqual([
        { date: addDays(t, -3), status: 'Extended Leave', source: 'Leave' },
        { date: t, status: null, source: 'WCL (Absent?)' }
      ]);
      await expect(end(asUser, RAIDER_T1, RAIDER_T1_MEMBER)).rejects.toThrow(/no leave to end/);
    });
  });

  it('drops leave that has not started yet', async () => {
    await withTxn(async ({ q, asUser }) => {
      await set(asUser, OFFICER_T1, RAIDER_T1_MEMBER, addDays(today(), 3), null);
      await end(asUser, OFFICER_T1, RAIDER_T1_MEMBER);
      expect(await leaveOf(q, RAIDER_T1_MEMBER)).toBeNull();
    });
  });
});

describe('team_leave', () => {
  it("is read by the raider and the team's officers only, and written by no one directly", async () => {
    await withTxn(async ({ q, asUser }) => {
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, today(), null);
      const count = (uid) =>
        asUser(uid, 'select count(*)::int as n from public.team_leave where team_member_id = 3').then(
          (r) => r.rows[0].n
        );
      expect(await count(RAIDER_T1)).toBe(1);
      expect(await count(OFFICER_T1)).toBe(1);
      const other = await seedMember(q, { teamId: 1 });
      expect(await count(other.uid)).toBe(0);
      expect(await count(OFFICER_T2)).toBe(0);
      await expect(asUser(RAIDER_T1, 'delete from public.team_leave')).rejects.toThrow(/permission denied/);
      await expect(asUser(OFFICER_T1, "update public.team_leave set reason = 'x'")).rejects.toThrow(
        /permission denied/
      );
    });
  });
});

// Fresh review on PR #1987: who reads leave is who may change it.
describe('who reads and changes leave', () => {
  const readable = (asUser, uid) =>
    asUser(uid, 'select count(*)::int as n from public.team_leave where team_member_id = 3').then((r) => r.rows[0].n);

  it('an Assistant with the attendance permission, the team leader and a site admin read and change it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const assistant = await seedMember(q, { teamId: 1 });
      await q("update public.team_members set rank = 'assistant' where id = $1", [assistant.memberId]);
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, today(), null);
      for (const uid of [assistant.uid, TEAM_LEADER_T1, SITE_ADMIN]) {
        expect(await readable(asUser, uid), uid).toBe(1);
        await set(asUser, uid, RAIDER_T1_MEMBER, today(), addDays(today(), 3));
      }
    });
  });

  it('a guild officer with no attendance permission on the team neither reads nor changes it', async () => {
    await withTxn(async ({ asUser }) => {
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, today(), null);
      expect(await readable(asUser, GUILD_OFFICER)).toBe(0);
      await expect(set(asUser, GUILD_OFFICER, RAIDER_T1_MEMBER, today(), null)).rejects.toThrow(/Not authorized/);
    });
  });

  it('refuses an archived membership and one that does not exist', async () => {
    await withTxn(async ({ q, asUser }) => {
      const gone = await seedMember(q, { teamId: 1 });
      await q('update public.team_members set archived_at = now() where id = $1', [gone.memberId]);
      for (const member of [gone.memberId, 999999]) {
        await expect(set(asUser, OFFICER_T1, member, today(), null)).rejects.toThrow(/no such raider/);
      }
      await expect(end(asUser, OFFICER_T1, 999999)).rejects.toThrow(/no such raider/);
    });
  });
});

describe('how far back leave starts', () => {
  it("a raider's own leave starts at most 7 days back; an officer's has no limit", async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = today();
      await expect(set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -8), null)).rejects.toThrow(/at most 7 days/);
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -7), null);
      await set(asUser, OFFICER_T1, RAIDER_T1_MEMBER, addDays(t, -30), null);
      // The raider may still change the end of leave that already started long ago.
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -30), addDays(t, 2));
      expect((await leaveOf(q, RAIDER_T1_MEMBER)).ends_on).toBe(addDays(t, 2));
    });
  });
});

describe('what saving leave fills', () => {
  it('fills a night an RSVP filled from Absent?, as the hourly refresh would, but not a Late with notice', async () => {
    await withTxn(async ({ q, asUser }) => {
      const player = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const t = today();
      await night(q, player, addDays(t, -3), 'Excused', 'Calendar (RSVP)');
      await night(q, player, addDays(t, -2), 'Late (with notice)', 'Calendar (RSVP)');
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, addDays(t, -5), null);
      expect(await nights(q, player)).toEqual([
        { date: addDays(t, -3), status: 'Extended Leave', source: 'Leave' },
        { date: addDays(t, -2), status: 'Late (with notice)', source: 'Calendar (RSVP)' }
      ]);
    });
  });

  it('keeps the reason out of the audit log, which more people read', async () => {
    await withTxn(async ({ q, asUser }) => {
      await set(asUser, RAIDER_T1, RAIDER_T1_MEMBER, today(), null, 'Private reason');
      const { rows } = await q("select detail from public.audit_log where action = 'Leave Set' and target_id = 3");
      expect(rows[0].detail).toEqual({ starts_on: today(), ends_on: null });
    });
  });
});

// #1985: the raider's own leave from Discord, by their Discord account, on
// the service role. The same rules as the site, through the same inner functions.
describe('discord_set_leave() and discord_end_leave()', () => {
  const discordOf = async (q, member) =>
    (
      await q(
        'select p.discord_id from public.people p join public.team_members tm on tm.person_id = p.id where tm.id = $1',
        [member]
      )
    ).rows[0].discord_id;

  it("sets and ends the raider's own leave, with the 7-day limit, an audit row and the officer post", async () => {
    await withTxn(async ({ q, asRole }) => {
      const discord = await discordOf(q, RAIDER_T1_MEMBER);
      const service = asRole('service_role', null);
      const t = today();
      await expect(
        service('select public.discord_set_leave($1, 1, $2, null, $3)', [discord, addDays(t, -8), 'Moving'])
      ).rejects.toThrow(/at most 7 days/);
      await service('select public.discord_set_leave($1, 1, $2, null, $3)', [discord, t, ' Moving ']);
      expect(await leaveOf(q, RAIDER_T1_MEMBER)).toEqual({ starts_on: t, ends_on: null, reason: 'Moving' });
      await service('select public.discord_end_leave($1, 1)', [discord]);
      expect(await leaveOf(q, RAIDER_T1_MEMBER)).toBeNull();
      const audit = await q(
        "select action, actor_id is not null as has_actor from public.audit_log where action like 'Leave%' and target_id = 3 order by id"
      );
      expect(audit.rows.map((r) => r.action)).toEqual(['Leave Set', 'Leave Ended']);
    });
  });

  it('refuses an unknown Discord account and someone not on the team', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      await expect(service("select public.discord_set_leave('nobody', 1, current_date, null, 'x')")).rejects.toThrow(
        /No Raid Hub profile/
      );
      const discord = await discordOf(q, RAIDER_T1_MEMBER);
      await expect(
        service("select public.discord_set_leave($1, 2, current_date, null, 'x')", [discord])
      ).rejects.toThrow(/not on this team/);
      await expect(service('select public.discord_end_leave($1, 2)', [discord])).rejects.toThrow(/not on this team/);
    });
  });

  it('is not callable by a signed-in or signed-out client, nor are the inner functions', async () => {
    await withTxn(async ({ asUser, asRole }) => {
      for (const sql of [
        "select public.discord_set_leave('x', 1, current_date, null, 'x')",
        "select public.discord_end_leave('x', 1)",
        "select public.save_team_leave(3, current_date, null, 'x', 3, null, true)",
        'select public.stop_team_leave(3, 3, null, true)'
      ]) {
        await expect(asUser(RAIDER_T1, sql)).rejects.toThrow(/permission denied/);
        await expect(asRole('anon', null)(sql)).rejects.toThrow(/permission denied/);
      }
    });
  });
});
