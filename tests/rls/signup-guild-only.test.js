// Only people in the guild can sign up for a season (#2366). A signup goes on
// the roster at season start with nobody approving it, and a place on a team
// opens the guild's data (#1699). Both ways in ask the same question, so each
// case runs against both. What season start does with a signup from someone
// outside is in season-start-signups-close.test.js and signup-promotion.test.js.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, seedTeam, seedMember, insertDiscordUser } from './helpers.js';

afterAll(() => pool.end());

const REFUSED = /You need to be in the guild to sign up\. Ask an officer for the team's invite link\./;

async function openTeam(q) {
  const team = await seedTeam(q);
  const season = `guild-only-${randomUUID().slice(0, 8)}`;
  await q('insert into public.seasons (code, display_name) values ($1, $1)', [season]);
  await q('insert into public.team_seasons (team_id, season_code, signups_open) values ($1, $2, true)', [
    team.teamId,
    season
  ]);
  return { ...team, season };
}

// An account with a person and no place anywhere.
async function stranger(q) {
  const uid = randomUUID();
  await insertDiscordUser(q, uid, `stranger-${uid}`);
  return uid;
}

const personOf = async (q, uid) => (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;

const WAYS = {
  async declare_season_signup(q, asUser, uid, team, offSpecs = null) {
    const person = await personOf(q, uid);
    const name = `Signer${randomUUID().slice(0, 6)}`;
    const { rows } = await q(
      `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, spec_name, level)
       values ($1, $2, $3, 'Illidan', 'illidan', 'Mage', 'Frost', 90) returning id`,
      [person, Math.floor(Math.random() * 1e9), name]
    );
    return asUser(uid, 'select public.declare_season_signup($1, $2, $3, 1, $4) as id', [
      team.teamId,
      team.season,
      rows[0].id,
      offSpecs
    ]);
  },
  async submit_season_signup(q, asUser, uid, team) {
    return asUser(uid, "select public.submit_season_signup($1, $2, 'Mage', 'Frost', p_season => $3) as id", [
      team.teamId,
      `Signer${randomUUID().slice(0, 6)}-Illidan`,
      team.season
    ]);
  }
};

describe.each(Object.keys(WAYS))('%s() asks whether the caller is in the guild', (way) => {
  const signUp = WAYS[way];
  const refused = async (q, asUser, uid, team) => {
    await expect(signUp(q, asUser, uid, team)).rejects.toThrow(REFUSED);
    const { rows } = await q('select count(*)::int as n from public.season_signups where team_id = $1', [team.teamId]);
    expect(rows[0].n).toBe(0);
  };
  const accepted = async (q, asUser, uid, team) =>
    expect((await signUp(q, asUser, uid, team)).rows[0].id).toEqual(expect.any(Number));

  it('refuses someone who was never in it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      await refused(q, asUser, await stranger(q), team);
    });
  });

  it('refuses a raider who was removed and is on no other team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      await q('update public.team_members set archived_at = now() where id = $1', [team.raider.memberId]);
      await refused(q, asUser, team.raider.uid, team);
    });
  });

  it("refuses a raider on another guild's team", async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      const other = await seedTeam(q);
      const key = `g${randomUUID().slice(0, 8)}`;
      const { rows } = await q('insert into public.guilds (name, url_key) values ($1, $1) returning id', [key]);
      await q('update public.teams set guild_id = $1 where id = $2', [rows[0].id, other.teamId]);
      await refused(q, asUser, other.raider.uid, team);
    });
  });

  it('takes a raider on the team, and one on another team in the guild', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      const other = await seedTeam(q);
      await accepted(q, asUser, team.raider.uid, team);
      await accepted(q, asUser, other.raider.uid, team);
    });
  });

  it('takes a raider removed from this team who is still on another', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      const other = await seedTeam(q);
      const both = await seedMember(q, { teamId: team.teamId });
      await q("insert into public.team_members (team_id, discord_id, role) values ($1, $2, 'raider')", [
        other.teamId,
        both.discordId
      ]);
      await q('update public.team_members set archived_at = now() where id = $1', [both.memberId]);
      await accepted(q, asUser, both.uid, team);
    });
  });

  it('takes someone with a guild job and no team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await openTeam(q);
      const uid = await stranger(q);
      await q(
        `insert into public.guild_grants (person_id, guild_id, grant_type)
         values ($1, (select guild_id from public.teams where id = $2), 'boe_manager')`,
        [await personOf(q, uid), team.teamId]
      );
      await accepted(q, asUser, uid, team);
    });
  });
});

it('a raider on another team in the guild can change their signup', async () => {
  await withTxn(async ({ q, asUser }) => {
    const team = await openTeam(q);
    const { raider } = await seedTeam(q);
    const first = await WAYS.declare_season_signup(q, asUser, raider.uid, team);
    const second = await WAYS.declare_season_signup(q, asUser, raider.uid, team, 'Fire');
    expect(second.rows[0].id).toBe(first.rows[0].id);
    const { rows } = await q('select off_specs from public.season_signups where id = $1', [first.rows[0].id]);
    expect(rows).toEqual([{ off_specs: 'Fire' }]);
  });
});
