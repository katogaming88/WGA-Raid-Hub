// #1891: /raider sim. The bot runs on the service role and names the raider by
// their Discord account, so discord_save_sims() decides whose character a sim
// can be saved for. Each case mints its own team and people.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedPlayer, seedTeam } from './helpers.js';

afterAll(() => pool.end());

const NAME = 'Simmer-Area 52';
const result = {
  wow_item_id: 268252,
  item_name: 'Band of the Abyss',
  slot: 'finger1',
  item_level: 334,
  pct_gain: 1.98,
  dps_gain: 4335,
  encounter_id: 2871,
  catalyst_from: null
};
const BOTH = [
  { difficulty: 'mythic', results: [result, { ...result, slot: 'finger2' }] },
  { difficulty: 'heroic', results: [result] }
];

async function fixture(q) {
  const { teamId, raider, officer } = await seedTeam(q);
  const playerId = await seedPlayer(q, { teamId, memberId: raider.memberId, nameRealm: NAME });
  const officerPlayer = await seedPlayer(q, { teamId, memberId: officer.memberId, nameRealm: 'Simofficer-Illidan' });
  return { teamId, raider, officer, playerId, officerPlayer };
}

const save = (call, own, over = {}) =>
  call(
    `select public.discord_save_sims($1, $2, $3, 1, 'raidbots', $4, $5, $6, now(), 'Patchwerk', 1, 300, $7::jsonb) as n`,
    [
      'discord' in over ? over.discord : own.raider.discordId,
      over.teamId ?? own.teamId,
      over.playerId ?? own.playerId,
      over.reportId ?? 'abc123',
      over.name ?? 'Simmer',
      over.realm ?? 'area_52',
      JSON.stringify(over.sims ?? BOTH)
    ]
  );
const simsOf = async (q, playerId) =>
  (
    await q(
      `select s.difficulty, s.report_id, s.added_by, count(r.id)::int as results
         from public.character_sims s left join public.character_sim_results r on r.sim_id = s.id
        where s.player_id = $1 group by s.id order by s.difficulty`,
      [playerId]
    )
  ).rows;
const personOf = async (q, discordId) =>
  (await q('select id from public.people where discord_id = $1', [discordId])).rows[0].id;
const auditOf = async (q, playerId) =>
  (
    await q("select actor_id, detail from public.audit_log where action = 'Sim Added' and target_id = $1 order by id", [
      playerId
    ])
  ).rows;

describe('discord_save_sims()', () => {
  it('saves every difficulty in the report, replaces them next time, and logs each', () =>
    withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      const service = asRole('service_role', null);
      expect((await save(service, own)).rows[0].n).toBe(2);
      const person = await personOf(q, own.raider.discordId);
      expect(await simsOf(q, own.playerId)).toEqual([
        { difficulty: 'heroic', report_id: 'abc123', added_by: person, results: 1 },
        { difficulty: 'mythic', report_id: 'abc123', added_by: person, results: 2 }
      ]);
      await save(service, own, { reportId: 'second', sims: [BOTH[1]] });
      expect((await simsOf(q, own.playerId)).map((s) => s.report_id)).toEqual(['second', 'abc123']);
      const audit = await auditOf(q, own.playerId);
      expect(audit).toHaveLength(3);
      expect(audit[0].actor_id).toBe(own.raider.uid);
      expect(audit[0].detail.summary).toMatch(/^Mythic .* sim from Raidbots .*, 2 results$/);
    }));

  // So two saves at once can't both count nine sims and make eleven.
  it('holds a lock on the character until the save commits', () =>
    withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await save(asRole('service_role', null), own);
      const { rows } = await q(
        `select count(*)::int as n from pg_locks
          where locktype = 'advisory' and pid = pg_backend_pid() and granted
            and classid::bigint = (hashtext('character_sim')::bigint & 4294967295) and objid::bigint = $1`,
        [own.playerId]
      );
      expect(rows[0].n).toBe(1);
    }));

  it('names the person in the log when they have never signed in to the site', () =>
    withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      const person = await personOf(q, own.raider.discordId);
      await q('update public.people set auth_user_id = null where id = $1', [person]);
      await save(asRole('service_role', null), own, { sims: [BOTH[1]] });
      const [line] = await auditOf(q, own.playerId);
      expect(line.actor_id).toBeNull();
      expect(line.detail.person_id).toBe(person);
    }));

  // Each refusal ends the transaction it runs in, so each gets its own.
  const refused = [
    ["someone else's character", (own) => ({ playerId: own.officerPlayer }), /No active roster character/],
    ['a team the character is not on', () => ({ teamId: 1 }), /No active roster character/],
    ['a Discord account with no profile', () => ({ discord: '999999999999999999' }), /No Raid Hub profile/],
    ['no Discord account', () => ({ discord: null }), /No Discord account/],
    ["another character's report", () => ({ name: 'Stranger' }), /another character/],
    ['no sims', () => ({ sims: [] }), /no results/],
    [
      'a second difficulty with no results',
      () => ({ sims: [BOTH[0], { difficulty: 'heroic', results: [] }] }),
      /no results/
    ]
  ];
  for (const [what, over, message] of refused) {
    it(`refuses ${what} and saves nothing`, () =>
      withTxn(async ({ q, asRole }) => {
        const own = await fixture(q);
        await q('savepoint before_save');
        await expect(save(asRole('service_role', null), own, over(own))).rejects.toMatchObject({
          code: 'P0001',
          message: expect.stringMatching(message)
        });
        await q('rollback to savepoint before_save');
        expect(await simsOf(q, own.playerId)).toEqual([]);
        expect(await simsOf(q, own.officerPlayer)).toEqual([]);
      }));
  }

  it('refuses a character that left the roster, and a team with loot switched off', async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await q('update public.players set archived_at = now() where id = $1', [own.playerId]);
      await expect(save(asRole('service_role', null), own)).rejects.toThrow(/No active roster character/);
    });
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      await q(`update public.team_settings set config = '{"features":{"loot":false}}' where team_id = $1`, [
        own.teamId
      ]);
      await expect(save(asRole('service_role', null), own)).rejects.toThrow(/does not use sims/);
    });
  });

  it('is for the bot only: neither function runs for a signed-in raider or a visitor', async () => {
    await withTxn(async ({ q }) => {
      const { rows } = await q(
        `select p.proname, r.role, has_function_privilege(r.role, p.oid, 'execute') as may
           from pg_proc p cross join (values ('anon'), ('authenticated'), ('service_role')) r(role)
          where p.pronamespace = 'public'::regnamespace and p.proname in ('discord_save_sims', 'record_character_sim')`
      );
      expect(rows).toHaveLength(6);
      for (const r of rows) expect([r.proname, r.role, r.may]).toEqual([r.proname, r.role, r.role === 'service_role']);
    });
  });
});
