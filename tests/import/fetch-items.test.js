import { describe, it, expect } from 'vitest';
import { parseCsv, raidItems, raidItemsSql, tierPieces } from '../../scripts/fetch-items.js';
import { isStub } from '../../scripts/import/lib/wowhead.js';

// Importing the module is itself a check (#301): a stray require() made it throw
// before doing anything, and the direct-run guard keeps the fetches from running.

const SEASON = {
  instances: [1, 2],
  wclZoneId: 59,
  tokenSlots: { Matrix: 'Head', Framework: 'Hands' },
  curio: 'Titan Curio',
  tierPieces: [200, 300],
  fabled: 'Fabled Titan Framework',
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
  it("takes the season's gear, tokens, curio and Fabled drop with their bosses, and leaves the rest out", () => {
    const { items, skipped } = raidItems(SEASON, tables());
    expect(items.map((i) => [i.id, i.slot, i.armorType, i.bosses, i.mythTop])).toEqual([
      [100, 'Chest', 'Cloth', ['Azhemoth'], false],
      [101, 'Back', null, ['Azhemoth', "Xal'atath"], true],
      [102, 'Curio', null, ["Xal'atath"], true],
      [103, 'Head', 'Mail', ['Azhemoth'], false],
      [104, 'Fabled', null, ['Azhemoth'], false],
      [106, 'One-Hand', null, ['Azhemoth'], false]
    ]);
    expect(skipped).toEqual(['Show Helm']);
  });

  it('stops when the game names no such item', () => {
    expect(() => raidItems(SEASON, tables({ ItemSparse: [] }))).toThrow(/No name in ItemSparse for 100/);
  });
});

describe('tierPieces', () => {
  // Every class's armor type, in the game's class order: 1 cloth to 4 plate.
  const ARMOR = [4, 4, 3, 2, 1, 4, 3, 1, 1, 2, 2, 2, 3];
  const NAMES = { 1: 'Cloth', 2: 'Leather', 3: 'Mail', 4: 'Plate' };
  const tokens = [1, 2, 3, 4].flatMap((a) =>
    ['Head', 'Hands'].map((slot, s) => ({ id: a * 10 + s, slot, armorType: NAMES[a], isToken: true }))
  );
  const piece = (c, s) => ({
    ...named(String(200 + c * 2 + s), `Piece ${c}-${s}`, s ? '10' : '1'),
    ItemSet: '5',
    AllowableClass: String(2 ** c)
  });
  const sets = {
    ItemSparse: [
      ...ARMOR.flatMap((_, c) => [piece(c, 0), piece(c, 1)]),
      { ...named('290', 'Matching Cloak', '16'), ItemSet: '0', AllowableClass: '1' },
      { ...piece(0, 0), ID: '400' }
    ],
    Item: ARMOR.flatMap((a, c) => [0, 1].map((s) => kind(String(200 + c * 2 + s), '4', String(a))))
  };

  it("gives each class the piece its armor type's token becomes, and nothing outside the sets", () => {
    const pieces = tierPieces(SEASON, sets, tokens);
    expect(pieces).toHaveLength(26);
    expect(pieces.filter((p) => p.className === 'Evoker').map((p) => [p.slot, p.armorType, p.tokenId])).toEqual([
      ['Head', 'Mail', 30],
      ['Hands', 'Mail', 31]
    ]);
    expect(pieces.find((p) => p.className === 'Death Knight').armorType).toBe('Plate');
  });

  it('stops on a missing piece or a missing token, and says which', () => {
    const short = { ...sets, ItemSparse: sets.ItemSparse.slice(1) };
    expect(() => tierPieces(SEASON, short, tokens)).toThrow(/Missing: Warrior Head$/);
    expect(() => tierPieces(SEASON, sets, tokens.slice(1))).toThrow(/Missing: Priest Head, Mage Head, Warlock Head$/);
  });

  it("is written as that season's token rows, beside other seasons'", () => {
    const row = { icon: 'x', isPtr: true, stats: [], mainStats: [], weaponSubtype: null };
    const sql = raidItemsSql(
      'MID3',
      SEASON,
      tierPieces(SEASON, sets, tokens).map((p) => ({ ...p, ...row }))
    );
    expect(sql).toContain("select 'MID3', t.id, m.class, r.id from");
    expect(sql).toContain("(30, 'Evoker', 224)");
    expect(sql).toContain('on conflict (season, token_item_id, class) do update');
    expect(sql).not.toContain('delete from public.tier_token_map');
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
