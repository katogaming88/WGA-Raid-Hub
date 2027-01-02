// Signups still open when the season starts close by themselves (#1608), the
// way promote_season_signups() closes them with every tick left on: the
// signups go on the roster, the characters nobody signed up for are archived,
// and the audit rows read "Automatic". Each case mints its own team and
// season; seedSeason() dates are all in the past, so each has started.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  pool,
  withTxn,
  insertDiscordUser,
  seedTeam,
  seedMember,
  seedPlayer,
  seedSeason,
  SITE_ADMIN
} from './helpers.js';

afterAll(() => pool.end());

const name = (label) => `${label}${randomUUID().slice(0, 6)}-Illidan`;

// The signer's own saved character, which a signup has to name to put a new one
// on the roster (#2366).
async function saveCharacter(q, personId, nameRealm) {
  const [charName, realm] = nameRealm.split('-');
  await q(
    `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, spec_name, level)
     values ($1, $2, $3, $4, lower($4), 'Mage', 'Frost', 90)`,
    [personId, Math.floor(Math.random() * 1e9), charName, realm]
  );
}

async function declared(q, teamId, season, memberId, nameRealm) {
  const person = await q('select person_id from public.team_members where id = $1', [memberId]);
  await saveCharacter(q, person.rows[0].person_id, nameRealm);
  const { rows } = await q(
    `insert into public.season_signups (team_id, season, person_id, signup_name_realm, class_spec_id, status)
     select $1, $2, person_id, $4, 1, 'pending' from public.team_members where id = $3 returning id`,
    [teamId, season, memberId, nameRealm]
  );
  return rows[0].id;
}

// A team with signups open for a started season: one raider staying, one
// swapping, one with two characters (skipped), and one who did not sign up.
async function scene(q, { open = true } = {}) {
  const team = await seedTeam(q);
  const t = team.teamId;
  const season = `auto-${randomUUID().slice(0, 8)}`;
  await seedSeason(q, season, `Season ${season}`);
  const n = { stay: name('Stay'), old: name('Old'), next: name('Next'), quiet: name('Quiet'), third: name('Third') };
  const swapper = await seedMember(q, { teamId: t });
  const twoMains = await seedMember(q, { teamId: t });
  const quiet = await seedMember(q, { teamId: t });
  const ids = {
    stay: await seedPlayer(q, { memberId: team.raider.memberId, nameRealm: n.stay }),
    old: await seedPlayer(q, { memberId: swapper.memberId, nameRealm: n.old }),
    quiet: await seedPlayer(q, { memberId: quiet.memberId, nameRealm: n.quiet })
  };
  await seedPlayer(q, { memberId: twoMains.memberId, nameRealm: name('TwoA') });
  await seedPlayer(q, { memberId: twoMains.memberId, nameRealm: name('TwoB') });
  const signups = {
    stay: await declared(q, t, season, team.raider.memberId, n.stay),
    swap: await declared(q, t, season, swapper.memberId, n.next),
    skipped: await declared(q, t, season, twoMains.memberId, n.third)
  };
  const ts = await q(
    'insert into public.team_seasons (team_id, season_code, signups_open) values ($1, $2, $3) returning id',
    [t, season, open]
  );
  return { team, season, n, ids, signups, teamSeasonId: ts.rows[0].id };
}

// The running season ends the day before, as the migration adding the next
// one sets it (the seed leaves it open-ended).
const startIn = async (q, season, days) => {
  await q(
    `update public.seasons set ends_at = (now() at time zone 'America/New_York')::date + $1::int - 1
      where ends_at is null and starts_at is not null`,
    [days]
  );
  await q(
    `update public.seasons set starts_at = (now() at time zone 'America/New_York')::date + $2::int,
                               ends_at = (now() at time zone 'America/New_York')::date + $2::int
      where code = $1`,
    [season, days]
  );
};

const run = (q) => q('select public.close_started_season_signups()');

const officerChannel = async (q, teamId) => {
  await q("insert into public.team_discord_config (team_id, guild_id) values ($1, '1')", [teamId]);
  await q("insert into public.team_discord_posts (team_id, kind, channel_id) values ($1, 'officer_requests', '201')", [
    teamId
  ]);
};
const notices = (q, teamId) =>
  q('select kind, action, payload from public.discord_post_queue where team_id = $1 order by id', [teamId]);

const player = async (q, teamId, nameRealm) =>
  (await q('select * from public.players where team_id = $1 and name_realm = $2', [teamId, nameRealm])).rows[0];

const audit = async (q, teamId) =>
  (
    await q(
      'select actor_id, automatic, action, target_id, detail from public.audit_log where team_id = $1 order by id',
      [teamId]
    )
  ).rows;

describe('close_started_season_signups()', () => {
  it('closes a started season as a leader closing it with every tick on would', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      await run(q);

      const { rows } = await q('select id, status from public.season_signups where team_id = $1', [s.team.teamId]);
      const status = Object.fromEntries(rows.map((r) => [r.id, r.status]));
      expect(status[s.signups.stay]).toBe('added');
      expect(status[s.signups.swap]).toBe('added');
      expect(status[s.signups.skipped]).toBe('pending');

      const t = s.team.teamId;
      expect((await player(q, t, s.n.next)).archived_at).toBeNull();
      expect((await player(q, t, s.n.old)).archived_at).toBeInstanceOf(Date);
      expect((await player(q, t, s.n.stay)).archived_at).toBeNull();
      expect((await player(q, t, s.n.quiet)).archived_at).toBeInstanceOf(Date);
      const { rows: reasons } = await q('select reason, detail from public.removal_reasons where player_id = $1', [
        s.ids.quiet
      ]);
      expect(reasons).toEqual([{ reason: 'no_signup', detail: `Season ${s.season}` }]);

      const ts = await q('select signups_open from public.team_seasons where id = $1', [s.teamSeasonId]);
      expect(ts.rows[0].signups_open).toBe(false);
    });
  });

  // #1871: a character change left blank keeps the old character's Trial;
  // an officer's tick still wins.
  it.each([
    { oldTrial: false, signup: null, expected: false },
    { oldTrial: true, signup: null, expected: true },
    { oldTrial: false, signup: true, expected: true }
  ])(
    'a character change from a Trial=$oldTrial character, Trial on the signup $signup, goes on as Trial=$expected (#1871)',
    async ({ oldTrial, signup, expected }) => {
      await withTxn(async ({ q }) => {
        const s = await scene(q);
        await q('update public.players set is_trial = $1 where id = $2', [oldTrial, s.ids.old]);
        await q('update public.season_signups set is_trial = $1 where id = $2', [signup, s.signups.swap]);
        await run(q);
        expect((await player(q, s.team.teamId, s.n.next)).is_trial).toBe(expected);
      });
    }
  );

  it('writes its audit rows as Automatic, with no actor', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      await run(q);
      const rows = await audit(q, s.team.teamId);
      expect(rows.every((r) => r.automatic && r.actor_id === null)).toBe(true);
      expect(rows.map((r) => r.action).sort()).toEqual(
        ['Main Swap: Old Character Removed', 'Player Added', 'Player Added', 'Player Removed', 'Signups Closed'].sort()
      );
      expect(rows.find((r) => r.action === 'Player Removed')).toMatchObject({
        target_id: s.ids.quiet,
        detail: `no_signup: Season ${s.season}`
      });
      expect(rows.find((r) => r.action === 'Main Swap: Old Character Removed')).toMatchObject({
        target_id: s.ids.old,
        detail: `Replaced by ${s.n.next}`
      });
    });
  });

  // #1613: the team's officer channel hears of it, once.
  it('queues one notice saying who joined, swapped, was archived and still waits', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      const t = s.team.teamId;
      await officerChannel(q, t);
      const joiner = await seedMember(q, { teamId: t });
      const joined = name('Join');
      await declared(q, t, s.season, joiner.memberId, joined);
      await run(q);
      await run(q);
      const { rows } = await notices(q, t);
      expect(rows).toEqual([
        {
          kind: 'officer_requests',
          action: 'signupsClosed',
          payload: {
            season: `Season ${s.season}`,
            joined: [joined],
            swapped: [{ from: s.n.old, to: s.n.next }],
            archived: [s.n.quiet],
            waiting: [{ name: s.n.third, reason: 'several_characters' }]
          }
        }
      ]);
    });
  });

  it('a close that changes nobody still sends its notice, with empty lists', async () => {
    await withTxn(async ({ q }) => {
      const team = await seedTeam(q);
      const season = `auto-${randomUUID().slice(0, 8)}`;
      await seedSeason(q, season, 'Quiet Season');
      await q('insert into public.team_seasons (team_id, season_code, signups_open) values ($1, $2, true)', [
        team.teamId,
        season
      ]);
      await officerChannel(q, team.teamId);
      await run(q);
      const { rows } = await notices(q, team.teamId);
      expect(rows.map((r) => r.payload)).toEqual([
        { season: 'Quiet Season', joined: [], swapped: [], archived: [], waiting: [] }
      ]);
    });
  });

  it('queues nothing with no officer channel, and still closes', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      await run(q);
      expect((await notices(q, s.team.teamId)).rows).toEqual([]);
      const ts = await q('select signups_open from public.team_seasons where id = $1', [s.teamSeasonId]);
      expect(ts.rows[0].signups_open).toBe(false);
    });
  });

  it('a leader closing by hand queues nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const t = s.team.teamId;
      await officerChannel(q, t);
      const plan = await q('select md5(public.signup_promotion_plan($1, $2)::text) as hash', [t, s.season]);
      await asUser(s.team.leader.uid, 'select public.promote_season_signups($1, $2, $3, $4)', [
        t,
        s.season,
        plan.rows[0].hash,
        [s.ids.quiet]
      ]);
      const ts = await q('select signups_open from public.team_seasons where id = $1', [s.teamSeasonId]);
      expect(ts.rows[0].signups_open).toBe(false);
      await run(q);
      expect((await notices(q, t)).rows).toEqual([]);
    });
  });

  it('does nothing the second time', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      await run(q);
      const before = await audit(q, s.team.teamId);
      await run(q);
      expect(await audit(q, s.team.teamId)).toEqual(before);
    });
  });

  it('leaves a season that has not started, and signups already closed, alone', async () => {
    await withTxn(async ({ q }) => {
      const later = await scene(q);
      await startIn(q, later.season, 1);
      const closed = await scene(q, { open: false });
      await run(q);
      for (const s of [later, closed]) {
        expect((await player(q, s.team.teamId, s.n.quiet)).archived_at).toBeNull();
        expect(await audit(q, s.team.teamId)).toEqual([]);
      }
      const ts = await q('select signups_open from public.team_seasons where id = $1', [later.teamSeasonId]);
      expect(ts.rows[0].signups_open).toBe(true);
    });
  });

  it("rolls back only the team that fails, and still closes the others' (CodeRabbit on #1614)", async () => {
    await withTxn(async ({ q }) => {
      const broken = await scene(q);
      const fine = await scene(q);
      // The plan fails for one team, for this transaction only.
      await q('alter function public.signup_promotion_plan(integer, text) rename to signup_promotion_plan_real');
      await q(`create function public.signup_promotion_plan(p_team_id integer, p_season text) returns jsonb
               language plpgsql set search_path = public as $$
               begin
                 if p_team_id = ${Number(broken.team.teamId)} then
                   raise exception 'forced failure';
                 end if;
                 return public.signup_promotion_plan_real(p_team_id, p_season);
               end $$`);
      await run(q);

      expect((await player(q, broken.team.teamId, broken.n.quiet)).archived_at).toBeNull();
      expect(await audit(q, broken.team.teamId)).toEqual([]);
      const open = await q('select signups_open from public.team_seasons where id = $1', [broken.teamSeasonId]);
      expect(open.rows[0].signups_open).toBe(true);

      expect((await player(q, fine.team.teamId, fine.n.quiet)).archived_at).toBeInstanceOf(Date);
      const closed = await q('select signups_open from public.team_seasons where id = $1', [fine.teamSeasonId]);
      expect(closed.rows[0].signups_open).toBe(false);
    });
  });

  it('closes a season starting today', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      await startIn(q, s.season, 0);
      await run(q);
      const ts = await q('select signups_open from public.team_seasons where id = $1', [s.teamSeasonId]);
      expect(ts.rows[0].signups_open).toBe(false);
    });
  });

  it('brings an archived signer who is still in the guild back as a raider', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      const back = await seedMember(q, { teamId: s.team.teamId });
      await q(`update public.team_members set archived_at = now(), role = 'officer' where id = $1`, [back.memberId]);
      // Still on another of the guild's teams (#2366).
      const other = await seedTeam(q);
      await q('insert into public.team_members (team_id, discord_id, role) values ($1, $2, $3)', [
        other.teamId,
        back.discordId,
        'raider'
      ]);
      const nameRealm = name('Back');
      await declared(q, s.team.teamId, s.season, back.memberId, nameRealm);
      await run(q);

      const m = await q('select archived_at, role from public.team_members where id = $1', [back.memberId]);
      expect(m.rows[0]).toEqual({ archived_at: null, role: 'raider' });
      const added = await player(q, s.team.teamId, nameRealm);
      expect(added.archived_at).toBeNull();
      const rows = await audit(q, s.team.teamId);
      expect(rows.find((r) => r.action === 'team_member_restored')).toMatchObject({
        automatic: true,
        target_id: back.memberId
      });
      expect(rows.find((r) => r.action === 'Player Added' && r.target_id === added.id).detail).toMatch(
        /membership restored$/
      );
    });
  });

  // #2366: signed up before the check shipped, or removed since.
  it('puts nobody from outside the guild on the roster, and tells the officers they are waiting', async () => {
    await withTxn(async ({ q }) => {
      const s = await scene(q);
      const t = s.team.teamId;
      await officerChannel(q, t);
      const removed = await seedMember(q, { teamId: t });
      const strangerUid = randomUUID();
      await insertDiscordUser(q, strangerUid, `stranger-${strangerUid}`);
      const n = { removed: name('ARemoved'), stranger: name('BStranger') };
      await declared(q, t, s.season, removed.memberId, n.removed);
      await q('update public.team_members set archived_at = now() where id = $1', [removed.memberId]);
      await q(
        `insert into public.season_signups (team_id, season, auth_user_id, signup_name_realm, class_spec_id, status)
         values ($1, $2, $3, $4, 1, 'approved')`,
        [t, s.season, strangerUid, n.stranger]
      );
      await run(q);

      expect(await player(q, t, n.removed)).toBeUndefined();
      expect(await player(q, t, n.stranger)).toBeUndefined();
      const m = await q('select archived_at from public.team_members where id = $1', [removed.memberId]);
      expect(m.rows[0].archived_at).toBeInstanceOf(Date);
      const waiting = (await notices(q, t)).rows[0].payload.waiting;
      expect(waiting.filter((w) => w.reason === 'not_in_guild')).toEqual([
        { name: n.removed, reason: 'not_in_guild' },
        { name: n.stranger, reason: 'not_in_guild' }
      ]);
      // Everyone else's signup still went through.
      expect((await player(q, t, s.n.next)).archived_at).toBeNull();
    });
  });

  // The whole way in the fresh-agent review of PR #2404 found.
  it("a raider naming a stranger's character does not let the stranger in", async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const t = s.team.teamId;
      const uid = randomUUID();
      await insertDiscordUser(q, uid, `stranger-${uid}`);
      const stranger = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
      const theirs = name('Theirs');
      await saveCharacter(q, stranger, theirs);
      const guildmate = (await seedTeam(q)).raider;
      await asUser(guildmate.uid, "select public.submit_season_signup($1, $2, 'Mage', 'Frost', p_season => $3)", [
        t,
        theirs,
        s.season
      ]);
      await run(q);
      expect(await player(q, t, theirs)).toBeUndefined();
      const { rows } = await q('select public.person_guild_ids($1) as ids', [stranger]);
      expect(rows[0].ids).toEqual([]);
    });
  });

  it('nobody can call it from the site', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const s = await scene(q);
      const other = await seedTeam(q);
      for (const call of [
        () => asAnon('select public.close_started_season_signups()'),
        () => asUser(s.team.leader.uid, 'select public.close_started_season_signups()'),
        () => asUser(s.team.raider.uid, 'select public.close_started_season_signups()'),
        () => asUser(other.officer.uid, 'select public.close_started_season_signups()'),
        () => asUser(SITE_ADMIN, 'select public.close_started_season_signups()')
      ]) {
        await expect(call()).rejects.toThrow(/permission denied/);
      }
    });
  });

  it('is scheduled hourly', async () => {
    await withTxn(async ({ q }) => {
      const job = await q("select schedule, command from cron.job where jobname = 'close-started-season-signups'");
      expect(job.rows).toEqual([
        { schedule: '20 * * * *', command: ' select public.close_started_season_signups(); ' }
      ]);
    });
  });
});
