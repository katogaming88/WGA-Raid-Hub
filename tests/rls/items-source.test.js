// #1166: items.source and item_seasons, and the SQL scripts/dungeon-items-sql.js
// writes for them.
import { describe, it, expect } from 'vitest';
import { pool, seedSeason } from './helpers.js';
import { dungeonItemsSql } from '../../scripts/dungeon-items-sql.js';

async function inTxn(fn) {
  const client = await pool.connect();
  const q = (text, params) => client.query(text, params);
  try {
    await q('begin');
    await seedSeason(q, 'src-test');
    await seedSeason(q, 'src-next');
    return await fn(q);
  } finally {
    await q('rollback');
    client.release();
  }
}

// The generated file wraps itself in begin/commit; inside the test's own
// transaction those two lines go (the temp table is dropped by hand), so the rollback still undoes it all.
const run = (q, items, season, source = 'dungeon') =>
  q(
    dungeonItemsSql({ season, source, items }, {})
      .replace(/^begin;$/m, '')
      .replace(/^commit;$/m, 'drop table incoming;')
  );

const item = (id, name, slot = 'Back') => ({ id, name, slot, armorType: null, dungeon: 'Testing' });
const seasonsOf = async (q, wowId) =>
  (
    await q(
      `select s.season from public.item_seasons s join public.items i on i.id = s.item_id
       where i.wow_item_id = $1 order by 1`,
      [wowId]
    )
  ).rows.map((r) => r.season);

describe('items.source', () => {
  it('reads raid for every existing item, and refuses a source outside raid, dungeon and crafted', async () => {
    await inTxn(async (q) => {
      const { rows } = await q("select count(*)::int as n from public.items where source <> 'raid'");
      expect(rows[0].n).toBe(0);
    });
    await expect(
      inTxn((q) => q("insert into public.items (id, name, slot, source) values (950, 'X', 'Back', 'vendor')"))
    ).rejects.toThrow(/items_source_check/);
  });
});

describe('item_seasons', () => {
  it('holds one row per item and season, and only for a season that exists', async () => {
    await expect(
      inTxn(async (q) => {
        await q("insert into public.items (id, name, slot, source) values (950, 'X', 'Back', 'dungeon')");
        await q("insert into public.item_seasons values (950, 'src-test')");
        await q("insert into public.item_seasons values (950, 'src-test')");
      })
    ).rejects.toThrow(/item_seasons_pkey/);
    await expect(
      inTxn(async (q) => {
        await q("insert into public.items (id, name, slot, source) values (950, 'X', 'Back', 'dungeon')");
        await q("insert into public.item_seasons values (950, 'no-such-season')");
      })
    ).rejects.toThrow(/item_seasons_season_fkey/);
  });
});

describe('the dungeon import SQL', () => {
  it('adds new items as dungeon items under the season, and a second run changes nothing', async () => {
    await inTxn(async (q) => {
      await run(q, [item(960001, 'Import Test Cloak')], 'src-test');
      await run(q, [item(960001, 'Import Test Cloak')], 'src-test');
      const { rows } = await q('select source, dungeon from public.items where wow_item_id = 960001');
      expect(rows).toEqual([{ source: 'dungeon', dungeon: 'Testing' }]);
      expect(await seasonsOf(q, 960001)).toEqual(['src-test']);
    });
  });

  it('adds only the new season when a dungeon item returns in a later season', async () => {
    await inTxn(async (q) => {
      await run(q, [item(960001, 'Import Test Cloak')], 'src-test');
      await run(q, [item(960001, 'Import Test Cloak')], 'src-next');
      expect((await q('select count(*)::int as n from public.items where wow_item_id = 960001')).rows[0].n).toBe(1);
      expect(await seasonsOf(q, 960001)).toEqual(['src-next', 'src-test']);
    });
  });

  it('stops and undoes the run when an item clashes on name with another item', async () => {
    await expect(
      inTxn(async (q) => {
        await q(
          "insert into public.items (id, wow_item_id, name, slot) values (961, 960002, 'Import Test Belt', 'Waist')"
        );
        await run(q, [item(960003, 'Import Test Belt', 'Waist')], 'src-test');
      })
    ).rejects.toThrow(/Not in the catalog as a dungeon item/);
  });

  it('refuses to file a raid item under a season', async () => {
    await expect(
      inTxn(async (q) => {
        await q(
          "insert into public.items (id, wow_item_id, name, slot) values (962, 960004, 'Import Test Raid Item', 'Head')"
        );
        await run(q, [item(960004, 'Import Test Raid Item', 'Head')], 'src-test');
      })
    ).rejects.toThrow(/Not in the catalog as a dungeon item/);
  });
});

describe('crafted items belong to the expansion (#1335)', () => {
  it("files a crafted list under the season's expansion, with no season links", async () => {
    await inTxn(async (q) => {
      await q("update public.seasons set expansion = 'Testexp' where code in ('src-test', 'src-next')");
      await run(q, [item(960010, 'Import Test Crafted Ring', 'Finger')], 'src-test', 'crafted');
      const { rows } = await q('select source, expansion from public.items where wow_item_id = 960010');
      expect(rows).toEqual([{ source: 'crafted', expansion: 'Testexp' }]);
      expect(await seasonsOf(q, 960010)).toEqual([]);
    });
  });

  it('carries the profession and the wear requirement, and fills them on an item already there (#2222)', async () => {
    await inTxn(async (q) => {
      await q("update public.seasons set expansion = 'Testexp' where code = 'src-test'");
      const goggles = { ...item(960013, 'Import Test Goggles', 'Head'), dungeon: 'Engineering' };
      const read = async () =>
        (await q('select crafting_profession, wear_needs_profession from public.items where wow_item_id = 960013'))
          .rows[0];
      await run(q, [goggles], 'src-test', 'crafted');
      expect(await read()).toEqual({ crafting_profession: 'Engineering', wear_needs_profession: false });
      await run(q, [{ ...goggles, needsProfession: true }], 'src-test', 'crafted');
      expect(await read()).toEqual({ crafting_profession: 'Engineering', wear_needs_profession: true });
    });
  });

  it('fills the dungeon on an item already there, and refuses one on any other item (#2222)', async () => {
    await inTxn(async (q) => {
      await q(
        "insert into public.items (id, wow_item_id, name, slot, source) values (966, 960014, 'V', 'Back', 'dungeon')"
      );
      await run(q, [item(960014, 'V')], 'src-test');
      expect((await q('select dungeon from public.items where id = 966')).rows[0].dungeon).toBe('Testing');
    });
    await expect(
      inTxn((q) => q("insert into public.items (id, name, slot, dungeon) values (967, 'W', 'Back', 'Iron Docks')"))
    ).rejects.toThrow(/items_dungeon_source_only/);
  });

  it('refuses a profession on an item that is not crafted, and one without the other (#2222)', async () => {
    const add = (source, expansion, profession, needs) =>
      inTxn((q) =>
        q(
          `insert into public.items (id, name, slot, source, expansion, crafting_profession, wear_needs_profession)
           values (965, 'Z', 'Back', $1, $2, $3, $4)`,
          [source, expansion, profession, needs]
        )
      );
    await expect(add('raid', null, 'Tailoring', false)).rejects.toThrow(/items_profession_crafted_only/);
    await expect(add('crafted', 'Testexp', 'Tailoring', null)).rejects.toThrow(/items_profession_crafted_only/);
    await expect(add('crafted', 'Testexp', null, true)).rejects.toThrow(/items_profession_crafted_only/);
  });

  it('stops the run when the season has no expansion', async () => {
    await expect(
      inTxn((q) => run(q, [item(960011, 'Import Test Crafted Neck', 'Neck')], 'src-test', 'crafted'))
    ).rejects.toThrow(/has no expansion set/);
  });

  it('stops a crafted list that names a dungeon item', async () => {
    await expect(
      inTxn(async (q) => {
        await q("update public.seasons set expansion = 'Testexp' where code = 'src-test'");
        await run(q, [item(960012, 'Import Test Mixed Cloak')], 'src-test');
        await run(q, [item(960012, 'Import Test Mixed Cloak')], 'src-test', 'crafted');
      })
    ).rejects.toThrow(/Not in the catalog as a crafted item/);
  });

  it('refuses a crafted item without an expansion, and an expansion on any other item', async () => {
    await expect(
      inTxn((q) => q("insert into public.items (id, name, slot, source) values (963, 'X', 'Back', 'crafted')"))
    ).rejects.toThrow(/items_expansion_crafted_only/);
    await expect(
      inTxn((q) =>
        q(
          "insert into public.items (id, name, slot, source, expansion) values (964, 'Y', 'Back', 'dungeon', 'Testexp')"
        )
      )
    ).rejects.toThrow(/items_expansion_crafted_only/);
  });
});
