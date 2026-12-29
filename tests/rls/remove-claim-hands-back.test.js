// #2346: Remove claim (an officer clearing names.team_member_id) puts the
// Member back to how it was before the claim, characters included.
import { afterAll, describe, expect, it } from 'vitest';
import { pool, seedMember, seedPlayer, seedTeam, withTxn, OFFICER_T1, RAIDER_T1, SITE_ADMIN } from './helpers.js';

afterAll(() => pool.end());

const player = async (q, id) =>
  (await q('select team_member_id, name_id, archived_at from public.players where id = $1', [id])).rows[0];
const nameRow = async (q, id) => (await q('select * from public.names where id = $1', [id])).rows[0];
const held = async (q, memberId) =>
  (await q('select id, label from public.names where team_member_id = $1', [memberId])).rows[0];
const claim = (asUser, uid, teamId, nameId) => asUser(uid, 'select public.claim_name($1, $2)', [teamId, nameId]);
const removeClaim = (asUser, uid, nameId) =>
  asUser(uid, 'update public.names set team_member_id = null where id = $1 returning id', [nameId]);

// A team with one unclaimed character, Ashblade, on its Member.
async function fixture(q) {
  const team = await seedTeam(q);
  const ash = await seedPlayer(q, { teamId: team.teamId, nameRealm: 'Ashblade-Sandbox' });
  return { ...team, ash, nameId: (await player(q, ash)).name_id };
}

const swap = (q, { teamId, memberId, from, to = null, status, toName = 'Voxle-Tichondrius' }) =>
  q(
    `insert into public.main_swap_requests (team_id, person_id, from_player_id, name_realm, status, approved_player_id, reviewed_at)
     select $1, person_id, $3, $4, $5, $6, case when $5 = 'approved' then now() end from public.team_members where id = $2 returning id`,
    [teamId, memberId, from, toName, status, to]
  ).then((r) => r.rows[0].id);

describe('Remove claim', () => {
  it('puts the Member back with its character, for someone else to claim', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      expect((await nameRow(q, t.nameId)).claimed_player_ids).toEqual([t.ash]);

      expect((await removeClaim(asUser, t.officer.uid, t.nameId)).rowCount).toBe(1);
      expect(await player(q, t.ash)).toEqual({ team_member_id: null, name_id: t.nameId, archived_at: null });
      expect(await nameRow(q, t.nameId)).toMatchObject({
        label: 'Ashblade',
        team_member_id: null,
        claimed_player_ids: null,
        claim_removed_member_id: t.raider.memberId
      });
      expect(await held(q, t.raider.memberId)).toBeUndefined();
      // Still on the team, still signed in as themselves.
      const { rows } = await q('select archived_at, auth_user_id from public.team_members where id = $1', [
        t.raider.memberId
      ]);
      expect(rows).toEqual([{ archived_at: null, auth_user_id: t.raider.uid }]);

      const other = await seedMember(q, { teamId: t.teamId });
      await q('update public.names set team_member_id = $1 where id = $2', [other.memberId, t.nameId]);
      expect((await player(q, t.ash)).team_member_id).toBe(other.memberId);
      // The first person is still told, until they hold a Member.
      expect((await nameRow(q, t.nameId)).claim_removed_member_id).toBe(t.raider.memberId);
    });
  });

  it('hands back a character claimed by its own name, with the others on its Member', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      const alt = await seedPlayer(q, { teamId: t.teamId, nameRealm: 'Ashalt-Sandbox' });
      const altName = (await player(q, alt)).name_id;
      await q('update public.players set name_id = $1 where id = $2', [t.nameId, alt]);
      await q('delete from public.names where id = $1', [altName]);

      await asUser(t.raider.uid, 'select * from public.claim_character($1, $2)', [t.teamId, 'Ashblade-Sandbox']);
      expect((await nameRow(q, t.nameId)).claimed_player_ids.sort()).toEqual([t.ash, alt].sort());
      await removeClaim(asUser, t.officer.uid, t.nameId);
      for (const id of [t.ash, alt]) {
        expect(await player(q, id)).toEqual({ team_member_id: null, name_id: t.nameId, archived_at: null });
      }
    });
  });

  it('leaves a character they added themselves with them, on a Member of their own', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const voxle = await seedPlayer(q, {
        teamId: t.teamId,
        memberId: t.raider.memberId,
        nameRealm: 'Voxle-Tichondrius'
      });
      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect((await player(q, t.ash)).name_id).toBe(t.nameId);
      expect((await player(q, voxle)).team_member_id).toBe(t.raider.memberId);
      expect((await held(q, t.raider.memberId)).label).toBe('Voxle');
    });
  });

  it('brings back a claimed character their main swap archived', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const voxle = await seedPlayer(q, {
        teamId: t.teamId,
        memberId: t.raider.memberId,
        nameRealm: 'Voxle-Tichondrius'
      });
      await swap(q, {
        teamId: t.teamId,
        memberId: t.raider.memberId,
        from: t.ash,
        to: voxle,
        status: 'approved'
      });
      await q(
        'update public.players set archived_at = now(), wishlist_allowed = true, bis_allowed = true where id = $1',
        [t.ash]
      );

      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect(await player(q, t.ash)).toEqual({ team_member_id: null, name_id: t.nameId, archived_at: null });
      const flags = await q('select wishlist_allowed, bis_allowed from public.players where id = $1', [t.ash]);
      expect(flags.rows).toEqual([{ wishlist_allowed: false, bis_allowed: false }]);
      expect(await player(q, voxle)).toMatchObject({ team_member_id: t.raider.memberId, archived_at: null });
      expect((await held(q, t.raider.memberId)).label).toBe('Voxle');
    });
  });

  // Fresh-agent review: the first swap's character needn't still be active.
  for (const [label, third] of [
    ['a second main swap', true],
    ['an officer removing the new one', false]
  ]) {
    it(`brings it back after a main swap and then ${label}`, async () => {
      await withTxn(async ({ q, asUser }) => {
        const t = await fixture(q);
        await claim(asUser, t.raider.uid, t.teamId, t.nameId);
        const own = { teamId: t.teamId, memberId: t.raider.memberId };
        const voxle = await seedPlayer(q, { ...own, nameRealm: 'Voxle-Tichondrius' });
        await swap(q, { ...own, from: t.ash, to: voxle, status: 'approved' });
        await q('update public.players set archived_at = now() where id = $1', [t.ash]);
        if (third) {
          const next = await seedPlayer(q, { ...own, nameRealm: 'Third-Tichondrius' });
          await swap(q, { ...own, from: voxle, to: next, status: 'approved', toName: 'Third-Tichondrius' });
        }
        await q('update public.players set archived_at = now() where id = $1', [voxle]);
        await removeClaim(asUser, t.officer.uid, t.nameId);
        expect(await player(q, t.ash)).toEqual({ team_member_id: null, name_id: t.nameId, archived_at: null });
        expect((await player(q, voxle)).team_member_id).toBe(t.raider.memberId);
        expect((await held(q, t.raider.memberId))?.label).toBe(third ? 'Third' : undefined);
      });
    });
  }

  it('leaves it archived when an officer removed it while a main swap waited', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const own = { teamId: t.teamId, memberId: t.raider.memberId };
      const id = await swap(q, { ...own, from: t.ash, status: 'pending' });
      await seedPlayer(q, { ...own, nameRealm: 'Voxle-Tichondrius' });
      await q('update public.players set archived_at = now() where id = $1', [t.ash]);
      const { rows } = await q('select status from public.main_swap_requests where id = $1', [id]);
      expect(rows).toEqual([{ status: 'approved' }]);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect((await player(q, t.ash)).archived_at).not.toBeNull();
    });
  });

  it('leaves it archived when an officer archived it again after an older swap', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const voxle = await seedPlayer(q, {
        teamId: t.teamId,
        memberId: t.raider.memberId,
        nameRealm: 'Voxle-Tichondrius'
      });
      const id = await swap(q, {
        teamId: t.teamId,
        memberId: t.raider.memberId,
        from: t.ash,
        to: voxle,
        status: 'approved'
      });
      await q("update public.main_swap_requests set reviewed_at = now() - interval '1 day' where id = $1", [id]);
      await q('update public.players set archived_at = now() where id = $1', [t.ash]);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect((await player(q, t.ash)).archived_at).not.toBeNull();
    });
  });

  it('writes the audit row with the change', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      const { rows } = await q(
        "select actor_id, target_id, detail from public.audit_log where team_id = $1 and action = 'Name Claim Removed'",
        [t.teamId]
      );
      expect(rows).toEqual([
        {
          actor_id: t.officer.uid,
          target_id: t.nameId,
          detail: { label: 'Ashblade', team_member_id: t.raider.memberId }
        }
      ]);
    });
  });

  it('works for a site admin', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      expect((await removeClaim(asUser, SITE_ADMIN, t.nameId)).rowCount).toBe(1);
      expect((await player(q, t.ash)).name_id).toBe(t.nameId);
    });
  });

  it('leaves a claimed character an officer archived off the Member, and with no one', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      await q('update public.players set archived_at = now() where id = $1', [t.ash]);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      const p = await player(q, t.ash);
      expect(p).toMatchObject({ team_member_id: null, name_id: null });
      expect(p.archived_at).not.toBeNull();
    });
  });

  it('cancels a main swap still waiting from the character', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const id = await swap(q, { teamId: t.teamId, memberId: t.raider.memberId, from: t.ash, status: 'pending' });
      await removeClaim(asUser, t.officer.uid, t.nameId);
      const { rows } = await q('select status, officer_note from public.main_swap_requests where id = $1', [id]);
      expect(rows).toEqual([{ status: 'cancelled', officer_note: 'Claim removed' }]);
    });
  });

  it('keeps every active character on a Member claimed before this was recorded', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      await q('update public.names set claimed_player_ids = null where id = $1', [t.nameId]);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect((await player(q, t.ash)).name_id).toBe(t.nameId);
      expect(await held(q, t.raider.memberId)).toBeUndefined();
    });
  });

  it('puts a bare Member back bare', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      const { id } = (await q("insert into public.names (team_id, label) values ($1, 'Bryn') returning id", [t.teamId]))
        .rows[0];
      await claim(asUser, t.raider.uid, t.teamId, id);
      expect((await nameRow(q, id)).claimed_player_ids).toEqual([]);
      const own = await seedPlayer(q, { teamId: t.teamId, memberId: t.raider.memberId, nameRealm: 'Brynden-Illidan' });
      await removeClaim(asUser, t.officer.uid, id);
      expect((await player(q, own)).team_member_id).toBe(t.raider.memberId);
      expect((await held(q, t.raider.memberId)).label).toBe('Brynden');
    });
  });

  it('never moves a character that belongs to someone else', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      const other = await seedMember(q, { teamId: t.teamId });
      const theirs = await seedPlayer(q, { teamId: t.teamId, memberId: other.memberId, nameRealm: 'Theirs-Illidan' });
      await q('update public.names set claimed_player_ids = array[$1, $2]::integer[] where id = $3', [
        t.ash,
        theirs,
        t.nameId
      ]);
      await removeClaim(asUser, t.officer.uid, t.nameId);
      expect((await player(q, theirs)).team_member_id).toBe(other.memberId);
    });
  });

  it('names only the latest removed claim', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await fixture(q);
      const second = await seedPlayer(q, { teamId: t.teamId, nameRealm: 'Second-Sandbox' });
      const secondName = (await player(q, second)).name_id;
      for (const id of [t.nameId, secondName]) {
        await claim(asUser, t.raider.uid, t.teamId, id);
        await removeClaim(asUser, t.officer.uid, id);
      }
      const { rows } = await q('select id from public.names where claim_removed_member_id = $1', [t.raider.memberId]);
      expect(rows).toEqual([{ id: secondName }]);
    });
  });

  it('is refused for a raider, another team’s officer and signed out', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const t = await fixture(q);
      await claim(asUser, t.raider.uid, t.teamId, t.nameId);
      expect((await removeClaim(asUser, RAIDER_T1, t.nameId)).rowCount).toBe(0);
      expect((await removeClaim(asUser, t.raider.uid, t.nameId)).rowCount).toBe(0);
      expect((await removeClaim(asUser, OFFICER_T1, t.nameId)).rowCount).toBe(0);
      const signedOut = await asAnon('update public.names set team_member_id = null where id = $1 returning id', [
        t.nameId
      ]);
      expect(signedOut.rowCount).toBe(0);
      expect((await nameRow(q, t.nameId)).team_member_id).toBe(t.raider.memberId);
      expect((await player(q, t.ash)).team_member_id).toBe(t.raider.memberId);
    });
  });
});
