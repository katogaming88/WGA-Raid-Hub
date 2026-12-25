// #962: each write that posts to Discord queues its notice, built from what it
// saved, and claim_discord_posts() hands each one out once, holding a team's
// in its quiet hours. Each case mints its own team.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedTeam, seedPlayer, seedSeason, OFFICER_T1, RLS_DENIED } from './helpers.js';

afterAll(() => pool.end());

const SERVER = '100000000000000001';
const CHANNEL = '200000000000000001';

// A team with a Discord server and a channel for each kind of post named.
async function teamWithChannels(q, kinds = ['officer_requests', 'mplus_requests', 'rsvp_changes']) {
  const team = await seedTeam(q);
  await q('insert into public.team_discord_config (team_id, guild_id) values ($1, $2)', [team.teamId, SERVER]);
  for (const kind of kinds) {
    await q('insert into public.team_discord_posts (team_id, kind, channel_id) values ($1, $2, $3)', [
      team.teamId,
      kind,
      CHANNEL
    ]);
  }
  await q(
    `update public.team_settings set config = '{"mPlusExclusionsOpen": true, "bisSubmissionsOpen": true}'::jsonb
      where team_id = $1`,
    [team.teamId]
  );
  return team;
}

const queue = async (q, teamId) =>
  (
    await q('select kind, action, payload, status from public.discord_post_queue where team_id = $1 order by id', [
      teamId
    ])
  ).rows;

// The raider's own character on the team.
const ownCharacter = (q, team) => seedPlayer(q, { memberId: team.raider.memberId, nameRealm: 'Katorri-Stormrage' });

describe('discord_post_queue', () => {
  it('an RSVP change queues one notice from what set_own_rsvp() saved; clearing it queues another, once (#1922)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await ownCharacter(q, team);
      await asUser(team.raider.uid, "select public.set_own_rsvp($1, '2026-11-04', 'Late', '@everyone traffic')", [
        team.teamId
      ]);
      const clear = () => asUser(team.raider.uid, "select public.set_own_rsvp($1, '2026-11-04', null)", [team.teamId]);
      await clear();
      await clear(); // nothing left to clear: no notice
      expect(await queue(q, team.teamId)).toEqual([
        {
          kind: 'rsvp_changes',
          action: 'rsvp',
          payload: { charName: 'Katorri-Stormrage', raidDate: '2026-11-04', status: 'Late', note: '@everyone traffic' },
          status: 'queued'
        },
        {
          kind: 'rsvp_changes',
          action: 'rsvp',
          payload: {
            charName: 'Katorri-Stormrage',
            raidDate: '2026-11-04',
            status: 'Late',
            note: null,
            cleared: true,
            optional: false,
            bench: false
          },
          status: 'queued'
        }
      ]);
    });
  });

  it("an officer setting or clearing someone's RSVP queues a notice naming them (#2056)", async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      const player = await ownCharacter(q, team);
      // Katorri is the raider's own Member's name, made with their character.
      await q('insert into public.names (team_id, label, team_member_id) values ($1, $2, $3)', [
        team.teamId,
        'Officer',
        team.officer.memberId
      ]);
      const set = (status, note) =>
        asUser(team.officer.uid, "select public.officer_set_rsvp($1, $2, '2026-11-04', $3, $4)", [
          team.teamId,
          player,
          status,
          note
        ]);
      await set('Absent', 'family emergency');
      await set(null, null);
      await set(null, null); // nothing left to clear: no notice
      const base = { charName: 'Katorri-Stormrage', raidDate: '2026-11-04', setBy: 'Officer' };
      expect((await queue(q, team.teamId)).map((r) => r.payload)).toEqual([
        { ...base, status: 'Absent', note: 'family emergency' },
        { ...base, status: 'Absent', note: null, cleared: true, optional: false, bench: false }
      ]);
    });
  });

  it("an officer clearing a bench raider's RSVP says so (#2056)", async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      const player = await ownCharacter(q, team);
      await q('update public.players set is_bench = true where id = $1', [player]);
      const set = (status, note) =>
        asUser(team.officer.uid, "select public.officer_set_rsvp($1, $2, '2026-11-04', $3, $4)", [
          team.teamId,
          player,
          status,
          note
        ]);
      await set('Late', 'traffic');
      await set(null, null);
      const rows = await queue(q, team.teamId);
      expect(rows[1].payload).toMatchObject({ cleared: true, status: 'Late', bench: true });
    });
  });

  it('a kind of post with no channel queues nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q, ['officer_requests']);
      await ownCharacter(q, team);
      await asUser(team.raider.uid, "select public.set_own_rsvp($1, '2026-11-04', 'Absent', 'sick')", [team.teamId]);
      expect(await queue(q, team.teamId)).toEqual([]);
    });
  });

  it('the signed-out request forms queue their notices', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const team = await teamWithChannels(q);
      await ownCharacter(q, team);
      await asAnon("select public.submit_mplus_exclusion($1, 'Katorri-Stormrage', 'https://raider.io/x', 'keys')", [
        team.teamId
      ]);
      await asAnon("select public.submit_bis_link($1, 'Katorri-Stormrage', ' https://example.com/bis ', '')", [
        team.teamId
      ]);
      await asAnon(
        "select * from public.submit_self_received($1, 'Katorri-Stormrage', 'Seed Test Staff', 'Hero', 'Other', 'pug')",
        [team.teamId]
      );
      expect(await queue(q, team.teamId)).toEqual([
        {
          kind: 'mplus_requests',
          action: 'mplus',
          payload: { nameRealm: 'Katorri-Stormrage', raiderioUrl: 'https://raider.io/x', notes: 'keys' },
          status: 'queued'
        },
        {
          kind: 'officer_requests',
          action: 'bis',
          payload: { nameRealm: 'Katorri-Stormrage', bisLink: 'https://example.com/bis', notes: null, sameLink: false },
          status: 'queued'
        },
        {
          kind: 'officer_requests',
          action: 'selfreceived',
          payload: { player: 'Katorri-Stormrage', item: 'Seed Test Staff', slot: null, source: 'Other', notes: 'pug' },
          status: 'queued'
        }
      ]);
    });
  });

  it('a report saved at once queues nothing, and a second "list changed" click no longer pings', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const team = await teamWithChannels(q);
      const player = await ownCharacter(q, team);
      await q("update public.players set bis_link = 'https://example.com/bis' where id = $1", [player]);
      await asUser(
        team.raider.uid,
        "select * from public.submit_self_received($1, 'Katorri-Stormrage', 'Seed Test Staff', 'Hero', 'Great Vault', '')",
        [team.teamId]
      );
      for (let i = 0; i < 2; i++) {
        await asAnon("select public.flag_bis_list_changed($1, 'Katorri-Stormrage', 'new items')", [team.teamId]);
      }
      expect(await queue(q, team.teamId)).toEqual([
        {
          kind: 'officer_requests',
          action: 'bis',
          payload: {
            nameRealm: 'Katorri-Stormrage',
            bisLink: 'https://example.com/bis',
            notes: 'new items',
            sameLink: true
          },
          status: 'queued'
        }
      ]);
    });
  });

  it('a signup and an added character queue their notices', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await seedSeason(q, 'QUEUE1');
      await q("insert into public.team_seasons (team_id, season_code, signups_open) values ($1, 'QUEUE1', true)", [
        team.teamId
      ]);
      await asUser(
        team.leader.uid,
        "select public.submit_season_signup($1, 'Signer-Illidan', 'Mage', 'Frost', 'Fire', false, 'hi', null, 'QUEUE1')",
        [team.teamId]
      );
      const person = await q('select person_id from public.team_members where id = $1', [team.raider.memberId]);
      const character = await q(
        `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, spec_name, level)
         values ($1, $2, 'Newmain', 'Illidan', 'illidan', 'Mage', 'Frost', 90) returning id`,
        [person.rows[0].person_id, Math.floor(Math.random() * 1e9)]
      );
      await asUser(team.raider.uid, 'select public.add_own_character($1, $2, 1)', [team.teamId, character.rows[0].id]);
      // The signup waits for the 9 PM digest (#1655); the add posts now.
      const [add] = await queue(q, team.teamId);
      expect(add).toMatchObject({
        kind: 'officer_requests',
        action: 'addCharacter',
        payload: { nameRealm: 'Newmain-Illidan' }
      });
      expect(add.payload.member).toBeTruthy();
      expect(add.payload.classSpec).toMatch(/^Mage Frost/);
    });
  });

  it('a main swap request queues an officer notice from what request_main_swap() saved (#1211)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await ownCharacter(q, team);
      const person = await q('select person_id from public.team_members where id = $1', [team.raider.memberId]);
      const character = await q(
        `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, level)
         values ($1, $2, 'Swapalt', 'Illidan', 'illidan', 'Mage', 90) returning id`,
        [person.rows[0].person_id, Math.floor(Math.random() * 1e9)]
      );
      await asUser(team.raider.uid, "select public.request_main_swap($1, $2, 1, ' @everyone geared it ')", [
        team.teamId,
        character.rows[0].id
      ]);
      expect(await queue(q, team.teamId)).toEqual([
        {
          kind: 'officer_requests',
          action: 'mainswap',
          payload: {
            fromNameRealm: 'Katorri-Stormrage',
            toNameRealm: 'Swapalt-Illidan',
            spec: 'Frost Mage',
            notes: '@everyone geared it'
          },
          status: 'queued'
        }
      ]);
    });
  });

  it('a main swap request queues nothing without an officer channel, and a refused second one adds no row', async () => {
    await withTxn(async ({ q, asUser }) => {
      const quiet = await teamWithChannels(q, ['mplus_requests', 'rsvp_changes']);
      const posting = await teamWithChannels(q);
      const person = async (team) =>
        (await q('select person_id from public.team_members where id = $1', [team.raider.memberId])).rows[0].person_id;
      const alt = async (team, name) =>
        (
          await q(
            `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, level)
             values ($1, $2, $3, 'Illidan', 'illidan', 'Mage', 90) returning id`,
            [await person(team), Math.floor(Math.random() * 1e9), name]
          )
        ).rows[0].id;
      for (const team of [quiet, posting]) await ownCharacter(q, team);

      await asUser(quiet.raider.uid, 'select public.request_main_swap($1, $2, 1)', [
        quiet.teamId,
        await alt(quiet, 'Quietalt')
      ]);
      expect(await queue(q, quiet.teamId)).toEqual([]);

      await asUser(posting.raider.uid, 'select public.request_main_swap($1, $2, 1)', [
        posting.teamId,
        await alt(posting, 'Firstalt')
      ]);
      const second = await alt(posting, 'Secondalt');
      await expect(
        asUser(posting.raider.uid, 'select public.request_main_swap($1, $2, 1)', [posting.teamId, second])
      ).rejects.toThrow('You already have a main swap waiting for an officer');
      expect((await queue(q, posting.teamId)).length).toBe(1);
    });
  });

  it('a signup with a blank character is refused, so nothing unpostable is queued', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await seedSeason(q, 'QUEUE2');
      await q("insert into public.team_seasons (team_id, season_code, signups_open) values ($1, 'QUEUE2', true)", [
        team.teamId
      ]);
      await expect(
        asUser(
          team.leader.uid,
          "select public.submit_season_signup($1, '  ', 'Mage', 'Frost', '', false, null, null, 'QUEUE2')",
          [team.teamId]
        )
      ).rejects.toThrow('Character name is required');
      expect(await queue(q, team.teamId)).toEqual([]);
    });
  });

  it('claim_discord_posts() hands each notice out once, and holds a team in its quiet hours', async () => {
    await withTxn(async ({ q, asRole }) => {
      const quiet = await teamWithChannels(q);
      const open = await teamWithChannels(q);
      for (const team of [quiet, open]) {
        await q(
          "insert into public.discord_post_queue (team_id, kind, action, payload) values ($1, 'rsvp_changes', 'rsvp', '{}')",
          [team.teamId]
        );
      }
      // Quiet hours from an hour ago to an hour from now, in UTC.
      await q(
        `update public.team_discord_config
            set quiet_hours_start = (now() at time zone 'UTC')::time - interval '1 hour',
                quiet_hours_end = (now() at time zone 'UTC')::time + interval '1 hour',
                quiet_hours_timezone = 'UTC'
          where team_id = $1`,
        [quiet.teamId]
      );
      const claim = asRole('service_role', null);
      const mine = (rows) => rows.filter((r) => [quiet.teamId, open.teamId].includes(r.team_id));
      const first = mine((await claim('select * from public.claim_discord_posts(1000)')).rows);
      expect(first.map((r) => [r.team_id, r.attempts])).toEqual([[open.teamId, 1]]);
      expect(mine((await claim('select * from public.claim_discord_posts(1000)')).rows)).toEqual([]);
    });
  });

  it('nobody on the site reads the queue, adds to it or claims from it', async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      for (const call of [(sql) => asAnon(sql), (sql) => asUser(OFFICER_T1, sql)]) {
        for (const sql of [
          'select * from public.discord_post_queue',
          "select public.queue_discord_post(1, 'rsvp_changes', 'rsvp', '{}')",
          'select * from public.claim_discord_posts()'
        ]) {
          await expect(call(sql)).rejects.toMatchObject({ code: RLS_DENIED });
        }
      }
    });
  });
});

describe('the daily signup digest (#1655)', () => {
  const digest = (q) => q('select public.queue_signup_digests()');

  async function signUp(q, team, asUser, name) {
    await q(
      "insert into public.seasons (code, display_name) values ('QUEUE1', 'QUEUE1') on conflict (code) do nothing"
    );
    await q(
      "insert into public.team_seasons (team_id, season_code, signups_open) values ($1, 'QUEUE1', true) on conflict do nothing",
      [team.teamId]
    );
    await asUser(
      team.raider.uid,
      "select public.submit_season_signup($1, $2, 'Mage', 'Frost', 'Fire', false, 'hi', null, 'QUEUE1')",
      [team.teamId, name]
    );
  }

  it('lists every new signup in one notice, then has nothing more to say', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await signUp(q, team, asUser, 'One-Illidan');
      await signUp(q, team, asUser, 'Two-Illidan');
      expect(await queue(q, team.teamId)).toEqual([]);
      await digest(q);
      await digest(q);
      const rows = await queue(q, team.teamId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ kind: 'officer_requests', action: 'signup' });
      expect(rows[0].payload.signups.map((s) => s.charName)).toEqual(['One-Illidan', 'Two-Illidan']);
      expect(rows[0].payload.signups[0]).toMatchObject({
        className: 'Mage',
        mainSpec: 'Frost',
        offSpecs: 'Fire',
        notes: 'hi',
        backupTank: false,
        backupHealer: false,
        mainSwap: false
      });
      expect(rows[0].payload.signups[0].role).toBeTruthy();
    });
  });

  // The poster refuses a signup with no name, which would hold up the whole
  // notice every night.
  it('a signup whose name was blanked still goes out, saying so', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await signUp(q, team, asUser, 'One-Illidan');
      await q("update public.season_signups set signup_name_realm = ' ' where team_id = $1", [team.teamId]);
      await digest(q);
      expect((await queue(q, team.teamId))[0].payload.signups[0].charName).toBe('(no name)');
    });
  });

  it('splits more than 20 signups into two notices', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      for (let i = 0; i < 21; i++) await signUp(q, team, asUser, `Many${i}-Illidan`);
      await digest(q);
      expect((await queue(q, team.teamId)).map((r) => r.payload.signups.length)).toEqual([20, 1]);
    });
  });

  it('a notice that failed all its tries goes out again with the next one', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await teamWithChannels(q);
      await signUp(q, team, asUser, 'One-Illidan');
      await digest(q);
      await q("update public.discord_post_queue set status = 'failed' where team_id = $1", [team.teamId]);
      await signUp(q, team, asUser, 'Two-Illidan');
      await digest(q);
      const rows = await queue(q, team.teamId);
      expect(rows.map((r) => r.status)).toEqual(['skipped', 'queued']);
      expect(rows[1].payload.signups.map((s) => s.charName)).toEqual(['One-Illidan', 'Two-Illidan']);
    });
  });

  it('no one on the site, signed in or not, can run it', async () => {
    await withTxn(async ({ asUser, asAnon, asRole }) => {
      for (const call of [(sql) => asAnon(sql), (sql) => asUser(OFFICER_T1, sql), asRole('service_role', null)]) {
        await expect(call('select public.queue_signup_digests()')).rejects.toThrow(/permission denied/);
      }
    });
  });
});
