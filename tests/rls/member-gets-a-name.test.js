// #2201: everyone on a roster with an active character has a Member (a names
// row), given by the players_member_gets_name trigger and, for those already
// there, by the migration running give_member_name() over every membership.
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { pool, seedMember, seedPlayer, withTxn, OFFICER_T1, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const namesOf = async (q, memberId) =>
  (await q('select label, team_id, role from public.names where team_member_id = $1', [memberId])).rows;
const labelOf = async (q, memberId) => (await namesOf(q, memberId)).map((n) => n.label);

// The migration's own last statement, so the test and the deploy cannot drift.
const MIGRATIONS = new URL('../../supabase/migrations/', import.meta.url);
const FILE = readdirSync(MIGRATIONS).find((f) => f.endsWith('_member_gets_a_name.sql'));
const BACKFILL = readFileSync(new URL(FILE, MIGRATIONS), 'utf8').split('-- Everyone on a roster today.')[1];

// Memberships as they were before the trigger: characters, and no Name.
const unnamed = (q, memberId) => q('delete from public.names where team_member_id = $1', [memberId]);

// The paths that add a character each assert their own Name where they are
// tested: add-own-character, declare-season-signup, main-swap-requests,
// recruit-trials, team-invite-link-join and we-go-forever-team.
describe('a Member for everyone with a character (#2201)', () => {
  it('is made with their first character, named after it, with no role', async () => {
    await withTxn(async ({ q }) => {
      const { memberId } = await seedMember(q);
      expect(await namesOf(q, memberId)).toEqual([]);
      await seedPlayer(q, { memberId, nameRealm: 'Firstchar-Illidan' });
      expect(await namesOf(q, memberId)).toEqual([{ label: 'Firstchar', team_id: 1, role: null }]);
      await seedPlayer(q, { memberId, nameRealm: 'Secondchar-Illidan' });
      expect(await labelOf(q, memberId)).toEqual(['Firstchar']);
    });
  });

  it('takes a name nobody on the team has: the realm is added when the first name is taken', async () => {
    await withTxn(async ({ q }) => {
      const a = await seedMember(q);
      const b = await seedMember(q);
      await seedPlayer(q, { memberId: a.memberId, nameRealm: 'Samename-Illidan' });
      await seedPlayer(q, { memberId: b.memberId, nameRealm: 'Samename-Area 52' });
      expect(await labelOf(q, a.memberId)).toEqual(['Samename']);
      expect(await labelOf(q, b.memberId)).toEqual(['Samename-Area 52']);
    });
  });

  it('comes with the character when they claim one that already has a Member', async () => {
    await withTxn(async ({ q, asUser }) => {
      const { memberId, uid } = await seedMember(q);
      const id = await seedPlayer(q, { teamId: 1, nameRealm: 'Waiting-Illidan' });
      await q(
        "update public.names set label = 'Officer typed' where id = (select name_id from players where id = $1)",
        [id]
      );
      await asUser(uid, "select public.claim_character(1, 'Waiting-Illidan')");
      expect(await labelOf(q, memberId)).toEqual(['Officer typed']);
    });
  });

  it('is there again after an officer brings back someone who had none', async () => {
    await withTxn(async ({ q, asUser }) => {
      const { memberId } = await seedMember(q);
      const id = await seedPlayer(q, { memberId, nameRealm: 'Comeback-Illidan' });
      await unnamed(q, memberId);
      await asUser(OFFICER_T1, "select public.archive_team_member(1, $1, 'other', null)", [memberId]);
      expect(await labelOf(q, memberId)).toEqual([]);
      await asUser(OFFICER_T1, 'select public.restore_player($1)', [id]);
      expect(await labelOf(q, memberId)).toEqual(['Comeback']);
    });
  });

  it('cannot be called from the site', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, 'select public.give_member_name(3)')).rejects.toThrow('permission denied');
    });
    await withTxn(async ({ asUser }) => {
      await expect(asUser(RAIDER_T1, 'select public.give_member_name(3)')).rejects.toThrow('permission denied');
    });
  });
});

describe('the backfill', () => {
  it('names each member after their main: its nickname, else its character name', async () => {
    await withTxn(async ({ q }) => {
      // The character the membership names leads, though it joined later.
      const main = await seedMember(q);
      const alt = await seedPlayer(q, { memberId: main.memberId, nameRealm: 'Earlyalt-Illidan' });
      const named = await seedPlayer(q, { memberId: main.memberId, nameRealm: 'Realmain-Area 52' });
      await q("update public.players set join_date = '2026-01-01' where id = $1", [alt]);
      await q("update public.players set join_date = '2026-05-01', nickname = ' Nick ' where id = $1", [named]);
      await q("update public.team_members set name_realm = 'Realmain-Area52' where id = $1", [main.memberId]);

      // With none named, the earliest joined leads.
      const early = await seedMember(q);
      const late = await seedPlayer(q, { memberId: early.memberId, nameRealm: 'Joinedlate-Illidan' });
      const first = await seedPlayer(q, { memberId: early.memberId, nameRealm: 'Joinedfirst-Illidan' });
      await q("update public.players set join_date = '2026-05-01' where id = $1", [late]);
      await q("update public.players set join_date = '2026-01-01' where id = $1", [first]);

      // A nickname the team already has gives way to the character's name.
      const clash = await seedMember(q);
      const clashing = await seedPlayer(q, { memberId: clash.memberId, nameRealm: 'Clashing-Illidan' });
      await q("update public.players set nickname = 'nick' where id = $1", [clashing]);

      for (const m of [main, early, clash]) await unnamed(q, m.memberId);
      await q(BACKFILL);
      expect(await labelOf(q, main.memberId)).toEqual(['Nick']);
      expect(await labelOf(q, early.memberId)).toEqual(['Joinedfirst']);
      expect(await labelOf(q, clash.memberId)).toEqual(['Clashing']);
    });
  });

  it('leaves alone a Name already held, an ended membership, and a member with no character', async () => {
    await withTxn(async ({ q }) => {
      const held = await seedMember(q);
      await seedPlayer(q, { memberId: held.memberId, nameRealm: 'Heldchar-Illidan' });
      await q("update public.names set label = 'My own pick' where team_member_id = $1", [held.memberId]);

      const ended = await seedMember(q);
      await seedPlayer(q, { memberId: ended.memberId });
      await unnamed(q, ended.memberId);
      await q('update public.team_members set archived_at = now() where id = $1', [ended.memberId]);

      const noCharacter = await seedMember(q);
      const onlyArchived = await seedMember(q);
      await seedPlayer(q, { memberId: onlyArchived.memberId, archivedAt: new Date() });

      await q(BACKFILL);
      expect(await labelOf(q, held.memberId)).toEqual(['My own pick']);
      for (const m of [ended, noCharacter, onlyArchived]) expect(await labelOf(q, m.memberId)).toEqual([]);
      // And nobody on any roster is left without one.
      const { rows } = await q(
        `select tm.id from public.team_members tm
          where tm.archived_at is null
            and exists (select 1 from public.players p where p.team_member_id = tm.id and p.archived_at is null)
            and not exists (select 1 from public.names n where n.team_member_id = tm.id)`
      );
      expect(rows).toEqual([]);
    });
  });
});
