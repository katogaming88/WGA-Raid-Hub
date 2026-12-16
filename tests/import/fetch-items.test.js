import { describe, it, expect } from 'vitest';
import { parseCsv, raidItems, raidItemsSql } from '../../scripts/fetch-items.js';
import { isStub } from '../../scripts/import/lib/wowhead.js';

// Importing the module is itself a check (#301): a stray require() made it throw
// before doing anything, and the direct-run guard keeps the fetches from running.

const SEASON = {
  instances: [1, 2],
  wclZoneId: 59,
  tokenSlots: { Matrix: 'Head', Framework: 'Hands' },
  curio: 'Titan Curio',
  mythTop: ["Xal'atath"]
};
const drop = (JournalEncounterID, ItemID) => ({ JournalEncounterID, ItemID });
const named = (ID, Display_lang, InventoryType) => ({ ID, Display_lang, InventoryType });
const kind = (ID, ClassID, SubclassID) => ({ ID, ClassID, SubclassID });

const tables = (over = {}) => ({
  JournalEncounter: [
    { ID: '10', Name_lang: 'Azhemoth', JournalInstanceID: '1' },
    { ID: '11', Name_lang: "Xal'atath", JournalInstanceID: '2' },
    { ID: '12', Name_lang: 'Old Boss', JournalInstanceID: '9' }
  ],
  JournalEncounterItem: [
    drop('10', '100'),
    drop('10', '101'),
    drop('11', '101'),
    drop('11', '102'),
    drop('10', '103'),
    drop('10', '104'),
    drop('10', '105'),
    drop('10', '106'),
    drop('12', '107')
  ],
  ItemSparse: [
    named('100', 'Robes', '20'),
    named('101', 'Great Cloak', '16'),
    named('102', 'Titan Curio', '0'),
    named('103', 'Ordercast Matrix', '0'),
    named('104', 'Fabled Titan Framework', '0'),
    named('105', 'Show Helm', '1'),
    named('106', 'Axe', '13'),
    named('107', 'Old Ring', '11')
  ],
  Item: [
    kind('100', '4', '1'),
    kind('101', '4', '1'),
    kind('102', '15', '0'),
    kind('103', '15', '0'),
    kind('104', '15', '0'),
    kind('105', '4', '5'),
    kind('106', '2', '0')
  ],
  ...over
});

describe('parseCsv', () => {
  it('keeps commas, doubled quotes and line breaks inside quoted fields', () => {
    expect(parseCsv('ID,Name\r\n1,"a, ""b""\nc"\r\n2,d\r\n')).toEqual([
      { ID: '1', Name: 'a, "b"\nc' },
      { ID: '2', Name: 'd' }
    ]);
  });
});

describe('raidItems', () => {
  it("takes the season's gear, tokens and curio with their bosses, and leaves the rest out", () => {
    const { items, skipped } = raidItems(SEASON, tables());
    expect(items.map((i) => [i.id, i.slot, i.armorType, i.bosses, i.mythTop])).toEqual([
      [100, 'Chest', 'Cloth', ['Azhemoth'], false],
      [101, 'Back', null, ['Azhemoth', "Xal'atath"], true],
      [102, 'Curio', null, ["Xal'atath"], true],
      [103, 'Head', 'Mail', ['Azhemoth'], false],
      [106, 'One-Hand', null, ['Azhemoth'], false]
    ]);
    expect(skipped).toEqual(['Fabled Titan Framework', 'Show Helm']);
  });

  it('stops when the game names no such item', () => {
    expect(() => raidItems(SEASON, tables({ ItemSparse: [] }))).toThrow(/No name in ItemSparse for 100/);
  });
});

describe('raidItemsSql', () => {
  it('quotes names and never replaces stored stats with an empty list', () => {
    const { items } = raidItems(SEASON, tables());
    const full = items.map((i) => ({ ...i, icon: 'x', isPtr: true, stats: [], mainStats: [], weaponSubtype: null }));
    const sql = raidItemsSql('MID3', SEASON, full);
    expect(sql).toContain("(101, 'Xal''atath')");
    expect(sql).toContain("case when excluded.main_stats = '[]' then items.main_stats");
    expect(sql).toContain(', 59 from incoming');
  });
});

describe('isStub', () => {
  it('is an item at level 1, not one whose level starts with 1', () => {
    expect(isStub({ tooltip: 'Item Level <!--ilvl-->1</span>' })).toBe(true);
    expect(isStub({ tooltip: 'Item Level <!--ilvl-->180</span>' })).toBe(false);
  });
});
