// #1699: the 26 tables the old site read signed out. 20 are for the members
// of the guild; six are for the team's officers, three of those also for the
// raider the rows are about. Signed out, every one is refused.
//
// Each test runs in one rolled-back transaction (helpers.js withTxn) with a
// guild of its own, so what a caller sees is exactly what the test made.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, seedMember, seedPlayer, insertDiscordUser, RLS_DENIED, SITE_ADMIN } from './helpers.js';

afterAll(() => pool.end());

const tag = () => randomUUID().replace(/-/g, '').slice(0, 8);

// Every table with the test guild's rows picked out by $1 (its id).
const OF_TEAM = 'team_id in (select id from public.teams where guild_id = $1)';
const MEMBERS = {
  guilds: 'id = $1',
  teams: 'guild_id = $1',
  retired_url_keys: 'guild_id = $1',
  guild_rank_permissions: 'guild_id = $1',
  attendance: OF_TEAM,
  names: OF_TEAM,
  player_equipped_gear: OF_TEAM,
  players: OF_TEAM,
  raid_night_titles: OF_TEAM,
  raid_schedule: OF_TEAM,
  raid_schedule_exceptions: OF_TEAM,
  rclc_loot: OF_TEAM,
  streamers: OF_TEAM,
  team_attendance_shares: OF_TEAM,
  team_lineup_settings: OF_TEAM,
  team_raid_progress: OF_TEAM,
  team_rank_permissions: OF_TEAM,
  team_schedule_settings: OF_TEAM,
  team_seasons: OF_TEAM,
  team_settings: OF_TEAM
};
const OWN_ROWS = ['priority_order', 'character_sims', 'character_sim_results'];
const OFFICERS_ONLY = ['priority_order_confirmed_empty', 'scoring', 'player_wcl_season_perf'];
const NARROWER = [...OWN_ROWS, ...OFFICERS_ONLY];

// A guild with one team, its people, and a row in every one of the 26 tables.
async function guild(q) {
  const one = async (text, params) => (await q(text, params)).rows[0]?.id;
  const guildId = await one('insert into public.guilds (name, url_key) values ($1, $2) returning id', [
    `Guild ${tag()}`,
    `g-${tag()}`
  ]);
  const teamId = await one('insert into public.teams (name, slug, guild_id) values ($1, $2, $3) returning id', [
    `Team ${tag()}`,
    `t-${tag()}`,
    guildId
  ]);
  const person = async (rank) => {
    const m = await seedMember(q, { teamId, role: rank === 'officer' ? 'officer' : 'raider' });
    if (rank === 'assistant') await q("update public.team_members set rank = 'assistant' where id = $1", [m.memberId]);
    return m;
  };
  const raider = await person('raider');
  const teammate = await person('raider');
  const officer = await person('officer');
  const assistant = await person('assistant');
  const player = await seedPlayer(q, { teamId, memberId: raider.memberId });

  const season = (await q('select public.current_season() as s')).rows[0].s;
  const item = await one('select id from public.items order by id limit 1');
  const boss = await one('select id from public.raid_encounters order by id limit 1');
  const insert = (table, row) => {
    const keys = Object.keys(row);
    return q(
      `insert into public.${table} (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')})
       on conflict do nothing`,
      Object.values(row)
    );
  };
  const night = '2026-08-04';
  await insert('retired_url_keys', { guild_id: guildId, url_key: `old-${tag()}` });
  await insert('team_settings', { team_id: teamId, config: '{}' });
  await insert('attendance', { team_id: teamId, player_id: player, raid_date: night, status: 'Present' });
  await insert('names', { team_id: teamId, label: `Name ${tag()}` });
  await insert('player_equipped_gear', { team_id: teamId, player_id: player, equipment_slot: 'HEAD', wow_item_id: 1 });
  await insert('raid_night_titles', { team_id: teamId, raid_date: night, title: 'Prog' });
  await insert('raid_schedule', { team_id: teamId, weekday: 2, start_time: '20:00' });
  await insert('raid_schedule_exceptions', { team_id: teamId, raid_date: night, exception_type: 'cancelled' });
  await insert('rclc_loot', {
    team_id: teamId,
    player_id: player,
    item_id: item,
    track: 'Hero',
    season,
    awarded_at: night,
    dedupe_key: tag()
  });
  await insert('streamers', { team_id: teamId, player_id: player, twitch_channel: `ch_${tag()}` });
  await insert('team_lineup_settings', { team_id: teamId, tanks_wanted: 2, healers_wanted: 4 });
  await insert('team_raid_progress', { team_id: teamId, encounter_id: boss });
  await insert('team_schedule_settings', { team_id: teamId, default_difficulty: 'heroic' });
  await insert('team_seasons', { team_id: teamId, season_code: season });
  await insert('priority_order', { team_id: teamId, season, item_id: item, track: 'Hero', rank: 1, player_id: player });
  await insert('priority_order_confirmed_empty', { team_id: teamId, season, item_id: item, track: 'Myth' });
  await insert('scoring', { team_id: teamId, player_id: player, season });
  await insert('player_wcl_season_perf', { team_id: teamId, player_id: player, season });
  const simId = await one(
    `insert into public.character_sims (team_id, player_id, difficulty, source, report_id, simmed_at, class_spec_id)
     values ($1, $2, 'heroic', 'raidbots', $3, now(), 1) returning id`,
    [teamId, player, tag()]
  );
  await insert('character_sim_results', {
    sim_id: simId,
    wow_item_id: 1,
    item_name: 'Ring',
    slot: 'Finger',
    item_level: 700,
    pct_gain: 1,
    dps_gain: 1
  });
  return { guildId, teamId, simId, raider, teammate, officer, assistant };
}

// Someone signed in with no place in any guild.
async function outsider(q) {
  const uid = randomUUID();
  await insertDiscordUser(q, uid, `fixture-${uid}`);
  const id = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0]?.id;
  return { uid, personId: id };
}

const whereOf = (g, table) =>
  table === 'character_sim_results' ? ['sim_id = $1', [g.simId]] : [MEMBERS[table] ?? OF_TEAM, [g.guildId]];

// The tables, of those given, where the caller sees the guild's rows. The
// guild ids and team ids are looked up as the caller too, so `teams` first.
async function seen(asUser, uid, g, tables) {
  const out = [];
  for (const table of tables) {
    const [where, params] = whereOf(g, table);
    const direct = where === OF_TEAM ? ['team_id = $1', [g.teamId]] : [where, params];
    const { rows } = await asUser(uid, `select 1 from public.${table} where ${direct[0]} limit 1`, direct[1]);
    if (rows.length) out.push(table);
  }
  return out;
}

const MEMBER_TABLES = Object.keys(MEMBERS);

describe("a guild's tables (#1699)", () => {
  it('every one of the 26 has a row in the fixture, so an empty answer means refused', async () => {
    await withTxn(async ({ q }) => {
      const g = await guild(q);
      for (const table of [...MEMBER_TABLES, ...NARROWER]) {
        const [where, params] = whereOf(g, table);
        const { rows } = await q(`select 1 from public.${table} where ${where} limit 1`, params);
        expect(rows, table).toHaveLength(1);
      }
    });
  });

  it('signed out, each of the 26 is refused, not empty', async () => {
    await withTxn(async ({ asAnon }) => {
      for (const table of [...MEMBER_TABLES, ...NARROWER])
        await expect(asAnon(`select 1 from public.${table} limit 1`), table).rejects.toMatchObject({
          code: RLS_DENIED
        });
    });
  });

  it('a raider reads the guild’s 20 tables and their own rows, not the officers’ tables', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      expect(await seen(asUser, g.raider.uid, g, MEMBER_TABLES)).toEqual(MEMBER_TABLES);
      expect(await seen(asUser, g.raider.uid, g, NARROWER)).toEqual(OWN_ROWS);
      expect(await seen(asUser, g.teammate.uid, g, MEMBER_TABLES)).toEqual(MEMBER_TABLES);
      expect(await seen(asUser, g.teammate.uid, g, NARROWER)).toEqual([]);
    });
  });

  it('an officer and an Assistant, who may only view loot, read all 26', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      for (const who of [g.officer, g.assistant]) {
        expect(await seen(asUser, who.uid, g, MEMBER_TABLES)).toEqual(MEMBER_TABLES);
        expect(await seen(asUser, who.uid, g, NARROWER)).toEqual(NARROWER);
      }
    });
  });

  it('another guild’s officer, and someone in no guild, read nothing of it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      const other = await guild(q);
      const nobody = await outsider(q);
      for (const uid of [other.officer.uid, nobody.uid])
        expect(await seen(asUser, uid, g, [...MEMBER_TABLES, ...NARROWER])).toEqual([]);
      expect((await asUser(nobody.uid, 'select id from public.guilds')).rows).toEqual([]);
    });
  });

  it('someone who left every team reads nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      await asUser.asOwner(null, 'update public.team_members set archived_at = now() where id = $1', [
        g.teammate.memberId
      ]);
      expect(await seen(asUser, g.teammate.uid, g, [...MEMBER_TABLES, ...NARROWER])).toEqual([]);
    });
  });

  it('a guild rank with no team reads the guild; an Admin reads the officers’ tables too', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      for (const [rank, narrow] of [
        ['admin', NARROWER],
        ['team_lead', []]
      ]) {
        const p = await outsider(q);
        await q('insert into public.guild_ranks (guild_id, person_id, rank) values ($1, $2, $3)', [
          g.guildId,
          p.personId,
          rank
        ]);
        expect(await seen(asUser, p.uid, g, MEMBER_TABLES)).toEqual(MEMBER_TABLES);
        expect(await seen(asUser, p.uid, g, NARROWER)).toEqual(narrow);
      }
    });
  });

  it('a BoE manager with no team and no rank reads the guild’s 20 tables only', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      const p = await outsider(q);
      await q("insert into public.guild_grants (guild_id, person_id, grant_type) values ($1, $2, 'boe_manager')", [
        g.guildId,
        p.personId
      ]);
      expect(await seen(asUser, p.uid, g, MEMBER_TABLES)).toEqual(MEMBER_TABLES);
      expect(await seen(asUser, p.uid, g, NARROWER)).toEqual([]);
    });
  });

  it('a site admin reads all 26 of any guild', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      const all = [...MEMBER_TABLES, ...NARROWER];
      expect(await seen(asUser, SITE_ADMIN, g, all)).toEqual(all);
    });
  });

  it('an officer still reads back the row they just wrote', async () => {
    await withTxn(async ({ q, asUser }) => {
      const g = await guild(q);
      const { rows } = await asUser(
        g.officer.uid,
        'insert into public.names (team_id, label) values ($1, $2) returning team_id',
        [g.teamId, `New ${tag()}`]
      );
      expect(rows).toEqual([{ team_id: g.teamId }]);
    });
  });
});

// The fresh-agent review of PR #2365: a claim made a place on the team for any
// Discord account, and a place is what opens the guild's data.
describe('a stranger cannot claim their way into a guild', () => {
  const claims = [
    [
      'claim_name()',
      async (q, g) =>
        (await q("insert into public.names (team_id, label) values ($1, 'Bare') returning id", [g.teamId])).rows[0].id,
      'select public.claim_name($1, $2)'
    ],
    [
      'claim_character()',
      async (q, g) => {
        await seedPlayer(q, { teamId: g.teamId, nameRealm: 'Unclaimed-Illidan' });
        return 'Unclaimed-Illidan';
      },
      'select * from public.claim_character($1, $2)'
    ]
  ];
  for (const [label, target, call] of claims) {
    it(`${label} refuses a stranger and a member of another guild, and gives them nothing`, async () => {
      await withTxn(async ({ q, asUser }) => {
        const g = await guild(q);
        const what = await target(q, g);
        const stranger = randomUUID();
        await insertDiscordUser(q, stranger, `fixture-${stranger}`);
        const elsewhere = await seedMember(q, { teamId: (await guild(q)).teamId });
        for (const uid of [stranger, elsewhere.uid]) {
          await expect(asUser(uid, call, [g.teamId, what])).rejects.toThrow(/not in this guild yet/);
          expect(await seen(asUser, uid, g, [...MEMBER_TABLES, ...NARROWER])).toEqual([]);
        }
        const places = await q('select 1 from public.team_members where team_id = $1 and auth_user_id = any($2)', [
          g.teamId,
          [stranger, elsewhere.uid]
        ]);
        expect(places.rows).toEqual([]);
      });
    });
  }
});
