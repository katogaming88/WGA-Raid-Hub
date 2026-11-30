// #1500: removing someone asks whether they're welcome back. The answer sits
// on the person for the whole guild, read only by officers, and a No locks
// Re-add until an officer lifts it. Whoever was an officer when marked No
// keeps a record only a guild officer clears.
import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { withTxn, insertDiscordUser, grantGuild, seedTeam, seedPlayer, RLS_DENIED } from './helpers.js';

const archive = (asUser, uid, teamId, memberId, welcomeBack = true, whyNot = null) =>
  asUser(uid, 'select public.archive_team_member($1, $2, $3, $4, $5, $6)', [
    teamId,
    memberId,
    'drama',
    'Walked out mid-progression',
    welcomeBack,
    whyNot
  ]);

const marks = async (asUser, uid, teamId) =>
  (await asUser(uid, 'select * from public.team_welcome_back($1)', [teamId])).rows;

// The same person on a second team: same Discord id, so the same people row.
const alsoOn = async (q, teamId, discordId, role = 'raider') =>
  (
    await q('insert into public.team_members (team_id, discord_id, role) values ($1, $2, $3) returning id', [
      teamId,
      discordId,
      role
    ])
  ).rows[0].id;

const auditActions = async (q, memberId) =>
  (
    await q("select action from public.audit_log where target_type = 'team_members' and target_id = $1 order by id", [
      memberId
    ])
  ).rows.map((r) => r.action);

describe('welcome back (#1500)', () => {
  it('a Yes writes no mark', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await archive(asUser, team.officer.uid, team.teamId, team.raider.memberId);
      expect(await marks(asUser, team.officer.uid, team.teamId)).toEqual([]);
    });
  });

  it('a No needs a why-not', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await expect(archive(asUser, team.officer.uid, team.teamId, team.raider.memberId, false, '  ')).rejects.toThrow(
        /why they are not welcome back/
      );
    });
  });

  it('a No is on the person: officers of another team in the guild see it, raiders do not', async () => {
    await withTxn(async ({ q, asUser }) => {
      const teamA = await seedTeam(q);
      const teamB = await seedTeam(q);
      const onB = await alsoOn(q, teamB.teamId, teamA.raider.discordId);

      await archive(asUser, teamA.officer.uid, teamA.teamId, teamA.raider.memberId, false, 'Left mid-prog');

      const seen = await marks(asUser, teamB.officer.uid, teamB.teamId);
      expect(seen).toHaveLength(1);
      expect(seen[0]).toMatchObject({
        team_member_id: onB,
        welcome_back: false,
        why_not: 'Left mid-prog',
        officer_record: false
      });
      expect(await auditActions(q, teamA.raider.memberId)).toContain('Not Welcome Back');

      await expect(marks(asUser, teamB.raider.uid, teamB.teamId)).rejects.toThrow(/Not authorized/);
      await expect(asUser(teamB.raider.uid, 'select * from public.welcome_back')).rejects.toMatchObject({
        code: RLS_DENIED
      });
    });
  });

  it('Re-add is refused while marked No, and works once an officer lifts it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const playerId = await seedPlayer(q, { memberId: team.raider.memberId, nameRealm: 'Dodgey-Illidan' });
      await archive(asUser, team.officer.uid, team.teamId, team.raider.memberId, false, 'Drama');

      await expect(asUser(team.officer.uid, 'select public.restore_player($1)', [playerId])).rejects.toThrow(
        /not welcome back/
      );

      await asUser(team.officer.uid, 'select public.set_welcome_back($1, $2, $3)', [
        team.teamId,
        team.raider.memberId,
        'Back on probation, watch attendance'
      ]);
      const [mark] = await marks(asUser, team.officer.uid, team.teamId);
      expect(mark).toMatchObject({ welcome_back: true, watch_note: 'Back on probation, watch attendance' });
      expect(await auditActions(q, team.raider.memberId)).toContain('Welcome Back');

      await asUser(team.officer.uid, 'select public.restore_player($1)', [playerId]);
    });
  });

  it('a raider cannot lift a No', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await archive(asUser, team.officer.uid, team.teamId, team.raider.memberId, false, 'Drama');
      await expect(
        asUser(team.raider.uid, 'select public.set_welcome_back($1, $2)', [team.teamId, team.raider.memberId])
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('an officer marked No keeps an officer record past a flip to Yes; only a guild officer clears it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await archive(asUser, team.leader.uid, team.teamId, team.officer.memberId, false, 'Leaked the roster');
      await asUser(team.leader.uid, 'select public.set_welcome_back($1, $2)', [team.teamId, team.officer.memberId]);

      const [mark] = await marks(asUser, team.leader.uid, team.teamId);
      expect(mark).toMatchObject({ welcome_back: true, officer_record: true });

      await expect(
        asUser(team.leader.uid, 'select public.clear_officer_record($1, $2)', [team.teamId, team.officer.memberId])
      ).rejects.toThrow(/Only a guild officer/);

      const guildOfficer = randomUUID();
      const discordId = `fixture-${randomUUID()}`;
      await insertDiscordUser(q, guildOfficer, discordId);
      await grantGuild(q, discordId, 'guild_officer');
      await asUser(guildOfficer, 'select public.clear_officer_record($1, $2)', [team.teamId, team.officer.memberId]);

      const [cleared] = await marks(asUser, team.leader.uid, team.teamId);
      expect(cleared.officer_record).toBe(false);
      expect(await auditActions(q, team.officer.memberId)).toContain('Officer Record Cleared');
    });
  });
});

describe('the guild-wide list (#1500)', () => {
  it('an officer on a team the person was never on sees them; a raider cannot', async () => {
    await withTxn(async ({ q, asUser }) => {
      const teamA = await seedTeam(q);
      const teamB = await seedTeam(q);
      await archive(asUser, teamA.officer.uid, teamA.teamId, teamA.raider.memberId, false, 'Left mid-prog');

      const { rows } = await asUser(teamB.officer.uid, 'select * from public.guild_welcome_back($1)', [teamB.teamId]);
      const row = rows.find((r) => r.why_not === 'Left mid-prog');
      expect(row).toMatchObject({ welcome_back: false });
      expect(row.teams).toContain('Fixture');

      await expect(
        asUser(teamB.raider.uid, 'select * from public.guild_welcome_back($1)', [teamB.teamId])
      ).rejects.toThrow(/Not authorized/);
    });
  });
});

describe('who can call the welcome-back functions (#1500)', () => {
  it('signed out, every one is refused', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const team = await seedTeam(q);
      for (const call of [
        ['select * from public.team_welcome_back($1)', [team.teamId]],
        ['select * from public.guild_welcome_back($1)', [team.teamId]],
        ['select public.set_welcome_back($1, $2)', [team.teamId, team.raider.memberId]],
        ['select public.clear_officer_record($1, $2)', [team.teamId, team.raider.memberId]]
      ]) {
        await expect(asAnon(...call)).rejects.toMatchObject({ code: RLS_DENIED });
      }
    });
  });

  it("an officer cannot lift or clear through another team's membership", async () => {
    await withTxn(async ({ q, asUser }) => {
      const teamA = await seedTeam(q);
      const teamB = await seedTeam(q);
      await archive(asUser, teamA.leader.uid, teamA.teamId, teamA.officer.memberId, false, 'Drama');
      await expect(
        asUser(teamB.officer.uid, 'select public.set_welcome_back($1, $2)', [teamB.teamId, teamA.officer.memberId])
      ).rejects.toThrow(/not on this team/);
      await expect(
        asUser(teamB.officer.uid, 'select public.set_welcome_back($1, $2)', [teamA.teamId, teamA.officer.memberId])
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('a site admin can read, lift and clear', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      await archive(asUser, team.leader.uid, team.teamId, team.officer.memberId, false, 'Drama');
      const admin = randomUUID();
      const discordId = `fixture-${randomUUID()}`;
      await insertDiscordUser(q, admin, discordId);
      await grantGuild(q, discordId, 'site_admin');
      expect(await marks(asUser, admin, team.teamId)).toHaveLength(1);
      await asUser(admin, 'select public.set_welcome_back($1, $2)', [team.teamId, team.officer.memberId]);
      await asUser(admin, 'select public.clear_officer_record($1, $2)', [team.teamId, team.officer.memberId]);
      const [mark] = await marks(asUser, admin, team.teamId);
      expect(mark).toMatchObject({ welcome_back: true, officer_record: false });
    });
  });
});
