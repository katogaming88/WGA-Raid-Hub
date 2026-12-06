// #2022: a guild Admin running an open-roster team they aren't on (We Go
// Forever) saves its officer bios and reads its boss setups
// (20261205180017_admin_runs_open_roster_team.sql). The team's officers,
// raiders, other teams and signed-out callers are pinned in
// write-policies.test.js and team-plan-boss-setups.test.js. Each test runs in
// one rolled-back transaction.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, insertDiscordUser } from './helpers.js';

afterAll(() => pool.end());

const FOREVER_OFFICER = '00000000-0000-0000-0000-000000000017';
const FOREVER_RAIDER = '00000000-0000-0000-0000-000000000019';

// A person with the guild's Admin rank and no team at all.
async function guildAdmin(q) {
  const team = (await q("select id, guild_id from public.teams where slug = 'forever'")).rows[0];
  const uid = randomUUID();
  await insertDiscordUser(q, uid, `admin-${uid}`);
  await q(
    `insert into public.guild_ranks (guild_id, person_id, rank)
     select $1, id, 'admin' from public.people where auth_user_id = $2
     on conflict do nothing`,
    [team.guild_id, uid]
  );
  return { uid, teamId: team.id };
}

const bios = (who, teamId) => (as) =>
  as(who, 'select public.set_team_officer_bios($1, \'[{"name":"Kat"}]\'::jsonb) as r', [teamId]);

describe('a guild Admin running We Go Forever (#2022)', () => {
  it("saves the team's officer bios, the audit log naming them, and no other team's", async () => {
    await withTxn(async ({ q, asUser }) => {
      const { uid, teamId } = await guildAdmin(q);
      const { rows } = await bios(uid, teamId)(asUser);
      expect(rows[0].r.teamOfficerBios).toEqual([{ name: 'Kat' }]);
      const audit = await q(
        "select actor_id::text from public.audit_log where team_id = $1 and action = 'Team Officer Bios Saved'",
        [teamId]
      );
      expect(audit.rows).toEqual([{ actor_id: uid }]);
      await expect(bios(uid, 1)(asUser)).rejects.toThrow(/Not authorized/);
    });
  });

  it("keeps the team's own officer able to save them, and its raider and a signed-out caller not", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const { teamId } = await guildAdmin(q);
      const saved = async () =>
        (await q("select config -> 'teamOfficerBios' as b from public.team_settings where team_id = $1", [teamId]))
          .rows[0].b;
      expect((await bios(FOREVER_OFFICER, teamId)(asUser)).rows[0].r.teamOfficerBios).toEqual([{ name: 'Kat' }]);
      expect(await saved()).toEqual([{ name: 'Kat' }]);
      await q("update public.team_settings set config = config - 'teamOfficerBios' where team_id = $1", [teamId]);
      await expect(bios(FOREVER_RAIDER, teamId)(asUser)).rejects.toThrow(/Not authorized/);
      await expect(
        asAnon('select public.set_team_officer_bios($1, \'[{"name":"Kat"}]\'::jsonb)', [teamId])
      ).rejects.toThrow(/permission denied/);
      expect(await saved()).toBeNull();
    });
  });

  it("reads the team's boss setups, and still none for a team they don't run", async () => {
    await withTxn(async ({ q, asUser }) => {
      const { uid, teamId } = await guildAdmin(q);
      await q('update public.teams set team_plan = true where id = $1', [teamId]);
      const { rows } = await asUser(uid, 'select public.team_boss_setups($1) as r', [teamId]);
      expect(rows[0].r.team_plan).toBe(true);
      await expect(asUser(uid, 'select public.team_boss_setups(1)')).rejects.toThrow(/Not authorized/);
    });
  });
});
