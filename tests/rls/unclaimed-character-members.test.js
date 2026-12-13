// #1485: every active character belongs to a membership or to an unclaimed
// Member (players.name_id), and claiming either one brings the other along.
import { afterAll, describe, expect, it } from 'vitest';
import { pool, seedSignup, withTxn, OFFICER_T1, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const player = async (q, id) =>
  (await q('select team_id, team_member_id, name_id from public.players where id = $1', [id])).rows[0];
const name = async (q, id) => (await q('select label, team_member_id from public.names where id = $1', [id])).rows[0];
const addUnclaimed = async (q, nameRealm, teamId = 1) =>
  (
    await q(
      'insert into public.players (team_id, name_realm, class_spec_id) values ($1, $2, 1) returning id, name_id',
      [teamId, nameRealm]
    )
  ).rows[0];

describe('unclaimed characters and their Members', () => {
  it('gives every seeded character a Member named after it', async () => {
    await withTxn(async ({ q }) => {
      const { rows } = await q(
        `select p.name_realm, n.label from public.players p
           join public.names n on n.id = p.name_id and n.team_id = p.team_id
          where n.team_member_id is null order by p.id`
      );
      expect(rows.map((r) => r.label)).toEqual(rows.map((r) => r.name_realm.split('-')[0]));
      expect(rows.length).toBe(6);
    });
  });

  it('names a new Member after the character, or its whole name when the first one is taken', async () => {
    await withTxn(async ({ q }) => {
      const a = await addUnclaimed(q, 'Unclaimedtest-Illidan');
      const b = await addUnclaimed(q, 'Unclaimedtest-Area 52');
      expect((await name(q, a.name_id)).label).toBe('Unclaimedtest');
      expect((await name(q, b.name_id)).label).toBe('Unclaimedtest-Area 52');
    });
  });

  it('hands the character over when the Member is claimed', async () => {
    await withTxn(async ({ q, asUser }) => {
      const { name_id: nameId } = await player(q, 1);
      await asUser(RAIDER_T1, 'select public.claim_name(1, $1)', [nameId]);
      const p = await player(q, 1);
      expect(p.team_member_id).toBe(3);
      expect(p.name_id).toBeNull();
      expect((await name(q, nameId)).team_member_id).toBe(3);
    });
  });

  it('hands the Member over when the character is claimed by someone with no Member', async () => {
    await withTxn(async ({ q }) => {
      const { name_id: nameId } = await player(q, 2);
      const sibling = await addUnclaimed(q, 'Unclaimedalt-Illidan');
      await q('update public.players set name_id = $1 where id = $2', [nameId, sibling.id]);
      await q('update public.players set team_member_id = 3 where id = 2');
      expect((await name(q, nameId)).team_member_id).toBe(3);
      // The Member's other character goes with it.
      expect((await player(q, sibling.id)).team_member_id).toBe(3);
    });
  });

  it('removes the empty Member when the claimer already holds one', async () => {
    await withTxn(async ({ q }) => {
      const first = await player(q, 1);
      const second = await player(q, 2);
      await q('update public.names set team_member_id = 3 where id = $1', [first.name_id]);
      await q('update public.players set team_member_id = 3 where id = 2');
      expect(await name(q, second.name_id)).toBeUndefined();
    });
  });

  it('gives a character a new Member when its link is taken away or it moves team', async () => {
    await withTxn(async ({ q }) => {
      await q('update public.players set team_member_id = 3 where id = 1');
      await q('update public.players set team_member_id = null where id = 1');
      const unlinked = await player(q, 1);
      expect(unlinked.name_id).not.toBeNull();

      await q('update public.players set team_id = 2 where id = 1');
      const moved = await player(q, 1);
      expect(moved.name_id).not.toBe(unlinked.name_id);
      expect((await q('select team_id from public.names where id = $1', [moved.name_id])).rows[0].team_id).toBe(2);
    });
  });

  it("leaves the old team's Member alone when a character moves team and is linked in one write", async () => {
    await withTxn(async ({ q }) => {
      const { name_id: oldName } = await player(q, 1);
      await q('update public.players set team_id = 2, team_member_id = 4 where id = 1');
      expect((await name(q, oldName)).team_member_id).toBeNull();
      expect((await player(q, 1)).team_member_id).toBe(4);
    });
  });

  it('refuses to delete a Member that carries an active character', async () => {
    await withTxn(async ({ q }) => {
      const { name_id: nameId } = await player(q, 1);
      await expect(q('delete from public.names where id = $1', [nameId])).rejects.toThrow(/Remove the character first/);
    });
  });

  it('removes the Member with its last character, so nobody can claim the archived one, and re-adding makes a new one', async () => {
    await withTxn(async ({ q, asUser }) => {
      const { name_id: nameId } = await player(q, 1);
      const alt = await addUnclaimed(q, 'Archivealt-Illidan');
      await q('update public.players set name_id = $1 where id = $2', [nameId, alt.id]);

      // One character left under it: it stays.
      await asUser(OFFICER_T1, "select public.archive_player($1, 'other', 'an alt')", [alt.id]);
      expect(await name(q, nameId)).toBeDefined();

      await asUser(OFFICER_T1, "select public.archive_player(1, 'other', 'left for another guild')");
      expect(await name(q, nameId)).toBeUndefined();
      expect((await player(q, 1)).name_id).toBeNull();
      expect((await player(q, alt.id)).name_id).toBeNull();
      await expect(asUser(RAIDER_T1, 'select public.claim_name(1, $1)', [nameId])).rejects.toThrow(/not available/);

      await asUser(OFFICER_T1, 'select public.restore_player(1)');
      const back = await player(q, 1);
      expect(back.name_id).not.toBeNull();
      expect((await name(q, back.name_id)).label).toBe('Seedraider');
    });
  });

  it('refuses an active character with neither a membership nor a Member, or with both', async () => {
    await withTxn(async ({ q }) => {
      // Triggers off for this transaction only, so the rule itself is what refuses.
      await q("set local session_replication_role = 'replica'");
      await q('savepoint s');
      await expect(q('update public.players set name_id = null where id = 1')).rejects.toThrow(
        /players_active_character_has_member/
      );
      await q('rollback to savepoint s');
      await expect(q('update public.players set team_member_id = 3 where id = 1')).rejects.toThrow(
        /players_member_or_name/
      );
    });
  });
  // CodeRabbit on PR #2136.
  it('refuses putting a character under a Member someone claimed', async () => {
    await withTxn(async ({ q }) => {
      const first = await player(q, 1);
      await q('update public.names set team_member_id = 3 where id = $1', [first.name_id]);
      await expect(q('update public.players set name_id = $1 where id = 2', [first.name_id])).rejects.toThrow(
        /has been claimed/
      );
    });
  });

  it('gives a raider who claims the character on the current site its Member', async () => {
    await withTxn(async ({ q, asUser }) => {
      const { name_id: nameId } = await player(q, 2);
      await asUser(RAIDER_T1, 'select * from public.claim_character(1, $1)', ['Seedplayertwo-Illidan']);
      expect((await player(q, 2)).team_member_id).toBe(3);
      expect((await name(q, nameId)).team_member_id).toBe(3);
    });
  });

  it('refuses a Member from another team', async () => {
    await withTxn(async ({ q }) => {
      const hellfire = await player(q, 3);
      await expect(q('update public.players set name_id = $1 where id = 1', [hellfire.name_id])).rejects.toThrow(
        /not on this team/
      );
    });
  });

  it('makes no extra Member when a re-added character meets its own row', async () => {
    await withTxn(async ({ q }) => {
      const before = (await q('select count(*)::int as n from public.names')).rows[0].n;
      await q(
        `insert into public.players (team_id, name_realm, class_spec_id) values (1, 'Seed Raider-Illidan', 1)
         on conflict (team_id, name_realm_key) do update set class_spec_id = excluded.class_spec_id`
      );
      expect((await q('select count(*)::int as n from public.names')).rows[0].n).toBe(before);
    });
  });

  it('makes one Member, by the short name, when a removed unclaimed character is re-added from a signup', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, "select public.archive_player(1, 'other', 'left for another guild')");
      const before = (await q('select count(*)::int as n from public.names where team_id = 1')).rows[0].n;
      const signup = await seedSignup(q, { teamId: 1, nameRealm: 'Seedraider-Illidan' });
      const { rows } = await asUser(OFFICER_T1, 'select public.add_signup_to_roster($1) as id', [signup]);
      expect(rows[0].id).toBe(1);
      expect((await q('select count(*)::int as n from public.names where team_id = 1')).rows[0].n).toBe(before + 1);
      expect((await name(q, (await player(q, 1)).name_id)).label).toBe('Seedraider');
    });
  });

  it("brings the old Member's other characters, archived ones too, to a claimer who already holds a Member", async () => {
    await withTxn(async ({ q, asUser }) => {
      const first = await player(q, 1);
      const second = await player(q, 2);
      const archivedAlt = await addUnclaimed(q, 'Archivedalt-Illidan');
      const activeAlt = await addUnclaimed(q, 'Activealt-Illidan');
      await q('update public.players set name_id = $1 where id = any($2)', [
        second.name_id,
        [archivedAlt.id, activeAlt.id]
      ]);
      await asUser(OFFICER_T1, "select public.archive_player($1, 'other', 'an old alt')", [archivedAlt.id]);
      await q('update public.names set team_member_id = 3 where id = $1', [first.name_id]);
      await q('update public.players set team_member_id = 3 where id = 2');
      expect(await name(q, second.name_id)).toBeUndefined();
      expect((await player(q, archivedAlt.id)).team_member_id).toBe(3);
      expect((await player(q, activeAlt.id)).team_member_id).toBe(3);
    });
  });

  it('reports a character the same import brought along with its Member as linked', async () => {
    await withTxn(async ({ q }) => {
      const first = await player(q, 1);
      await q('update public.players set name_id = $1 where id = 2', [first.name_id]);
      const person = (await q('select id from public.people where auth_user_id = $1', [RAIDER_T1])).rows[0].id;
      await q('set local role service_role');
      const rows = (
        await q('select * from public.link_battlenet_roster_characters($1, $2::jsonb) order by player_id', [
          person,
          JSON.stringify([
            { name: 'Seedraider', realm: 'Illidan' },
            { name: 'Seedplayertwo', realm: 'Illidan' }
          ])
        ])
      ).rows;
      await q('reset role');
      expect(rows.map((r) => r.outcome)).toEqual(['linked', 'linked']);
    });
  });
});
