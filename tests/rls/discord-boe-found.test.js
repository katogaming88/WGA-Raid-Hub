// #1745: /boe found. The bot runs on the service role and names the raider by
// their Discord account, so the functions decide which characters and items a
// report can name. Each case mints its own team and people.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedPlayer, seedTeam, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const MAIN = 'Boefinder-Area 52';
const ALT = 'Boealt-Illidan';

// A raider with a character on the roster and an alt saved from Battle.net,
// an officer with a character of their own, and BoEs in and out of season.
async function fixture(q) {
  const { teamId, raider, officer } = await seedTeam(q);
  const playerId = await seedPlayer(q, { memberId: raider.memberId, nameRealm: MAIN });
  await seedPlayer(q, { memberId: officer.memberId, nameRealm: 'Boeofficer-Illidan' });
  const person = (await q('select id from public.people where discord_id = $1', [raider.discordId])).rows[0].id;
  // The main is saved too, and has to be listed once.
  await q(
    `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug)
     values ($1, 990000001, 'Boealt', 'Illidan', 'illidan'), ($1, 990000002, 'Boefinder', 'Area 52', 'area-52')`,
    [person]
  );
  await q("insert into public.seasons (code, display_name) values ('TSTB', 'Test Season B')");
  await q(
    `insert into public.raid_zones (wcl_zone_id, name, season)
     values (990011, 'This raid', public.current_season()), (990012, 'Other raid', 'TSTB')`
  );
  await q(
    `insert into public.items (name, slot, source, wcl_zone_id, is_boe)
     values ('Zz Boe Cloak', 'Back', 'raid', 990011, true), ('Zz Old Boe', 'Back', 'raid', 990012, true),
            ('Zz Not Boe', 'Back', 'raid', 990011, false)`
  );
  return { teamId, raider, officer, playerId, discord: raider.discordId };
}

const report = (call, { discord, teamId }, over = {}) =>
  call('select * from public.discord_submit_boe_found($1, $2, $3, $4, $5, $6, $7, $8)', [
    discord,
    teamId,
    over.item ?? 'Zz Boe Cloak',
    'track' in over ? over.track : 'Hero',
    'rank' in over ? over.rank : '2/6',
    over.character ?? null,
    over.note ?? null,
    over.donate ?? false
  ]);
const finds = async (q, teamId) =>
  (
    await q(
      `select player_id, finder_name, finder_discord_id, item_name, item_id is not null as linked, track,
              upgrade_rank, note, payout_donated, status, season = public.current_season() as live
       from public.boe_items where team_id = $1 order by id`,
      [teamId]
    )
  ).rows;

describe('discord_submit_boe_found()', () => {
  it("saves the find for the raider's character on the team, the same row the site makes", async () => {
    await withTxn(async ({ q, asRole, asUser }) => {
      const own = await fixture(q);
      const res = await report(asRole('service_role', null), own, {
        item: 'zz boe cloak',
        note: ' second boss ',
        donate: true
      });
      expect(res.rows[0]).toMatchObject({ item: 'Zz Boe Cloak', finder: MAIN });
      await asUser(
        own.raider.uid,
        "select public.submit_boe_found($1, $2, 'zz boe cloak', 'Hero', ' second boss ', true, '2/6')",
        [own.teamId, MAIN]
      );
      const [discord, site] = await finds(q, own.teamId);
      expect(discord).toEqual({
        player_id: own.playerId,
        finder_name: MAIN,
        finder_discord_id: own.discord,
        item_name: 'Zz Boe Cloak',
        linked: true,
        track: 'Hero',
        upgrade_rank: '2/6',
        note: 'second boss',
        payout_donated: true,
        status: 'found',
        live: true
      });
      expect(site).toEqual(discord);
    });
  });

  it('takes a saved alt that is not on the roster', async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await report(asRole('service_role', null), own, { character: 'boealt-illidan' });
      expect(await finds(q, own.teamId)).toMatchObject([
        { player_id: null, finder_name: ALT, finder_discord_id: own.discord }
      ]);
    });
  });

  it("never links the find to someone else's roster character with the same name", async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await seedPlayer(q, { memberId: own.officer.memberId, nameRealm: ALT });
      await report(asRole('service_role', null), own, { character: ALT });
      expect(await finds(q, own.teamId)).toMatchObject([
        { player_id: null, finder_name: ALT, finder_discord_id: own.discord }
      ]);
    });
  });

  it("refuses someone else's character, a non-BoE, another season's BoE, and a missing track or rank", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      for (const character of ['Boeofficer-Illidan', 'Stranger-Illidan']) {
        await expect(report(service, own, { character })).rejects.toThrow(/not one of your characters/);
      }
      for (const item of ['Zz Not Boe', 'Zz Old Boe', 'Made up', '']) {
        await expect(report(service, own, { item })).rejects.toThrow(/not one of this season's BoEs/);
      }
      await expect(report(service, own, { track: null })).rejects.toThrow(/Track is required/);
      await expect(report(service, own, { rank: null })).rejects.toThrow(/Upgrade rank is required/);
      expect(await finds(q, own.teamId)).toEqual([]);
    });
  });

  it('asks which character when the team has two of theirs, or none', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      const second = await seedPlayer(q, { memberId: own.raider.memberId, nameRealm: 'Boesecond-Illidan' });
      await expect(report(service, own)).rejects.toThrow(/Pick which of your characters/);
      await report(service, own, { character: 'Boesecond-Illidan' });
      expect(await finds(q, own.teamId)).toMatchObject([{ player_id: second }]);
      await q('update public.players set archived_at = now() where team_member_id = $1', [own.raider.memberId]);
      await expect(report(service, own)).rejects.toThrow(/Pick which of your characters/);
    });
  });

  it('says so when they have no character at all, on the roster or saved', async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await q('update public.players set archived_at = now() where team_member_id = $1', [own.raider.memberId]);
      await q('delete from public.characters where blizzard_id in (990000001, 990000002)');
      await expect(report(asRole('service_role', null), own)).rejects.toThrow(/No active roster character found/);
    });
  });

  it('refuses an unknown account, a team they are not on, and one they left', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      await expect(report(service, { ...own, discord: 'nobody' })).rejects.toThrow(/No Raid Hub profile/);
      await expect(report(service, { ...own, teamId: 2 })).rejects.toThrow(/not on this team/);
      await q('update public.team_members set archived_at = now() where id = $1', [own.raider.memberId]);
      await expect(report(service, own)).rejects.toThrow(/not on this team/);
    });
  });
});

describe('what the boxes list', () => {
  it("the raider's own characters, the roster's first and each once; nothing on another team", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      const list = async (teamId) =>
        (await service('select * from public.discord_boe_characters($1, $2)', [own.discord, teamId])).rows;
      expect(await list(own.teamId)).toEqual([
        { name_realm: MAIN, player_id: own.playerId },
        { name_realm: ALT, player_id: null }
      ]);
      expect(await list(2)).toEqual([]);
    });
  });

  it("this season's BoEs only", async () => {
    await withTxn(async ({ q, asRole }) => {
      await fixture(q);
      const { rows } = await asRole('service_role', null)('select * from public.boe_season_items()');
      const names = rows.map((r) => r.item_name);
      expect(names).toContain('Zz Boe Cloak');
      expect(names).not.toContain('Zz Old Boe');
      expect(names).not.toContain('Zz Not Boe');
    });
  });

  it('no signed-in or signed-out client may call any of them', async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      for (const sql of [
        "select * from public.discord_submit_boe_found('x', 1, 'x', 'Hero', '1/6')",
        "select * from public.discord_boe_characters('x', 1)",
        'select * from public.boe_season_items()',
        "select public.record_boe_found(1, 1, 'x', 'x', 'Hero', null, false, '1/6', 'x')"
      ]) {
        await expect(asUser(RAIDER_T1, sql)).rejects.toThrow(/permission denied/);
        await expect(asAnon(sql)).rejects.toThrow(/permission denied/);
      }
    });
  });
});
