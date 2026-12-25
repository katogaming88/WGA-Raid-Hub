// #1891: the sims reminder's settings, through set_team_sims_reminder(): who
// may set it, what it refuses, and which day it starts from. Each case mints
// its own team.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedTeam, OFFICER_T2 } from './helpers.js';

afterAll(() => pool.end());

const SERVER = '100000000000000001';
const CHANNEL = '200000000000000003';
const NY = 'America/New_York';

const txn = (fn) =>
  withTxn(async (ctx) => {
    const team = await seedTeam(ctx.q);
    await ctx.q('insert into public.team_discord_config (team_id, guild_id) values ($1, $2)', [team.teamId, SERVER]);
    const set = (uid, [channel, days, time, zone]) =>
      ctx.asUser(uid, 'select public.set_team_sims_reminder($1, $2, $3, $4, $5)', [
        team.teamId,
        channel,
        days,
        time,
        zone
      ]);
    const row = async () =>
      (
        await ctx.q(
          `select channel_id, post_weekdays, post_time, post_timezone,
                  post_done_on - (now() at time zone '${NY}')::date as done
             from public.team_discord_posts where team_id = $1 and kind = 'sims_reminder'`,
          [team.teamId]
        )
      ).rows[0];
    return fn({ ...ctx, ...team, set, row });
  });
// The local clock an hour either side of now; near midnight it wraps, so the
// cases compute what the database should say from the same clock.
const clock = async (q, minutes) =>
  (
    await q(
      `select to_char((now() at time zone '${NY}') + make_interval(mins => $1), 'HH24:MI') as t,
              ((now() at time zone '${NY}') + make_interval(mins => $1))::date
                = (now() at time zone '${NY}')::date as today`,
      [minutes]
    )
  ).rows[0];

describe('set_team_sims_reminder()', () => {
  it('an officer turns it on for several days, reads it back, and turns it off', () =>
    txn(async ({ q, asUser, set, row, officer, teamId }) => {
      await set(officer.uid, [CHANNEL, [2, 1, 2], '18:00', NY]);
      expect(await row()).toMatchObject({ channel_id: CHANNEL, post_weekdays: [1, 2], post_time: '18:00:00' });
      const read = await asUser(officer.uid, 'select public.team_discord_settings($1) as s', [teamId]);
      expect(read.rows[0].s.posts.find((p) => p.kind === 'sims_reminder')).toMatchObject({
        channel_id: CHANNEL,
        post_weekdays: [1, 2],
        post_time: '18:00:00',
        post_timezone: NY
      });
      // The same days in another order log nothing.
      await set(officer.uid, [CHANNEL, [1, 2], '18:00', NY]);
      await set(officer.uid, [null, null, null, null]);
      expect(await row()).toEqual({
        channel_id: null,
        post_weekdays: null,
        post_time: null,
        post_timezone: null,
        done: null
      });
      const logged = await q(
        "select count(*)::int as n from public.audit_log where team_id = $1 and action = 'Discord Post Set'",
        [teamId]
      );
      expect(logged.rows[0].n).toBe(2);
    }));

  it('never posts at once: a time already passed today counts as dealt with, one still ahead does not', () =>
    txn(async ({ q, set, row, officer }) => {
      const past = await clock(q, -1);
      await set(officer.uid, [CHANNEL, [1], past.t, NY]);
      if (past.today) expect((await row()).done).toBe(0);
      const ahead = await clock(q, 60);
      await set(officer.uid, [CHANNEL, [1], ahead.t, NY]);
      if (ahead.today) expect((await row()).done).toBe(-1);
      // Posted earlier today: moving the time on doesn't post again today.
      await q("update public.team_discord_posts set last_posted_at = now() where kind = 'sims_reminder'");
      await set(officer.uid, [CHANNEL, [1, 2], ahead.t, NY]);
      expect((await row()).done).toBe(0);
    }));

  it('refuses a raider, another team’s officer and a signed-out caller', async () => {
    await txn(async ({ set, raider }) => {
      await expect(set(raider.uid, [CHANNEL, [1], '18:00', NY])).rejects.toThrow(/Not authorized/);
    });
    await txn(async ({ set }) => {
      await expect(set(OFFICER_T2, [CHANNEL, [1], '18:00', NY])).rejects.toThrow(/Not authorized/);
    });
    await txn(async ({ asAnon, teamId }) => {
      await expect(
        asAnon('select public.set_team_sims_reminder($1, $2, $3, $4, $5)', [teamId, CHANNEL, [1], '18:00', NY])
      ).rejects.toThrow(/permission denied/);
    });
  });

  it.each([
    ['no days', [CHANNEL, [], '18:00', NY], /days/],
    ['null days', [CHANNEL, null, '18:00', NY], /days/],
    ['a day that is not one', [CHANNEL, [1, 7], '18:00', NY], /days/],
    ['no time', [CHANNEL, [1], null, NY], /time/],
    ['a made-up zone', [CHANNEL, [1], '18:00', 'Mars/Olympus'], /time zone/],
    ['a channel that is not an id', ['#sims', [1], '18:00', NY], /channel id/]
  ])('refuses %s', (_what, args, message) =>
    txn(async ({ set, officer }) => {
      await expect(set(officer.uid, args)).rejects.toThrow(message);
    })
  );

  it('changing the team’s server turns it off', () =>
    txn(async ({ q, asUser, set, row, officer, teamId }) => {
      await set(officer.uid, [CHANNEL, [1], '18:00', NY]);
      const other = '100000000000000009';
      await q(
        `insert into public.discord_server_access (person_id, server_id, verified_at)
         select id, $2, now() from public.people where discord_id = $1`,
        [officer.discordId, other]
      );
      await asUser(officer.uid, 'select public.set_team_discord_server($1, $2)', [teamId, other]);
      expect(await row()).toMatchObject({ channel_id: null, post_weekdays: null, done: null });
    }));
});
