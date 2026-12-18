// #2001: We Go Forever, a WoW: Forever team with an open roster run by the
// guild's Admins (20261205112655_we_go_forever_team.sql). Each test runs in
// one rolled-back transaction.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, RAIDER_T1, OFFICER_T1, insertDiscordUser, seedMember, seedPlayer } from './helpers.js';

afterAll(() => pool.end());

const foreverTeam = async (q) => (await q("select * from public.teams where slug = 'forever'")).rows[0];
const personOf = async (q, uid) => (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;

// What battlenet-characters saves for a Forever character (#2000).
async function foreverChar(
  q,
  uid,
  { name = 'Katorri', surname = 'Lothian', ruleset = 'Normal', game = 'forever' } = {}
) {
  const blizzardId = Math.floor(Math.random() * 1e9);
  const fields =
    game === 'forever'
      ? { realm: null, realmSlug: null, surname, ruleset }
      : { realm: 'Stormrage', realmSlug: 'stormrage', surname: null, ruleset: null };
  const { rows } = await q(
    `insert into public.characters (person_id, blizzard_id, game, name, realm, realm_slug, surname, ruleset, class_name, spec_name, level)
     values ($1, $2, $3, $4, $5, $6, $7, $8, 'Warlock', null, 60) returning id`,
    [await personOf(q, uid), blizzardId, game, name, fields.realm, fields.realmSlug, fields.surname, fields.ruleset]
  );
  return { blizzardId, characterId: rows[0].id };
}

const join = (asUser, uid, teamId, blizzardId) =>
  asUser(uid, 'select public.team_open_roster_join($1, $2) as outcome', [teamId, blizzardId]);

describe('We Go Forever (#2001)', () => {
  it('is made by the migration: Forever, Normal, open roster, attendance off, listed at /t/forever', async () => {
    await withTxn(async ({ q }) => {
      const t = await foreverTeam(q);
      expect(t).toMatchObject({
        name: 'We Go Forever',
        game: 'forever',
        ruleset: 'Normal',
        ingame_guild_name: 'We Go Forever',
        open_roster: true,
        unlisted: false
      });
      // Loot and attendance off, as switches since #2021.
      const settings = await q("select config -> 'features' as f from public.team_settings where team_id = $1", [t.id]);
      expect(settings.rows).toEqual([{ f: { loot: false, attendance: false } }]);
      // Every other team stays retail and closed.
      const { rows } = await q("select distinct game, open_roster from public.teams where slug <> 'forever'");
      expect(rows).toEqual([{ game: 'retail', open_roster: false }]);
    });
  });

  it('lets anyone in the guild add themselves with a Normal Forever character, as a raider, not on trial', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverTeam(q);
      const { blizzardId } = await foreverChar(q, RAIDER_T1);
      expect((await join(asUser, RAIDER_T1, t.id, blizzardId)).rows[0].outcome).toBe('joined');
      const { rows } = await q(
        `select p.name_realm, p.is_trial, tm.role
           from public.players p join public.team_members tm on tm.id = p.team_member_id
          where p.team_id = $1 and tm.person_id = $2`,
        [t.id, await personOf(q, RAIDER_T1)]
      );
      expect(rows).toEqual([{ name_realm: 'Katorri Lothian', is_trial: false, role: 'raider' }]);
      const names = await q(
        `select n.label from public.names n join public.team_members tm on tm.id = n.team_member_id
          where tm.team_id = $1 and tm.person_id = $2`,
        [t.id, await personOf(q, RAIDER_T1)]
      );
      expect(names.rows).toEqual([{ label: 'Katorri Lothian' }]); // #2201
      const audit = await q(
        "select detail from public.audit_log where team_id = $1 and action = 'Joined Open Roster'",
        [t.id]
      );
      expect(audit.rows).toEqual([{ detail: 'Katorri Lothian' }]);
      // Joining again changes nothing.
      expect((await join(asUser, RAIDER_T1, t.id, blizzardId)).rows[0].outcome).toBe('joined');
      expect((await q('select 1 from public.players where team_id = $1', [t.id])).rowCount).toBe(1);
    });
  });

  it('refuses a retail character, another ruleset, and a character on someone else’s account', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverTeam(q);
      const retail = await foreverChar(q, RAIDER_T1, { name: 'Retailer', game: 'retail' });
      await expect(join(asUser, RAIDER_T1, t.id, retail.blizzardId)).rejects.toThrow(/not on your account/);
      const pvp = await foreverChar(q, RAIDER_T1, { name: 'Ganker', ruleset: 'PvP' });
      await expect(join(asUser, RAIDER_T1, t.id, pvp.blizzardId)).rejects.toThrow(/plays on Normal servers/);
      const officers = await foreverChar(q, OFFICER_T1, { name: 'Notmine' });
      await expect(join(asUser, RAIDER_T1, t.id, officers.blizzardId)).rejects.toThrow(/not on your account/);
      expect((await q('select 1 from public.players where team_id = $1', [t.id])).rowCount).toBe(0);
    });
  });

  it('refuses someone not in the guild, a signed-out caller, and a team without an open roster', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const t = await foreverTeam(q);
      const stranger = randomUUID();
      await insertDiscordUser(q, stranger, `stranger-${stranger}`);
      const { blizzardId } = await foreverChar(q, stranger);
      await expect(join(asUser, stranger, t.id, blizzardId)).rejects.toThrow(/Only members of this guild/);
      await expect(asAnon('select public.team_open_roster_join($1, $2)', [t.id, blizzardId])).rejects.toThrow();
      const mine = await foreverChar(q, RAIDER_T1, { name: 'Other' });
      await expect(join(asUser, RAIDER_T1, 1, mine.blizzardId)).rejects.toThrow(/does not take sign-ups/);
    });
  });

  it("gives the guild's Admins the team's Officer permissions there, and nowhere they are not a member", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const t = await foreverTeam(q);
      // A person with a guild Admin rank and no team at all.
      const admin = randomUUID();
      await insertDiscordUser(q, admin, `admin-${admin}`);
      await q(
        `insert into public.guild_ranks (guild_id, person_id, rank) values ($1, $2, 'admin')
         on conflict do nothing`,
        [t.guild_id, await personOf(q, admin)]
      );
      await q(
        `insert into public.guild_rank_permissions (guild_id, rank, permission)
         values ($1, 'admin', 'rename_archive_teams') on conflict do nothing`,
        [t.guild_id]
      );
      const perm = (
        await q(
          "select permission from public.team_rank_permissions where team_id = $1 and rank = 'officer' order by permission limit 1",
          [t.id]
        )
      ).rows[0].permission;
      const has = async (teamId) =>
        (await asUser(admin, 'select public.has_team_permission($1, $2) as ok', [teamId, perm])).rows[0].ok;
      expect(await has(t.id)).toBe(true);
      expect(await has(1)).toBe(false);
      // An ordinary member of the guild gets nothing on it.
      expect(
        (await asUser(RAIDER_T1, 'select public.has_team_permission($1, $2) as ok', [t.id, perm])).rows[0].ok
      ).toBe(false);
      // Signed out, the check itself is refused.
      await expect(asAnon('select public.has_team_permission($1, $2)', [t.id, perm])).rejects.toThrow();
    });
  });

  it('writes or changes no attendance for a team with attendance off, and still does for the rest', async () => {
    await withTxn(async ({ q }) => {
      const t = await foreverTeam(q);
      const forever = await seedPlayer(q, { teamId: t.id });
      const retail = await seedPlayer(q, { teamId: 1 });
      await q(
        `insert into public.attendance (team_id, player_id, raid_date, status)
         values ($1, $2, '2026-12-01', 'Present'), (1, $3, '2026-12-01', 'Present')`,
        [t.id, forever, retail]
      );
      const { rows } = await q('select team_id from public.attendance where player_id in ($1, $2)', [forever, retail]);
      expect(rows).toEqual([{ team_id: 1 }]);
      // A row from before it was turned off stays as it was.
      const turn = (on) =>
        q(
          "update public.team_settings set config = jsonb_set(config, '{features,attendance}', $2) where team_id = $1",
          [t.id, JSON.stringify(on)]
        );
      await turn(true);
      await q(
        "insert into public.attendance (team_id, player_id, raid_date, status) values ($1, $2, '2026-11-24', 'Present')",
        [t.id, forever]
      );
      await turn(false);
      await q("update public.attendance set status = 'Absent' where player_id = $1", [forever]);
      const kept = await q('select status from public.attendance where player_id = $1', [forever]);
      expect(kept.rows).toEqual([{ status: 'Present' }]);
      // Moving it to another of the raider's characters (a main swap, #2021) still goes through.
      const other = await seedPlayer(q, { teamId: t.id });
      await q('update public.attendance set player_id = $2 where player_id = $1', [forever, other]);
      const moved = await q('select status from public.attendance where player_id = $1', [other]);
      expect(moved.rows).toEqual([{ status: 'Present' }]);
    });
  });

  it("holds a lineup pick to a character of the team's own game", async () => {
    await withTxn(async ({ q }) => {
      const member = await seedMember(q, { teamId: 1 });
      const playerId = await seedPlayer(q, { teamId: 1, memberId: member.memberId });
      // A retail character of theirs is still taken.
      const retail = await foreverChar(q, member.uid, { name: 'Main', game: 'retail' });
      await q('select public.check_lineup_picks(1, $1, $2)', [
        [playerId],
        JSON.stringify([{ player_id: playerId, character_id: retail.characterId }])
      ]);
      const { characterId } = await foreverChar(q, member.uid, { name: 'Alt' });
      await expect(
        q('select public.check_lineup_picks(1, $1, $2)', [
          [playerId],
          JSON.stringify([{ player_id: playerId, character_id: characterId }])
        ])
      ).rejects.toThrow(/isn't one of/);
    });
  });

  it('refuses someone whose only tie to the guild is a leftover Member rank', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverTeam(q);
      const former = randomUUID();
      await insertDiscordUser(q, former, `former-${former}`);
      await q("insert into public.guild_ranks (guild_id, person_id, rank) values ($1, $2, 'member')", [
        t.guild_id,
        await personOf(q, former)
      ]);
      const { blizzardId } = await foreverChar(q, former);
      await expect(join(asUser, former, t.id, blizzardId)).rejects.toThrow(/Only members of this guild/);
    });
  });

  it('takes an unclaimed trial row of the same character off trial', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverTeam(q);
      await q("insert into public.players (team_id, name_realm, is_trial) values ($1, 'Katorri Lothian', true)", [
        t.id
      ]);
      const { blizzardId } = await foreverChar(q, RAIDER_T1);
      await join(asUser, RAIDER_T1, t.id, blizzardId);
      const { rows } = await q(
        "select is_trial from public.players where team_id = $1 and name_realm = 'Katorri Lothian'",
        [t.id]
      );
      expect(rows).toEqual([{ is_trial: false }]);
    });
  });

  it('refuses an invite link to the team, and still takes one to a retail team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverTeam(q);
      await q("insert into public.team_invite_links (team_id, code) values ($1, 'forever-link'), (1, 'phoenix-link')", [
        t.id
      ]);
      const stranger = randomUUID();
      await insertDiscordUser(q, stranger, `linked-${stranger}`);
      await expect(asUser(stranger, "select public.team_invite_link_join('forever-link', null)")).rejects.toThrow(
        /joined from its own page/
      );
      const ok = await asUser(stranger, "select public.team_invite_link_join('phoenix-link', null) as outcome");
      expect(ok.rows[0].outcome).toBe('joined');
    });
  });
});
