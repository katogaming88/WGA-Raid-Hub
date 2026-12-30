// Behavior tests for claim_character() and the team_members self-read policy
// (#212), plus the on_auth_user_created trigger capture (#211 login link).
// Lives in the RLS suite because it needs the live local stack: the function
// is SECURITY DEFINER, its authorization is RLS-shaped, and the trigger fires
// on auth.users.
//
// Each test runs in one rolled-back transaction (helpers.js withTxn): fixture
// writes happen as postgres (bypasses RLS), the claim happens as the
// impersonated caller, and assertions happen back as postgres. A savepoint
// wraps each impersonated call so an expected raise does not abort the whole
// transaction (and does not mask the real error when the role reset runs
// inside an aborted transaction).
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn,
  insertDiscordUser,
  grantGuild,
  seedPlayer,
  seedMember,
  seedTeam,
  OFFICER_T1,
  RAIDER_T1,
  TEAM_LEADER_T1
} from './helpers.js';

// Seeded rows this file leans on (supabase/seed.sql): team_members 3 is the
// team 1 raider (auth_user_id = RAIDER_T1), 1 is the team 1 officer, 4 is the
// hellfire (team 2) officer. Every character a case claims is one it minted
// unlinked on that team (#1123), so no case writes a seeded players row.

const claim = (asUser, uid, teamId, nameRealm) =>
  asUser(uid, 'select * from public.claim_character($1, $2)', [teamId, nameRealm]);

const linkOf = async (q, playerId) =>
  (await q('select team_member_id from public.players where id = $1', [playerId])).rows[0].team_member_id;

// An account and the Discord identity behind it, which is what fires the link
// trigger since #1135; callers pass a distinct uuid and Discord id per test.
const addAuthUser = (q, uid, providerId) => insertDiscordUser(q, uid, providerId);

describe('team_members self-read policy', () => {
  it('a raider sees exactly their own row', async () => {
    await withTxn(async ({ asUser }) => {
      const res = await asUser(RAIDER_T1, 'select id, team_id from public.team_members');
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].team_id).toBe(1);
    });
  });

  it("a raider does not see another team's members", async () => {
    await withTxn(async ({ asUser }) => {
      const res = await asUser(RAIDER_T1, 'select id from public.team_members where team_id = 2');
      expect(res.rows).toHaveLength(0);
    });
  });

  it('anon sees no team_members', async () => {
    await withTxn(async ({ asAnon }) => {
      const res = await asAnon('select id from public.team_members');
      expect(res.rows).toHaveLength(0);
    });
  });
});

describe('claim_character rejects invalid claims', () => {
  it('anon cannot execute the function', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(asAnon('select * from public.claim_character(1, $1)', ['Anonclaim-Illidan'])).rejects.toThrow();
    });
  });

  it('a character not on the roster is rejected', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(claim(asUser, RAIDER_T1, 1, 'Ghost-Illidan')).rejects.toThrow(/not found on roster/);
    });
  });

  it('an archived character is rejected', async () => {
    await withTxn(async ({ q, asUser }) => {
      await q(
        "insert into public.players (team_id, name_realm, class_spec_id, archived_at) values (1, 'Archived-Illidan', 1, now())"
      );
      await expect(claim(asUser, RAIDER_T1, 1, 'Archived-Illidan')).rejects.toThrow(/not found on roster/);
    });
  });

  it('an already-claimed character is rejected', async () => {
    await withTxn(async ({ q, asUser }) => {
      // Linked to the team 1 officer's row.
      await seedPlayer(q, { memberId: 1, nameRealm: 'Alreadyclaimed-Illidan' });
      await expect(claim(asUser, RAIDER_T1, 1, 'Alreadyclaimed-Illidan')).rejects.toThrow(/already claimed/);
    });
  });
});

describe('claim_character links a character to the caller', () => {
  it('someone in the guild but on no team gets a raider team_members row and the player link', async () => {
    await withTxn(async ({ q, asUser }) => {
      const uid = '00000000-0000-0000-0000-0000000000aa';
      await addAuthUser(q, uid, 'discord-brandnew');
      await grantGuild(q, 'discord-brandnew', 'boe_manager'); // in the guild, on no team
      const playerId = await seedPlayer(q, { teamId: 1, nameRealm: 'Brandnew-Illidan' });

      const res = await claim(asUser, uid, 1, 'Brandnew-Illidan');
      expect(res.rows[0].name_realm).toBe('Brandnew-Illidan');
      expect(res.rows[0].role).toBe('raider');

      const members = (await q('select * from public.team_members where auth_user_id = $1', [uid])).rows;
      expect(members).toHaveLength(1);
      expect(members[0].discord_id).toBe('discord-brandnew');
      expect(members[0].role).toBe('raider');
      expect(members[0].team_id).toBe(1);

      expect(await linkOf(q, playerId)).toBe(members[0].id);
    });
  });

  it('reuses an unlinked Discord-id row instead of inserting a duplicate', async () => {
    await withTxn(async ({ q, asUser }) => {
      const uid = '00000000-0000-0000-0000-0000000000bb';
      // Insert the auth user first so the login trigger runs before the
      // team_members row exists. That leaves the row unlinked, which is the
      // case claim_character's discord_id fallback covers -- a blind insert
      // here would violate team_members_team_id_discord_id_key.
      await addAuthUser(q, uid, 'discord-late');
      await q(
        "insert into public.team_members (team_id, discord_id, role, name_realm) values (1, 'discord-late', 'raider', 'Latecomer-Illidan')"
      );

      const playerId = await seedPlayer(q, { teamId: 1, nameRealm: 'Lateclaim-Illidan' });

      await claim(asUser, uid, 1, 'Lateclaim-Illidan');

      const rows = (await q("select id, auth_user_id from public.team_members where discord_id = 'discord-late'")).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0].auth_user_id).toBe(uid);
      expect(await linkOf(q, playerId)).toBe(rows[0].id);
    });
  });

  it('an existing member claiming a second character reuses their row (alts)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const playerId = await seedPlayer(q, { teamId: 1, nameRealm: 'Altclaim-Illidan' });
      const before = (await q('select count(*)::int as n from public.team_members')).rows[0].n;
      await claim(asUser, RAIDER_T1, 1, 'Altclaim-Illidan');
      const after = (await q('select count(*)::int as n from public.team_members')).rows[0].n;
      expect(after).toBe(before);

      const memberId = (await q('select id from public.team_members where auth_user_id = $1', [RAIDER_T1])).rows[0].id;
      expect(await linkOf(q, playerId)).toBe(memberId);
    });
  });
});

// #1117 put a guard on the discord_id fallback, which used to resolve the
// caller from raw_user_meta_data and so handed over a team_members row that
// already belonged to somebody. #1135 resolved the same fallback from
// auth.identities, which closes that route one step earlier: an account cannot
// present as a Discord id it does not hold, so it never reaches the guard.
//
// Both halves are worth a case. The first group is the forgery, which now goes
// nowhere. The second constructs the collision #1117's guard exists for, which
// after #1135 only legacy data can produce, and checks the guard still refuses.
describe('a forged Discord id in metadata reaches nobody else row', () => {
  const IMPOSTOR = '00000000-0000-0000-0000-0000000000c1';
  // team_members 4 is the hellfire officer (discord-officer-2), linked to user
  // 5; the character claimed on hellfire is minted per case.
  const OFFICER_DISCORD = 'discord-officer-2';
  const OFFICER_UID = '00000000-0000-0000-0000-000000000005';
  const IMPOSTOR_DISCORD = 'discord-impostor-claim';
  const HELLFIRE = 2;
  const TARGET = 'Forgedclaim-Illidan';
  const target = (q) => seedPlayer(q, { teamId: HELLFIRE, nameRealm: TARGET });

  // Metadata claiming the officer Discord id, over an identity row that says
  // otherwise. The metadata is exactly what the account itself can write.
  // In the guild on no team, since a stranger's claim is refused (#1699).
  const addImpostor = async (q) => {
    await insertDiscordUser(q, IMPOSTOR, IMPOSTOR_DISCORD, OFFICER_DISCORD);
    await grantGuild(q, IMPOSTOR_DISCORD, 'boe_manager');
  };

  it('leaves the officer row with its owner', async () => {
    await withTxn(async ({ q, asUser }) => {
      await target(q);
      await addImpostor(q);
      await claim(asUser, IMPOSTOR, HELLFIRE, TARGET);

      const row = (await q('select auth_user_id from public.team_members where id = 4')).rows[0];
      expect(row.auth_user_id).toBe(OFFICER_UID);
    });
  });

  it('gives the impostor a raider row on their own Discord id, not the officer role', async () => {
    await withTxn(async ({ q, asUser }) => {
      await target(q);
      await addImpostor(q);
      const res = await claim(asUser, IMPOSTOR, HELLFIRE, TARGET);
      expect(res.rows[0].role).toBe('raider');

      const rows = (await q('select discord_id, role from public.team_members where auth_user_id = $1', [IMPOSTOR]))
        .rows;
      expect(rows).toEqual([{ discord_id: IMPOSTOR_DISCORD, role: 'raider' }]);
    });
  });

  it('still lets the rightful owner claim on that team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const playerId = await target(q);
      const res = await claim(asUser, OFFICER_UID, HELLFIRE, TARGET);
      expect(res.rows[0].role).toBe('officer');
      expect(await linkOf(q, playerId)).toBe(4);
    });
  });
});

describe("a team_members row's account is always its person's (#942 step 3)", () => {
  const CALLER = '00000000-0000-0000-0000-0000000000c2';
  const OTHER = '00000000-0000-0000-0000-000000000005';
  const SHARED_DISCORD = 'discord-legacy-collision';
  const HELLFIRE = 2;
  const TARGET = 'Legacyclaim-Illidan';

  // Until step 3, claim_character refused a row carrying the caller's own
  // Discord id but linked to somebody else (#1117). That row can no longer be
  // written: whatever auth_user_id a write names, the row gets the account of
  // the person its Discord id belongs to.
  it('a row written with another account gets the Discord id owner instead, and the owner can claim', async () => {
    await withTxn(async ({ q, asUser }) => {
      const playerId = await seedPlayer(q, { teamId: HELLFIRE, nameRealm: TARGET });
      await insertDiscordUser(q, CALLER, SHARED_DISCORD);
      const memberId = (
        await q(
          `insert into public.team_members (team_id, discord_id, auth_user_id, role)
           values ($1, $2, $3, 'officer') returning id`,
          [HELLFIRE, SHARED_DISCORD, OTHER]
        )
      ).rows[0].id;
      expect(
        (await q('select auth_user_id from public.team_members where id = $1', [memberId])).rows[0].auth_user_id
      ).toBe(CALLER);

      await claim(asUser, CALLER, HELLFIRE, TARGET);
      expect(await linkOf(q, playerId)).toBe(memberId);
    });
  });

  it('a team leader cannot point a membership on their team at another account', async () => {
    await withTxn(async ({ q, asUser }) => {
      // A raider of team 1's own, so the leader's update hits a row this
      // transaction minted rather than the seeded raider's.
      const raider = await seedMember(q, { teamId: 1 });
      await asUser(TEAM_LEADER_T1, 'update public.team_members set auth_user_id = $1 where id = $2', [
        OTHER,
        raider.memberId
      ]);
      expect(
        (await q('select auth_user_id from public.team_members where id = $1', [raider.memberId])).rows[0].auth_user_id
      ).toBe(raider.uid);
    });
  });
});

describe("the name_realm backfill's matching rule links a player to the member with its name", () => {
  it('sets team_member_id where a team_members.name_realm matches a player', async () => {
    await withTxn(async ({ q }) => {
      // The migration's join (team, name_realm, unlinked) on a team of its
      // own: the statement here adds a team_id predicate, so this covers the
      // matching rule and not the one-time statement itself, which ran over
      // every unlinked player and would here take every seeded one the rest
      // of the suite is writing. The raider carries a name_realm and the
      // player with that name starts unlinked.
      const team = await seedTeam(q);
      await q('update public.team_members set name_realm = $1 where id = $2', [
        'Backfilled-Illidan',
        team.raider.memberId
      ]);
      const playerId = await seedPlayer(q, { teamId: team.teamId, nameRealm: 'Backfilled-Illidan' });
      expect(await linkOf(q, playerId)).toBeNull();

      await q(
        `update public.players p
            set team_member_id = tm.id
           from public.team_members tm
          where p.team_id = tm.team_id
            and p.name_realm = tm.name_realm
            and p.team_member_id is null
            and p.team_id = $1`,
        [team.teamId]
      );

      expect(await linkOf(q, playerId)).toBe(team.raider.memberId);
    });
  });
});

describe('on_auth_user_created backfills auth_user_id (trigger capture)', () => {
  it('links a team_members row by Discord provider_id on user insert', async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000cc';
      await q(
        "insert into public.team_members (team_id, discord_id, role, name_realm) values (1, 'discord-trig', 'raider', 'Trig-Illidan')"
      );
      await addAuthUser(q, uid, 'discord-trig');
      const member = (await q("select auth_user_id from public.team_members where discord_id = 'discord-trig'"))
        .rows[0];
      expect(member.auth_user_id).toBe(uid);
    });
  });

  it('links a site admin grant by Discord provider_id on user insert', async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000dd';
      await grantGuild(q, 'discord-admin-trig', 'site_admin');
      await addAuthUser(q, uid, 'discord-admin-trig');
      const admin = (await q("select auth_user_id from public.site_admins where discord_id = 'discord-admin-trig'"))
        .rows[0];
      expect(admin.auth_user_id).toBe(uid);
    });
  });
});

// #1401: an archived membership comes back only through an officer (decided on
// #1355, 2026-10-02), so a claim does not reopen it. The check is per team.
describe('claim_character and an archived membership (#1401)', () => {
  const ENDED = /Your membership on this team has ended\. Ask one of its officers to add you back\./;
  // A team of the case's own, its raider archived by its officer: the archive
  // writes the raider's characters, so it never touches a seeded row (#1123).
  const archivedTeam = async (q, asUser) => {
    const team = await seedTeam(q);
    await asUser(team.officer.uid, 'select public.archive_team_member($1, $2, $3, $4)', [
      team.teamId,
      team.raider.memberId,
      'moved_guilds',
      'Joined another guild'
    ]);
    return team;
  };

  it('refuses someone archived off the team, and links nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await archivedTeam(q, asUser);
      // An officer puts a character on the roster after the archive.
      const playerId = await seedPlayer(q, { teamId: team.teamId, nameRealm: 'Comeback-Illidan' });
      await expect(claim(asUser, team.raider.uid, team.teamId, 'Comeback-Illidan')).rejects.toThrow(ENDED);
      expect(await linkOf(q, playerId)).toBeNull();
      expect(
        (await q('select archived_at from public.team_members where id = $1', [team.raider.memberId])).rows[0]
          .archived_at
      ).not.toBeNull();
    });
  });

  it('still lets them claim on a team they were not archived off, while the guild has them', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await archivedTeam(q, asUser);
      const other = await seedTeam(q);
      await grantGuild(q, team.raider.discordId, 'boe_manager'); // in the guild, on no team
      const playerId = await seedPlayer(q, { teamId: other.teamId, nameRealm: 'Elsewhere-Illidan' });
      await claim(asUser, team.raider.uid, other.teamId, 'Elsewhere-Illidan');
      const member = (
        await q('select id, role, archived_at from public.team_members where team_id = $1 and auth_user_id = $2', [
          other.teamId,
          team.raider.uid
        ])
      ).rows[0];
      expect(member).toMatchObject({ role: 'raider', archived_at: null });
      expect(await linkOf(q, playerId)).toBe(member.id);
    });
  });

  // archive_team_member() locks the membership row before it reads which
  // characters to sweep. A claim that checked archived_at without holding the
  // row could link a character after an archive committed in that gap, leaving
  // it live on an archived membership, so the claim holds the row from its
  // check until it commits. Asked the way only that hold answers: the link's
  // foreign key takes a key share lock either way, which a no key update lock
  // does not conflict with, and a share lock does.
  it('holds the membership against an archive from its check until it commits', async () => {
    await withTxn(async (claiming) => {
      await seedPlayer(claiming.q, { teamId: 1, nameRealm: 'Racing-Illidan' });
      await claim(claiming.asUser, RAIDER_T1, 1, 'Racing-Illidan');
      await withTxn(async ({ q }) => {
        await expect(q('select 1 from public.team_members where id = 3 for no key update nowait')).rejects.toThrow(
          /could not obtain lock/
        );
      });
    });
  });
});

afterAll(() => pool.end());
