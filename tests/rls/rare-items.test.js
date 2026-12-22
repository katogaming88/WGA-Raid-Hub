// #2231 part 3 (20261222001740_rare_items.sql): an officer's Rare tag on an
// item, per team and season. view_loot or manage_loot reads it, manage_loot writes it through
// set_rare_item() (which stamps who and when and writes the audit log), the
// site admin does both, no raider or other team sees it, and no one writes
// the table directly.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, OFFICER_T1, OFFICER_T2, RAIDER_T1, SITE_ADMIN, RLS_DENIED } from './helpers.js';

afterAll(() => pool.end());

const item = async (q) => (await q('select id from public.items order by id limit 1')).rows[0].id;
const set = (run, itemId, rare = true, season = 'MID3') =>
  run('select public.set_rare_item(1, $1, $2, $3)', [season, itemId, rare]);
const rows = (run) => run('select item_id, rare, set_by from public.team_rare_items where team_id = 1');
const logged = (q) =>
  q("select detail->>'rare' as rare from public.audit_log where team_id = 1 and action = 'Rare Item Set' order by id");
// Each direct write a signed-in caller might try, refused by the table grant.
const directWrites = (itemId) => [
  ["insert into public.team_rare_items (team_id, season, item_id, rare) values (1, 'MID3', $1, false)", [itemId]],
  ['update public.team_rare_items set rare = false where team_id = 1 and item_id = $1', [itemId]],
  ['delete from public.team_rare_items where team_id = 1 and item_id = $1', [itemId]]
];

describe('team_rare_items', () => {
  it('lets a manage_loot officer tag, change and clear, stamping and logging each', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      const person = (await asUser(OFFICER_T1, 'select public.my_person_id() as p')).rows[0].p;
      expect(person).not.toBeNull();
      const run = asUser.bind(null, OFFICER_T1);
      await set(run, id);
      await set(run, id, false);
      expect((await rows(run)).rows).toEqual([{ item_id: id, rare: false, set_by: person }]);
      await set(run, id, null);
      expect((await rows(q)).rows).toEqual([]);
      // A clear with nothing to clear logs nothing.
      await set(run, id, null);
      expect((await logged(q)).rows.map((r) => r.rare)).toEqual(['true', 'false', null]);
    }));

  it('keeps when a call was made when the person who made it is deleted', () =>
    withTxn(async ({ q }) => {
      const id = await item(q);
      const person = (await q("insert into public.people (discord_id) values ('discord-2268-rare') returning id"))
        .rows[0].id;
      await q(
        "insert into public.team_rare_items (team_id, season, item_id, rare, set_by, set_at) values (1, 'MID3', $1, true, $2, '2026-01-01T00:00:00Z')",
        [id, person]
      );
      await q('delete from public.people where id = $1', [person]);
      const after = (await q('select set_by, set_at from public.team_rare_items where team_id = 1')).rows[0];
      expect(after.set_by).toBeNull();
      expect(after.set_at.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    }));

  it('turns down an unknown team, item or season in plain words', () =>
    withTxn(async ({ asUser }) => {
      await expect(asUser(SITE_ADMIN, "select public.set_rare_item(-1, 'MID3', 1, true)")).rejects.toThrow(
        'That team is not in the team list'
      );
      const run = asUser.bind(null, OFFICER_T1);
      await expect(set(run, -1)).rejects.toThrow('That item is not in the item list');
      await expect(set(run, 1, true, 'NOPE')).rejects.toThrow('That season is not in the season list');
    }));

  it('hides the tags from raiders and other teams, and refuses their writes', () =>
    withTxn(async ({ q, asUser, asAnon }) => {
      const id = await item(q);
      await set(asUser.bind(null, OFFICER_T1), id);
      for (const uid of [RAIDER_T1, OFFICER_T2]) {
        const run = asUser.bind(null, uid);
        expect((await rows(run)).rows).toEqual([]);
        await expect(set(run, id, false)).rejects.toThrow('Not authorized');
        await expect(set(run, id, null)).rejects.toThrow('Not authorized');
      }
      await expect(rows(asAnon)).rejects.toMatchObject({ code: RLS_DENIED });
      await expect(set(asAnon, id, false)).rejects.toMatchObject({ code: RLS_DENIED });
      expect((await rows(q)).rows).toMatchObject([{ item_id: id, rare: true }]);
    }));

  it('lets an officer with manage_loot but not view_loot read the tags they set', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await q(
        "delete from public.team_rank_permissions where team_id = 1 and rank = 'officer' and permission = 'view_loot'"
      );
      const run = asUser.bind(null, OFFICER_T1);
      await set(run, id);
      expect((await rows(run)).rows).toMatchObject([{ item_id: id, rare: true }]);
    }));

  it('lets an officer without manage_loot read the tags but not write them', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await set(asUser.bind(null, OFFICER_T1), id);
      await q(
        "delete from public.team_rank_permissions where team_id = 1 and rank = 'officer' and permission = 'manage_loot'"
      );
      const run = asUser.bind(null, OFFICER_T1);
      expect((await rows(run)).rows).toHaveLength(1);
      await expect(set(run, id, false)).rejects.toThrow('Not authorized');
      await expect(set(run, id, null)).rejects.toThrow('Not authorized');
      expect((await rows(q)).rows).toMatchObject([{ item_id: id, rare: true }]);
    }));

  it('refuses every direct write, even from a manage_loot officer', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await set(asUser.bind(null, OFFICER_T1), id);
      for (const uid of [OFFICER_T1, RAIDER_T1, SITE_ADMIN]) {
        for (const [sql, params] of directWrites(id)) {
          await expect(asUser(uid, sql, params)).rejects.toMatchObject({ code: RLS_DENIED });
        }
      }
      expect((await rows(q)).rows).toMatchObject([{ item_id: id, rare: true }]);
    }));

  it('lets the site admin read and write any team', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await set(asUser.bind(null, SITE_ADMIN), id);
      expect((await rows(asUser.bind(null, SITE_ADMIN))).rows).toMatchObject([{ item_id: id, rare: true }]);
    }));
});
