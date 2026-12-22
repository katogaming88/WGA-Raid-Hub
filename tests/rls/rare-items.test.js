// #2231 part 3 (20261222001740_rare_items.sql): an officer's Rare tag on an
// item, per team and season. view_loot reads it, manage_loot writes it, the
// site admin does both, no raider or other team sees it, and the trigger
// stamps who set it.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, OFFICER_T1, OFFICER_T2, RAIDER_T1, SITE_ADMIN, RLS_DENIED } from './helpers.js';

afterAll(() => pool.end());

const item = async (q) => (await q('select id from public.items order by id limit 1')).rows[0].id;
const tag = (run, itemId, rare = true) =>
  run(
    "insert into public.team_rare_items (team_id, season, item_id, rare) values (1, 'MID3', $1, $2) on conflict (team_id, season, item_id) do update set rare = excluded.rare returning set_by",
    [itemId, rare]
  );
const rows = (run) => run('select item_id, rare from public.team_rare_items where team_id = 1');

describe('team_rare_items', () => {
  it('lets a manage_loot officer tag, change and clear, stamping who set it', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      const person = (await asUser(OFFICER_T1, 'select public.my_person_id() as p')).rows[0].p;
      expect(person).not.toBeNull();
      expect((await tag(asUser.bind(null, OFFICER_T1), id)).rows[0].set_by).toBe(person);
      await tag(asUser.bind(null, OFFICER_T1), id, false);
      expect((await rows(asUser.bind(null, OFFICER_T1))).rows).toEqual([{ item_id: id, rare: false }]);
      await asUser(OFFICER_T1, 'delete from public.team_rare_items where team_id = 1');
      expect((await rows(q)).rows).toEqual([]);
    }));

  it('hides the tags from raiders and other teams, and refuses their writes', () =>
    withTxn(async ({ q, asUser, asAnon }) => {
      const id = await item(q);
      await tag(q, id);
      for (const uid of [RAIDER_T1, OFFICER_T2]) {
        expect((await rows(asUser.bind(null, uid))).rows).toEqual([]);
        await expect(tag(asUser.bind(null, uid), id)).rejects.toMatchObject({ code: RLS_DENIED });
      }
      await expect(rows(asAnon)).rejects.toMatchObject({ code: RLS_DENIED });
    }));

  it('lets an officer without manage_loot read the tags but not write them', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await tag(q, id);
      await q(
        "delete from public.team_rank_permissions where team_id = 1 and rank = 'officer' and permission = 'manage_loot'"
      );
      expect((await rows(asUser.bind(null, OFFICER_T1))).rows).toHaveLength(1);
      await expect(tag(asUser.bind(null, OFFICER_T1), id, false)).rejects.toMatchObject({ code: RLS_DENIED });
    }));

  it('lets the site admin read and write any team', () =>
    withTxn(async ({ q, asUser }) => {
      const id = await item(q);
      await tag(asUser.bind(null, SITE_ADMIN), id);
      expect((await rows(asUser.bind(null, SITE_ADMIN))).rows).toEqual([{ item_id: id, rare: true }]);
    }));
});
