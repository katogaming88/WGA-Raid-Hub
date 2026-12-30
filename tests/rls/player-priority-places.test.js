// #1699: player_priority_places(), a raider's own places in the priority order
// ("#2 of 5") without anyone else's rows. Each test runs in one rolled-back
// transaction (helpers.js withTxn).
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedPlayer, seedMember, seedTeam, RLS_DENIED, SITE_ADMIN } from './helpers.js';

afterAll(() => pool.end());

const OWN = '00000000-0000-0000-0000-000000169901';
const OTHER = '00000000-0000-0000-0000-000000169902';
const OFFICER = '00000000-0000-0000-0000-000000169903';
const ASSISTANT = '00000000-0000-0000-0000-000000169904';
const STRANGER = '00000000-0000-0000-0000-000000169905';

// A team of the test's own with two raiders and a list of three: the first in
// line is an unclaimed character, and rank 2 is missing, as it is after a
// raider leaves, so a place is counted rather than read off the row.
async function fixture(q) {
  const { teamId: team } = await seedTeam(q);
  const member = async (uid, role, discordId) => (await seedMember(q, { teamId: team, role, discordId, uid })).memberId;
  const own = await member(OWN, 'raider', '169900000000000001');
  const other = await member(OTHER, 'raider', '169900000000000002');
  await member(OFFICER, 'officer', '169900000000000003');
  const assistant = await member(ASSISTANT, 'raider', '169900000000000004');
  await q("update public.team_members set rank = 'assistant' where id = $1", [assistant]);
  const { teamId: elsewhere } = await seedTeam(q);
  await seedMember(q, { teamId: elsewhere, role: 'officer', discordId: '169900000000000005', uid: STRANGER });

  const first = await seedPlayer(q, { teamId: team, nameRealm: 'Placefirst-Illidan' });
  const mine = await seedPlayer(q, { teamId: team, memberId: own, nameRealm: 'Placemine-Illidan' });
  const theirs = await seedPlayer(q, { teamId: team, memberId: other, nameRealm: 'Placetheirs-Illidan' });
  const season = (await q('select public.current_season() as s')).rows[0].s;
  const item = (await q('select id from public.items order by id limit 1')).rows[0].id;
  for (const [player, track, rank] of [
    [first, 'Hero', 1],
    [mine, 'Hero', 3],
    [theirs, 'Hero', 4],
    [theirs, 'Myth', 1]
  ])
    await q(
      'insert into public.priority_order (team_id, season, item_id, track, rank, player_id) values ($1, $2, $3, $4, $5, $6)',
      [team, season, item, track, rank, player]
    );
  return { mine, theirs, season, item };
}

const SQL = 'select * from public.player_priority_places($1, $2)';

describe('player_priority_places()', () => {
  it('gives a raider their own place and the length of the list', async () => {
    await withTxn(async ({ q, asUser }) => {
      const f = await fixture(q);
      const res = await asUser(OWN, SQL, [f.mine, f.season]);
      expect(res.rows).toEqual([{ item_id: f.item, track: 'Hero', place: 2, total: 3 }]);
    });
  });

  it("gives a raider nothing for a teammate's character", async () => {
    await withTxn(async ({ q, asUser }) => {
      const f = await fixture(q);
      expect((await asUser(OWN, SQL, [f.theirs, f.season])).rows).toEqual([]);
      expect((await asUser(OTHER, SQL, [f.theirs, f.season])).rows).toHaveLength(2);
    });
  });

  it('answers whoever may see the loot of the team, and site admins', async () => {
    await withTxn(async ({ q, asUser }) => {
      const f = await fixture(q);
      for (const uid of [OFFICER, ASSISTANT, SITE_ADMIN])
        expect((await asUser(uid, SQL, [f.mine, f.season])).rows).toHaveLength(1);
    });
  });

  it("gives another team's officer nothing, and refuses a signed-out visitor", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const f = await fixture(q);
      expect((await asUser(STRANGER, SQL, [f.mine, f.season])).rows).toEqual([]);
      await expect(asAnon(SQL, [f.mine, f.season])).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });

  it('gives nothing for a season with no list', async () => {
    await withTxn(async ({ q, asUser }) => {
      const f = await fixture(q);
      expect((await asUser(OWN, SQL, [f.mine, 'none'])).rows).toEqual([]);
    });
  });
});
