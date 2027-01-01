// A person's characters from Battle.net (#942 step 5, #1162): the characters
// table, and the two writes the battlenet-characters Edge Function makes with
// the service role. The function's own gate (the token belongs to the caller)
// is tested under tests/edge/battlenet-characters/.
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn,
  insertDiscordUser,
  seedTeam,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  SITE_ADMIN,
  GUILD_OFFICER
} from './helpers.js';

afterAll(() => pool.end());

// Invented here; no other file uses these ids.
const NEWBIE = '00000000-0000-0000-0000-0000000000d1';
const NEWBIE_DISCORD = 'discord-bnet-chars-1';
const BNET_ONLY = '00000000-0000-0000-0000-0000000000d2';

const personOf = async (q, uid) => (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;

const asService = async (q, text, params) => {
  await q('set local role service_role');
  try {
    return await q(text, params);
  } finally {
    await q('reset role');
  }
};

const link = (q, personId, characters) =>
  asService(q, 'select * from public.link_battlenet_roster_characters($1, $2::jsonb) order by player_id', [
    personId,
    JSON.stringify(characters)
  ]).then((r) => r.rows);

const save = (q, personId, characters) =>
  asService(q, 'select * from public.save_battlenet_characters($1, $2::jsonb)', [
    personId,
    JSON.stringify(characters)
  ]).then((r) => r.rows);

const newPlayer = (q, teamId, nameRealm, teamMemberId = null) =>
  q('insert into public.players (team_id, name_realm, team_member_id) values ($1, $2, $3) returning id', [
    teamId,
    nameRealm,
    teamMemberId
  ]).then((r) => r.rows[0].id);

const alt = (overrides = {}) => ({
  blizzard_id: 9001,
  name: 'Grihzy',
  realm: 'Illidan',
  realm_slug: 'illidan',
  class_name: 'Evoker',
  spec_name: 'Preservation',
  level: 90,
  item_level: 701,
  ...overrides
});

describe('link_battlenet_roster_characters()', () => {
  it('links an unclaimed roster character and makes the person a raider on that team', async () => {
    await withTxn(async ({ q }) => {
      await insertDiscordUser(q, NEWBIE, NEWBIE_DISCORD);
      const person = await personOf(q, NEWBIE);
      const playerId = await newPlayer(q, 2, 'Bnetfind-Area 52');

      const rows = await link(q, person, [{ name: 'Bnetfind', realm: 'Area 52' }]);
      expect(rows).toEqual([{ player_id: playerId, team_id: 2, name_realm: 'Bnetfind-Area 52', outcome: 'linked' }]);

      const member = (
        await q(
          'select tm.role, tm.person_id from public.players p join public.team_members tm on tm.id = p.team_member_id where p.id = $1',
          [playerId]
        )
      ).rows[0];
      expect(member).toEqual({ role: 'raider', person_id: person });
    });
  });

  it('matches on the name-realm key, so spacing and case do not matter', async () => {
    await withTxn(async ({ q }) => {
      await insertDiscordUser(q, NEWBIE, NEWBIE_DISCORD);
      const person = await personOf(q, NEWBIE);
      await newPlayer(q, 2, 'Bnetfind-Area52');

      const rows = await link(q, person, [{ name: 'BNETFIND', realm: 'Area 52' }]);
      expect(rows.map((r) => r.outcome)).toEqual(['linked']);
    });
  });

  it('reuses an existing membership on that team', async () => {
    await withTxn(async ({ q }) => {
      // RAIDER_T1 is team_members id 3 on team 1.
      const person = await personOf(q, RAIDER_T1);
      const playerId = await newPlayer(q, 1, 'Secondchar-Illidan');

      expect((await link(q, person, [{ name: 'Secondchar', realm: 'Illidan' }]))[0].outcome).toBe('linked');
      expect(
        (await q('select team_member_id from public.players where id = $1', [playerId])).rows[0].team_member_id
      ).toBe(3);
      expect(
        (await q('select count(*)::int n from public.team_members where person_id = $1', [person])).rows[0].n
      ).toBe(1);
    });
  });

  it("reports a character already the person's, and leaves someone else's claim alone", async () => {
    await withTxn(async ({ q }) => {
      const person = await personOf(q, RAIDER_T1);
      const mine = await newPlayer(q, 1, 'Minealready-Illidan', 3);
      // team_members id 1 is OFFICER_T1.
      const theirs = await newPlayer(q, 1, 'Theirsalready-Illidan', 1);

      const rows = await link(q, person, [
        { name: 'Minealready', realm: 'Illidan' },
        { name: 'Theirsalready', realm: 'Illidan' }
      ]);
      expect(rows).toEqual([
        { player_id: mine, team_id: 1, name_realm: 'Minealready-Illidan', outcome: 'already_yours' },
        { player_id: theirs, team_id: 1, name_realm: 'Theirsalready-Illidan', outcome: 'claimed_by_someone_else' }
      ]);
      expect(
        (await q('select team_member_id from public.players where id = $1', [theirs])).rows[0].team_member_id
      ).toBe(1);
    });
  });

  it('asks a person with no Discord linked to connect it, and links nothing', async () => {
    await withTxn(async ({ q }) => {
      await q('insert into auth.users (id) values ($1)', [BNET_ONLY]);
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
         values ('bnet-123', $1::uuid, jsonb_build_object('sub', $2::text), 'custom:battlenet', now(), now())`,
        [BNET_ONLY, BNET_ONLY]
      );
      const person = await personOf(q, BNET_ONLY);
      const playerId = await newPlayer(q, 2, 'Nodiscord-Illidan');

      expect((await link(q, person, [{ name: 'Nodiscord', realm: 'Illidan' }]))[0].outcome).toBe('needs_discord');
      expect(
        (await q('select team_member_id from public.players where id = $1', [playerId])).rows[0].team_member_id
      ).toBeNull();
    });
  });

  it('ignores archived roster rows and characters on no roster', async () => {
    await withTxn(async ({ q }) => {
      await insertDiscordUser(q, NEWBIE, NEWBIE_DISCORD);
      const person = await personOf(q, NEWBIE);
      const archived = await newPlayer(q, 2, 'Oldmain-Illidan');
      await q('update public.players set archived_at = now() where id = $1', [archived]);

      expect(
        await link(q, person, [
          { name: 'Oldmain', realm: 'Illidan' },
          { name: 'Nobody', realm: 'Nowhere' }
        ])
      ).toEqual([]);
    });
  });
});

describe('link_battlenet_roster_characters() and an archived membership (#1401)', () => {
  // A team of the case's own, its raider archived by its officer: the archive
  // writes the raider's characters, so it never touches a seeded row (#1123).
  const archive = (asUser, team) =>
    asUser(team.officer.uid, 'select public.archive_team_member($1, $2, $3, $4)', [
      team.teamId,
      team.raider.memberId,
      'moved_guilds',
      'Joined another guild'
    ]);
  const linkOf = async (q, playerId) =>
    (await q('select team_member_id from public.players where id = $1', [playerId])).rows[0].team_member_id;

  it('skips a team the person was archived off with its own outcome, and links the rest', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const other = await seedTeam(q);
      const person = await personOf(q, team.raider.uid);
      await archive(asUser, team);
      const onEnded = await newPlayer(q, team.teamId, 'Comeback-Illidan');
      const elsewhere = await newPlayer(q, other.teamId, 'Elsewhere-Illidan');

      const rows = await link(q, person, [
        { name: 'Comeback', realm: 'Illidan' },
        { name: 'Elsewhere', realm: 'Illidan' }
      ]);
      expect(rows.map((r) => [r.player_id, r.outcome])).toEqual([
        [onEnded, 'membership_ended'],
        [elsewhere, 'linked']
      ]);
      expect(await linkOf(q, onEnded)).toBeNull();
      expect(
        (await q('select archived_at from public.team_members where id = $1', [team.raider.memberId])).rows[0]
          .archived_at
      ).not.toBeNull();
    });
  });

  it('says a character still on an archived membership has ended rather than being theirs', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const person = await personOf(q, team.raider.uid);
      const stillLinked = await newPlayer(q, team.teamId, 'Readded-Illidan', team.raider.memberId);
      await archive(asUser, team);
      // A direct un-archive brings the character back and leaves its link on
      // the archived membership (the Roster tab's re-add restores it, #1133).
      await q('update public.players set archived_at = null where id = $1', [stillLinked]);

      expect(await link(q, person, [{ name: 'Readded', realm: 'Illidan' }])).toEqual([
        { player_id: stillLinked, team_id: team.teamId, name_realm: 'Readded-Illidan', outcome: 'membership_ended' }
      ]);
      expect(await linkOf(q, stillLinked)).toBe(team.raider.memberId);
    });
  });

  // The same hold claim_character() takes, for the same reason (claim.test.js
  // explains the lock it is asked through).
  it('holds the membership against an archive from its check until it commits', async () => {
    await withTxn(async (linking) => {
      const person = await personOf(linking.q, RAIDER_T1);
      await newPlayer(linking.q, 1, 'Racing-Illidan');
      expect((await link(linking.q, person, [{ name: 'Racing', realm: 'Illidan' }]))[0].outcome).toBe('linked');
      await withTxn(async ({ q }) => {
        await expect(q('select 1 from public.team_members where id = 3 for no key update nowait')).rejects.toThrow(
          /could not obtain lock/
        );
      });
    });
  });
});

describe('save_battlenet_characters()', () => {
  it('saves the picked characters and replaces an earlier pick', async () => {
    await withTxn(async ({ q }) => {
      const person = await personOf(q, RAIDER_T1);
      await save(q, person, [alt(), alt({ blizzard_id: 9002, name: 'Grihzdruid', class_name: 'Druid' })]);

      const rows = await save(q, person, [alt({ item_level: 705 })]);
      expect(rows.map((r) => [r.blizzard_id, r.name_realm, r.name_realm_key, r.item_level])).toEqual([
        ['9001', 'Grihzy-Illidan', 'grihzy-illidan', 705]
      ]);
    });
  });

  it('moves a character another person had saved, since the token shows it is this person now', async () => {
    await withTxn(async ({ q }) => {
      const before = await personOf(q, OFFICER_T1);
      const after = await personOf(q, RAIDER_T1);
      await save(q, before, [alt()]);
      await save(q, after, [alt()]);

      expect((await q('select person_id from public.characters where blizzard_id = 9001')).rows[0].person_id).toBe(
        after
      );
    });
  });

  it('is not callable by a signed-in account, only by the service role', async () => {
    await withTxn(async ({ q, asUser }) => {
      const person = await personOf(q, RAIDER_T1);
      for (const sql of [
        'select * from public.save_battlenet_characters($1, $2::jsonb)',
        'select * from public.link_battlenet_roster_characters($1, $2::jsonb)'
      ]) {
        await expect(asUser(RAIDER_T1, sql, [person, '[]'])).rejects.toThrow(/permission denied/);
      }
      await expect(asUser(RAIDER_T1, 'select public.battlenet_account_id($1)', [RAIDER_T1])).rejects.toThrow(
        /permission denied/
      );
    });
  });
});

// A WoW: Forever character as the Edge Function will send it (#2000): no realm,
// a surname and a ruleset in its place.
const forever = (overrides = {}) => ({
  game: 'forever',
  blizzard_id: 9001,
  name: 'Katorri',
  surname: 'Lothian',
  ruleset: 'Normal',
  class_name: 'Warlock',
  level: 60,
  ...overrides
});

describe('save_battlenet_characters() and WoW: Forever (#2000)', () => {
  it('saves a Forever character by name and surname, with no realm', async () => {
    await withTxn(async ({ q }) => {
      const person = await personOf(q, RAIDER_T1);
      const rows = await save(q, person, [forever()]);
      expect(
        rows.map((r) => [r.game, r.name_realm, r.name_realm_key, r.realm, r.realm_slug, r.surname, r.ruleset])
      ).toEqual([['forever', 'Katorri Lothian', 'katorrilothian', null, null, 'Lothian', 'Normal']]);
    });
  });

  it('keeps a retail and a Forever character that share a Battle.net id, and drops only the one left out', async () => {
    await withTxn(async ({ q }) => {
      const person = await personOf(q, RAIDER_T1);
      const both = await save(q, person, [alt(), forever()]);
      expect(both.map((r) => [r.game, r.blizzard_id]).sort()).toEqual([
        ['forever', '9001'],
        ['retail', '9001']
      ]);

      // No game means retail, as every call did before Forever.
      const { blizzard_id: _unused, ...rest } = alt({ item_level: 710 });
      const left = await save(q, person, [{ blizzard_id: 9001, ...rest }]);
      expect(left.map((r) => [r.game, r.item_level])).toEqual([['retail', 710]]);
    });
  });

  it('moves only the game named when another person saves the same id', async () => {
    await withTxn(async ({ q }) => {
      const first = await personOf(q, OFFICER_T1);
      const second = await personOf(q, RAIDER_T1);
      await save(q, first, [alt(), forever()]);
      await save(q, second, [forever()]);
      const owners = await q('select game, person_id from public.characters where blizzard_id = 9001 order by game');
      expect(owners.rows).toEqual([
        { game: 'forever', person_id: second },
        { game: 'retail', person_id: first }
      ]);
    });
  });

  it('keeps two Forever characters with one first name apart by surname', async () => {
    await withTxn(async ({ q }) => {
      const person = await personOf(q, RAIDER_T1);
      const rows = await save(q, person, [forever(), forever({ blizzard_id: 9002, surname: 'Ashvale' })]);
      expect(rows.map((r) => r.name_realm).sort()).toEqual(['Katorri Ashvale', 'Katorri Lothian']);
    });
  });

  it('holds each game to its own fields', async () => {
    const bad = [
      forever({ surname: null }),
      forever({ realm: 'Illidan', realm_slug: 'illidan' }),
      alt({ realm: null, realm_slug: null }),
      alt({ surname: 'Lothian' }),
      alt({ game: 'classic' })
    ];
    for (const character of bad) {
      await withTxn(async ({ q }) => {
        const person = await personOf(q, RAIDER_T1);
        // Not through save(): its role reset would fail in the aborted transaction and hide this error.
        await q('set local role service_role');
        await expect(
          q('select public.save_battlenet_characters($1, $2::jsonb)', [person, JSON.stringify([character])])
        ).rejects.toThrow(/check constraint/);
      });
    }
  });
});

describe('who reads characters', () => {
  it('the person, an officer of their team, a site admin and a guild officer; not another team or anon', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      // RAIDER_T1 is on team 1.
      const person = await personOf(q, RAIDER_T1);
      await save(q, person, [alt()]);
      const count = async (run) => (await run('select id from public.characters where blizzard_id = 9001')).rows.length;

      expect(await count((t) => asUser(RAIDER_T1, t))).toBe(1);
      expect(await count((t) => asUser(OFFICER_T1, t))).toBe(1);
      expect(await count((t) => asUser(SITE_ADMIN, t))).toBe(1);
      expect(await count((t) => asUser(GUILD_OFFICER, t))).toBe(1);
      expect(await count((t) => asUser(OFFICER_T2, t))).toBe(0);
      await expect(count(asAnon)).rejects.toThrow(/permission denied/);
    });
  });

  it('a Forever character has the same readers as a retail one', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const person = await personOf(q, RAIDER_T1);
      await save(q, person, [forever()]);
      const count = async (run) =>
        (await run("select id from public.characters where blizzard_id = 9001 and game = 'forever'")).rows.length;

      expect(await count((t) => asUser(RAIDER_T1, t))).toBe(1);
      expect(await count((t) => asUser(OFFICER_T1, t))).toBe(1);
      expect(await count((t) => asUser(SITE_ADMIN, t))).toBe(1);
      expect(await count((t) => asUser(GUILD_OFFICER, t))).toBe(1);
      expect(await count((t) => asUser(OFFICER_T2, t))).toBe(0);
      await expect(count(asAnon)).rejects.toThrow(/permission denied/);
    });
  });

  it('no signed-in account writes characters directly', async () => {
    await withTxn(async ({ q, asUser }) => {
      const person = await personOf(q, RAIDER_T1);
      await expect(
        asUser(
          RAIDER_T1,
          `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug) values (${person}, 1, 'x', 'y', 'y')`
        )
      ).rejects.toThrow(/row-level security/);
    });
  });
});

describe('a saved Forever character is refused where a retail one is taken by id (#2000)', () => {
  it('add_own_character, declare_season_signup, request_main_swap and send_application answer as not yours', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const person = (await q('select person_id from public.team_members where id = $1', [team.raider.memberId]))
        .rows[0].person_id;
      const id = (await save(q, person, [forever({ blizzard_id: 424242 })]))[0].id;
      // Signups open for a season of its own, so the signup gets as far as the character.
      await q("update public.seasons set ends_at = '2098-12-31' where ends_at is null and starts_at is not null");
      await q(
        "insert into public.seasons (code, display_name, starts_at, ends_at) values ('fv-next', 'fv-next', '2099-01-01', '2099-03-01')"
      );
      await q("insert into public.team_seasons (team_id, season_code, signups_open) values ($1, 'fv-next', true)", [
        team.teamId
      ]);
      const calls = [
        ['select public.add_own_character($1, $2, 1)', [team.teamId, id]],
        ["select public.declare_season_signup($1, 'fv-next', $2, 1)", [team.teamId, id]],
        ['select public.request_main_swap($1, $2, 1)', [team.teamId, id]],
        ["select public.send_application($1, $2, '[]'::jsonb, null, null, 'America/New_York')", [team.teamId, id]]
      ];
      for (const [sql, params] of calls) {
        await q('savepoint refused');
        await expect(asUser(team.raider.uid, sql, params)).rejects.toThrow(/not on your account|not one of yours/);
        await q('rollback to savepoint refused');
      }
    });
  });

  it('guild_members marks a Forever character and lists it after the retail ones', async () => {
    await withTxn(async ({ q, asUser }) => {
      const person = await personOf(q, RAIDER_T1);
      await save(q, person, [alt(), forever()]);
      const wga = "(select id from public.guilds where url_key = 'wga')";
      const rows = (await asUser(GUILD_OFFICER, `select * from public.guild_members(${wga})`)).rows;
      expect(rows.find((r) => r.person_id === person).characters).toEqual([
        'Grihzy-Illidan',
        'Katorri Lothian (WoW: Forever)'
      ]);
    });
  });
});
