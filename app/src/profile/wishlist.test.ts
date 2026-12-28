import { withBosses, withSeasons } from './useProfile';
import { describe, expect, it } from 'vitest';
import { sourceTag, type CatalogItem } from './lootPriority';
import type { SeasonWindow } from './profile';
import {
  editorSeason,
  editorSlots,
  inSeasonZone,
  ownWishlistSeason,
  picksInSeason,
  planMark,
  slotStates,
  wishlistProgress,
  wishlistSummary,
  type EditorInput,
  type Pick,
  type Wearer
} from './wishlist';

const item = (id: number, name: string, slot: string, extra: Partial<CatalogItem> = {}): CatalogItem => ({
  id,
  name,
  slot,
  wcl_zone_id: 53,
  is_placeholder: false,
  ...extra
});

const catalog = [
  item(1, 'Plate Helm', 'Head', { armor_type: 'Plate' }),
  item(2, 'Cloth Hood', 'Head', { armor_type: 'Cloth' }),
  item(3, 'Old Helm', 'Head', { armor_type: 'Plate', wcl_zone_id: 46 }),
  item(4, 'Ring A', 'Finger'),
  item(5, 'Ring B', 'Finger'),
  item(6, 'Axe', 'One-Hand', { weapon_subtype: 'Axe', main_stats: ['STRENGTH'] }),
  item(7, 'Dagger', 'One-Hand', { weapon_subtype: 'Dagger', main_stats: ['STRENGTH'] }),
  item(8, 'Shield', 'Off Hand', { weapon_subtype: 'Shield' }),
  item(9, 'Healer Trinket', 'Trinket', { name: 'Soulcoiler Ritual Vessel' }),
  item(10, 'Int Trinket', 'Trinket', { main_stats: ['INTELLECT'] }),
  item(11, 'Strength Trinket', 'Trinket', { main_stats: ['STRENGTH'] }),
  item(12, 'Token', 'Hands'),
  item(13, 'Class Gloves', 'Hands', { armor_type: 'Plate' }),
  item(14, 'M+', 'Placeholder', { wcl_zone_id: null, is_placeholder: true })
];

let nextId = 100;
const pick = (item_id: number, status: string, slot: string | null, extra: Partial<Pick> = {}): Pick => ({
  id: nextId++,
  item_id,
  status,
  slot,
  season: 'MID2',
  synced_bis: false,
  ...extra
});

const DEATH_KNIGHT: Wearer = { className: 'Death Knight', spec: 'Frost', role: 'Melee' };

const input = (picks: Pick[], wearer: Wearer = DEATH_KNIGHT): EditorInput => ({
  picks,
  catalog,
  zones: [
    { wcl_zone_id: 53, season: 'MID2' },
    { wcl_zone_id: 46, season: 'MID1' }
  ],
  seasonCode: 'MID2',
  tokens: [
    { token_item_id: 12, resolved_item_id: 13, class: 'Death Knight' },
    { token_item_id: 12, resolved_item_id: 99, class: 'Paladin' }
  ],
  wearer
});

const names = (slots: ReturnType<typeof editorSlots>, slot: string) =>
  slots.find((s) => s.slot === slot)?.items.map((i) => i.name) ?? [];

// The season an officer pinned (Season View, a code since #933) or the team's
// own. One value does both jobs since #936: it scopes the raid items by zone
// and it stamps the row.
describe('inSeasonZone', () => {
  const zones = [
    { wcl_zone_id: 46, season: 'MID1' },
    { wcl_zone_id: 53, season: 'MID2' }
  ];
  it("counts a raid item only in its raid's season", () => {
    expect(inSeasonZone(item(1, 'Helm', 'Head'), 'MID2', zones)).toBe(true);
    expect(inSeasonZone(item(1, 'Helm', 'Head'), 'MID1', zones)).toBe(false);
  });
  it('lists no raid items for a season with no raids yet', () => {
    expect(inSeasonZone(item(1, 'Helm', 'Head'), 'MID3', zones)).toBe(false);
  });
});

describe('editorSeason', () => {
  const team = { name: 'Midnight Season 1', code: 'MID1', start: null, end: null };

  it('takes the pinned Season View', () => {
    expect(editorSeason('MID2', team)).toBe('MID2');
  });

  it('falls back to the team’s season', () => {
    expect(editorSeason(null, team)).toBe('MID1');
  });
});

// A raider's own wishlist is on the season the team opened, not the one an
// officer pinned (#2204).
describe('ownWishlistSeason', () => {
  const order = ['MID1', 'MID2', 'MID3'];

  it('is the season the team has open', () => {
    expect(ownWishlistSeason(['MID2'], 'MID2', order)).toBe('MID2');
    expect(ownWishlistSeason(['MID3'], 'MID2', order)).toBe('MID3');
  });

  it('is the live season with nothing open', () => {
    expect(ownWishlistSeason([], 'MID2', order)).toBe('MID2');
  });

  // A switch left on for a finished season, which nothing turns off.
  it('is never a season before the live one', () => {
    expect(ownWishlistSeason(['MID1'], 'MID2', order)).toBe('MID2');
  });

  it('is no season before any has started', () => {
    expect(ownWishlistSeason(['MID1'], null, order)).toBeNull();
  });
});

describe('editorSlots', () => {
  it('carries the secondary stats an item rolls, and nothing for one with none', () => {
    const base = input([]);
    const catalog = base.catalog.map((i) =>
      i.name === 'Int Trinket' ? i : { ...i, secondary_stats: ['MASTERY_RATING', 'VERSATILITY'] }
    );
    const slots = editorSlots({ ...base, catalog, wearer: { className: null, spec: null, role: null } });
    const stats = (name: string) => slots.flatMap((s) => s.items).find((i) => i.name === name)?.stats;
    expect(stats('Axe')).toBe('Mastery, Vers');
    expect(stats('Int Trinket')).toBe('');
  });

  it('offers this season’s raid items the wearer can use', () => {
    const slots = editorSlots(input([]));
    expect(names(slots, 'Head')).toEqual(['Plate Helm']);
    expect(names(slots, 'Hands')).toEqual(['Class Gloves']);
    expect(names(slots, 'Weapon')).toEqual(['Axe']);
    // A dual wielder, who cannot use a shield.
    expect(names(slots, 'Off Hand')).toEqual(['Axe']);
    expect(names(slots, 'Trinket 1')).toEqual(['Strength Trinket']);
    expect(names(slots, 'Finger 2')).toEqual(['Ring A', 'Ring B']);
  });

  it('tags the tier piece, and no other raid item (#2177)', () => {
    const items = editorSlots(input([])).flatMap((s) => s.items);
    expect(items.filter((i) => sourceTag(i.source) === 'Tier').map((i) => i.name)).toEqual(['Class Gloves']);
    expect(sourceTag(items.find((i) => i.name === 'Plate Helm')!.source)).toBeNull();
  });

  it('never offers a Fabled drop, which officers hand out themselves (#1988)', () => {
    const base = input([], { className: null, spec: null, role: null });
    const catalog = base.catalog.map((i) => (i.name === 'Plate Helm' ? { ...i, slot: 'Fabled' } : i));
    const offered = editorSlots({ ...base, catalog }).flatMap((s) => s.items.map((i) => i.name));
    expect(offered).toContain('Cloth Hood');
    expect(offered).not.toContain('Plate Helm');
  });

  it('offers a shield and healer trinkets to a Holy Paladin, and no second one-hander', () => {
    const slots = editorSlots(input([], { className: 'Paladin', spec: 'Holy', role: 'Heal' }));
    expect(names(slots, 'Off Hand')).toEqual(['Shield']);
    expect(names(slots, 'Trinket 1')).toEqual(['Int Trinket', 'Soulcoiler Ritual Vessel']);
  });

  it('offers everything when the wearer’s class is unknown', () => {
    const slots = editorSlots(input([], { className: null, spec: null, role: null }));
    expect(names(slots, 'Head')).toEqual(['Cloth Hood', 'Plate Helm']);
  });

  it('reads a ring BiS in one slot as taken in the other, and a Pass in both', () => {
    const slots = editorSlots(
      input([pick(4, 'bis', 'Finger 1'), pick(4, 'bis', 'Finger 2', { synced_bis: true }), pick(5, 'pass', 'Finger 2')])
    );
    const row = (slot: string, name: string) => slots.find((s) => s.slot === slot)!.items.find((i) => i.name === name);
    expect(row('Finger 1', 'Ring A')).toMatchObject({ mark: 'bis', takenBy: null });
    expect(row('Finger 2', 'Ring A')).toMatchObject({ mark: null, takenBy: 'Finger 1' });
    expect(row('Finger 1', 'Ring B')).toMatchObject({ mark: 'pass' });
    expect(row('Finger 2', 'Ring B')).toMatchObject({ mark: 'pass' });
  });

  it('reads two BiS trinkets saved under one slot as one in each, as six Phoenix raiders have them', () => {
    const first = pick(4, 'bis', 'Finger 1');
    const second = pick(5, 'bis', 'Finger 1');
    const picks = [
      first,
      pick(4, 'bis', 'Finger 2', { synced_bis: true }),
      second,
      pick(5, 'bis', 'Finger 2', { synced_bis: true })
    ];
    const slots = editorSlots(input(picks));
    const row = (slot: string, name: string) => slots.find((s) => s.slot === slot)!.items.find((i) => i.name === name);
    expect(row('Finger 1', 'Ring A')).toMatchObject({ mark: 'bis' });
    expect(row('Finger 1', 'Ring B')).toMatchObject({ mark: null, takenBy: 'Finger 2' });
    expect(row('Finger 2', 'Ring B')).toMatchObject({ mark: 'bis' });
    // Clearing Finger 2's pick unmarks Ring B and its copy, not Ring A.
    expect(plan(picks, 'Finger 2', 5, null).deletes).toEqual([second.id, picks[3]!.id]);
  });

  it('reads old 2nd Choice marks as unmarked, a slotless pick by its item, and an M+ pick for the slot', () => {
    const slots = editorSlots(input([pick(1, 'good', null), pick(6, 'bis', null), pick(14, 'bis', 'Head')]));
    const head = slots.find((s) => s.slot === 'Head')!;
    expect(head.items[0]!.mark).toBeNull();
    expect(head.notFromRaid).toBe('M+');
    expect(slots.find((s) => s.slot === 'Weapon')!.items[0]!.mark).toBe('bis');
    // The slotless axe is a Weapon pick, not an off-hand one.
    expect(slots.find((s) => s.slot === 'Off Hand')!.items[0]!.mark).toBeNull();
  });
});

describe('Wowhead links', () => {
  it('links each offered item, and a tier token to the piece it becomes for the wearer', () => {
    const linked = catalog.map((i) =>
      i.id === 1
        ? { ...i, wow_item_id: 250001, icon: 'inv_helm' }
        : i.id === 13
          ? { ...i, wow_item_id: 250013, is_ptr: true }
          : i
    );
    const slots = editorSlots({ ...input([]), catalog: linked });
    const row = (slot: string, name: string) => slots.find((s) => s.slot === slot)!.items.find((i) => i.name === name)!;
    expect(row('Head', 'Plate Helm').link).toEqual({ wowId: 250001, ptr: false, icon: 'inv_helm' });
    // The token shows as the Death Knight's gloves and links to them.
    expect(row('Hands', 'Class Gloves').link).toEqual({ wowId: 250013, ptr: true, icon: null });
    expect(row('Finger 1', 'Ring A').link).toBeNull();
  });
});

describe('Sidegrade and notes (#1362 part 4)', () => {
  const row = (slots: ReturnType<typeof editorSlots>, slot: string, name: string) =>
    slots.find((s) => s.slot === slot)!.items.find((i) => i.name === name)!;

  it('reads Sidegrade marks, any number in a slot, beside a BiS', () => {
    const slots = editorSlots(
      input([pick(1, 'bis', null), pick(6, 'ok', 'Weapon'), pick(4, 'ok', 'Finger 1'), pick(5, 'ok', 'Finger 1')])
    );
    expect(row(slots, 'Head', 'Plate Helm').mark).toBe('bis');
    expect(row(slots, 'Weapon', 'Axe').mark).toBe('ok');
    expect(row(slots, 'Finger 1', 'Ring A').mark).toBe('ok');
    expect(row(slots, 'Finger 1', 'Ring B').mark).toBe('ok');
  });

  it('reads a ring Sidegrade in both slots, with its note and every row carrying it', () => {
    const one = pick(4, 'ok', 'Finger 1', { note: '  BiS for Unholy ' });
    const two = pick(4, 'ok', 'Finger 2', { note: 'BiS for Unholy' });
    const slots = editorSlots(input([one, two]));
    for (const slot of ['Finger 1', 'Finger 2']) {
      expect(row(slots, slot, 'Ring A')).toMatchObject({ mark: 'ok', note: 'BiS for Unholy' });
      expect(row(slots, slot, 'Ring A').noteIds.sort()).toEqual([one.id, two.id]);
    }
  });

  it('has no note or rows on an unmarked item', () => {
    expect(row(editorSlots(input([])), 'Head', 'Plate Helm')).toMatchObject({ note: null, noteIds: [] });
  });

  it('leaves other Sidegrades and the BiS alone when marking one', () => {
    const bis = pick(6, 'bis', 'Weapon');
    const other = pick(7, 'ok', 'Weapon');
    expect(planMark({ ...input([bis, other]), teamId: 1, playerId: 11 }, 'Weapon', 6, 'ok')).toEqual({
      deletes: [],
      update: { id: bis.id, status: 'ok', slot: 'Weapon' },
      insert: null
    });
    expect(plan([bis, other], 'Weapon', 7, 'bis').deletes).toEqual([bis.id]);
  });

  it('replaces a ring Sidegrade saved in the other slot', () => {
    const okOther = pick(5, 'ok', 'Finger 2');
    expect(plan([okOther], 'Finger 1', 5, 'pass').deletes).toEqual([okOther.id]);
  });
});

const plan = (picks: Pick[], row: string, itemId: number, next: 'bis' | 'ok' | 'pass' | null) =>
  planMark({ ...input(picks), teamId: 1, playerId: 11 }, row, itemId, next);

describe('planMark', () => {
  it('saves a new pick with no slot for a one-item slot, as the current site does', () => {
    expect(plan([], 'Head', 1, 'bis')).toEqual({
      deletes: [],
      update: null,
      insert: {
        team_id: 1,
        player_id: 11,
        item_id: 1,
        slot: null,
        status: 'bis',
        note: null,
        season: 'MID2',
        synced_bis: false
      }
    });
  });

  it('unmarks the slot’s other BiS pick and its copy, and a pass on the same ring in the other slot', () => {
    const oldBis = pick(4, 'bis', 'Finger 1');
    const copy = pick(4, 'bis', 'Finger 2', { synced_bis: true });
    const pass = pick(5, 'pass', 'Finger 2');
    const result = plan([oldBis, copy, pass], 'Finger 1', 5, 'bis');
    expect(result.deletes.sort()).toEqual([oldBis.id, copy.id, pass.id].sort());
    expect(result.insert).toMatchObject({ item_id: 5, slot: 'Finger 1', status: 'bis' });
  });

  it('replaces an M+ pick for the slot, but not last season’s raid pick', () => {
    const mplus = pick(14, 'bis', 'Head');
    const old = pick(3, 'bis', null);
    expect(plan([mplus, old], 'Head', 1, 'bis').deletes).toEqual([mplus.id]);
  });

  it('keeps a one-hander BiS in the other hand', () => {
    const offHand = pick(6, 'bis', 'Off Hand');
    expect(plan([offHand], 'Weapon', 6, 'bis').deletes).toEqual([]);
  });

  it('turns an old mark into the new one in place, naming the slot', () => {
    const old = pick(6, 'good', null);
    expect(plan([old], 'Weapon', 6, 'pass')).toEqual({
      deletes: [],
      update: { id: old.id, status: 'pass', slot: 'Weapon' },
      insert: null
    });
  });

  it('clears a mark, with a ring’s copy or a pass saved in the other slot', () => {
    const bis = pick(4, 'bis', 'Finger 1');
    const copy = pick(4, 'bis', 'Finger 2', { synced_bis: true });
    expect(plan([bis, copy], 'Finger 1', 4, null)).toEqual({ deletes: [bis.id, copy.id], update: null, insert: null });
    const pass = pick(5, 'pass', 'Finger 2');
    expect(plan([pass], 'Finger 1', 5, null).deletes).toEqual([pass.id]);
  });
});

describe('dungeon and crafted items (#1166)', () => {
  const off = (id: number, name: string, source: string, seasons: string[]) =>
    item(id, name, 'Head', { armor_type: 'Plate', wcl_zone_id: null, source, seasons });
  const withOff = (picks: Pick[]): EditorInput => ({
    ...input(picks),
    catalog: [
      ...catalog,
      off(20, 'Dungeon Helm', 'dungeon', ['MID2']),
      off(21, 'Last Season Dungeon Helm', 'dungeon', ['MID1']),
      off(22, 'Crafted Helm', 'crafted', ['MID1', 'MID2'])
    ]
  });

  it('offers them only in the seasons item_seasons lists, tagged by source', () => {
    const head = editorSlots(withOff([])).find((s) => s.slot === 'Head')!;
    expect(head.items.map((i) => [i.name, i.source])).toEqual([
      ['Plate Helm', 'raid'],
      ['Dungeon Helm', 'dungeon'],
      ['Crafted Helm', 'crafted']
    ]);
  });

  it('lets a dungeon item replace the raid item as BiS', () => {
    const picks = [pick(1, 'bis', null)];
    const plan = planMark({ ...withOff(picks), teamId: 1, playerId: 2 }, 'Head', 20, 'bis');
    expect(plan.deletes).toEqual([picks[0]!.id]);
    expect(plan.insert?.item_id).toBe(20);
  });
});

// #936: the wishlist key carries the season, so a raider holds a separate pick
// for the same item in each tier. The editor plans one tier, and the write gate
// refuses a row filed under any other, so a pick from a tier the editor is not
// planning is not the editor's to read, replace or delete.
describe('picks from another season', () => {
  const lastSeason = (extra: Partial<Pick> = {}) => pick(1, 'bis', null, { season: 'MID1', ...extra });

  it('are not read as a mark in the slot', () => {
    const slots = editorSlots(input([lastSeason()]));
    const head = slots.find((s) => s.slot === 'Head')!;
    expect(head.items.find((i) => i.itemId === 1)!.mark).toBeNull();
  });

  it('are not replaced by this season’s pick for the same item', () => {
    const old = lastSeason();
    const result = plan([old], 'Head', 1, 'bis');
    expect(result.deletes).toEqual([]);
    expect(result.update).toBeNull();
    expect(result.insert).toMatchObject({ item_id: 1, slot: null, status: 'bis', season: 'MID2' });
  });

  it('are not unmarked when another item takes the slot', () => {
    const result = plan([lastSeason()], 'Head', 2, 'bis');
    expect(result.deletes).toEqual([]);
  });

  it('are left alone when this season’s pick is cleared', () => {
    const old = lastSeason();
    const mine = pick(1, 'bis', null);
    expect(plan([old, mine], 'Head', 1, null).deletes).toEqual([mine.id]);
  });

  // An M+ or crafted pick is the case #1330 makes ordinary: the same
  // placeholder is offered in more than one tier, so the row's own season is
  // what says which tier's slot it fills.
  it('do not fill the slot for an M+ pick tagged in another season', () => {
    const slots = editorSlots(input([pick(14, 'bis', 'Head', { season: 'MID1' })]));
    expect(slots.find((s) => s.slot === 'Head')!.notFromRaid).toBeNull();
  });
});

// A null season here is not "the seasonless tier", it is the editor not
// knowing which tier it is planning: no tier has started and no officer has
// pinned one. Narrowing to the seasonless picks there hides everything a
// raider holds. The editor is read-only in that state, so showing them all
// is a display choice, not an editing one.
describe('when the editor cannot tell which season it is planning', () => {
  it('keeps every pick rather than only the seasonless ones', () => {
    const lastSeason = pick(1, 'bis', null, { season: 'MID1' });
    const noSeason = pick(2, 'bis', null, { season: null });
    expect(picksInSeason([lastSeason, noSeason], null)).toEqual([lastSeason, noSeason]);
  });

  it('still narrows to the season when it knows one', () => {
    const mine = pick(1, 'bis', null);
    const lastSeason = pick(2, 'bis', null, { season: 'MID1' });
    expect(picksInSeason([mine, lastSeason], 'MID2')).toEqual([mine]);
  });
});

describe('wishlistSummary counts one season', () => {
  const season: SeasonWindow = { name: 'Midnight Season 2', code: 'MID2', start: null, end: null };
  const zones = [
    { wcl_zone_id: 53, season: 'MID2' },
    { wcl_zone_id: 46, season: 'MID1' }
  ];

  it('a BiS pick or a Pass is a slot done; a Sidegrade alone is not', () => {
    const states = (status: string) => slotStates([pick(1, status, null)], catalog, zones, season.code);
    const done = (status: string) => [...states(status).values()].filter(Boolean);
    expect(done('bis')).toEqual(['bis']);
    expect(done('pass')).toEqual(['pass']);
    expect(done('ok')).toEqual([]);
  });

  it('counts a pick stamped with the season it is asked about', () => {
    expect(wishlistSummary([pick(1, 'bis', null)], catalog, zones, season.code).bis).toBe(1);
  });

  it('does not count the same pick stamped with another season', () => {
    expect(wishlistSummary([pick(1, 'bis', null, { season: 'MID1' })], catalog, zones, season.code).bis).toBe(0);
  });
});

// #1344: where a raider's wishlist stands, for the officer report and the
// raider's own profile. A slot is done when it has a BiS pick or a Pass (#1032).
describe('wishlistProgress', () => {
  const zones = [{ wcl_zone_id: 53, season: 'MID2' }];

  it('is not started with no picks in the season, and a pick from another season does not start it', () => {
    expect(wishlistProgress([], catalog, zones, 'MID2')).toEqual({ state: 'not-started', done: 0, total: 16 });
    expect(wishlistProgress([pick(1, 'bis', null, { season: 'MID1' })], catalog, zones, 'MID2').state).toBe(
      'not-started'
    );
  });

  it('is partly done with some slots filled, counting a Pass as done', () => {
    const rows = [pick(1, 'bis', null), pick(6, 'pass', 'Weapon')];
    expect(wishlistProgress(rows, catalog, zones, 'MID2')).toEqual({ state: 'partly', done: 2, total: 16 });
  });

  it('is partly done at 0 of 16 when the only marks are Sidegrade', () => {
    expect(wishlistProgress([pick(1, 'ok', null)], catalog, zones, 'MID2')).toEqual({
      state: 'partly',
      done: 0,
      total: 16
    });
  });

  it('is done when every slot is a BiS pick or a Pass', () => {
    const slots = [
      'Head',
      'Neck',
      'Shoulder',
      'Back',
      'Chest',
      'Wrist',
      'Hands',
      'Waist',
      'Legs',
      'Feet',
      'Finger 1',
      'Finger 2',
      'Trinket 1',
      'Trinket 2',
      'Weapon',
      'Off Hand'
    ];
    const rows = slots.map((slot) => pick(14, 'pass', slot));
    expect(wishlistProgress(rows, catalog, zones, 'MID2')).toEqual({ state: 'done', done: 16, total: 16 });
  });
});

describe('crafted items by expansion (#1335)', () => {
  it('offers a crafted item in every season of its expansion, and a dungeon item where it is linked', () => {
    const seasons = [
      { code: 'MID2', expansion: 'Midnight' },
      { code: 'MID3', expansion: 'Midnight' },
      { code: 'NEXT1', expansion: 'Next' }
    ];
    const base = { name: 'X', slot: 'Neck', wcl_zone_id: null, is_placeholder: false };
    const [crafted, dungeon] = withSeasons(
      [
        { ...base, id: 1, source: 'crafted', expansion: 'Midnight', item_seasons: [] },
        { ...base, id: 2, source: 'dungeon', expansion: null, item_seasons: [{ season: 'MID2' }] }
      ],
      seasons
    );
    expect(crafted!.seasons).toEqual(['MID2', 'MID3']);
    expect(dungeon!.seasons).toEqual(['MID2']);
  });
});

describe('where each item comes from, and the order (#2222)', () => {
  const head = (id: number, name: string, extra: Partial<CatalogItem>) => item(id, name, 'Head', extra);
  const boss = (name: string, order: number) => ({ bosses: [{ name, order }] });
  const off = (source: string) => ({ source, wcl_zone_id: null, seasons: ['MID2'] });
  const slot: EditorInput = {
    ...input([]),
    // Named so that neither the alphabet nor the catalog's order gives the answer.
    catalog: [
      head(1, 'A Goggles', { ...off('crafted'), crafting_profession: 'Engineering', wear_needs_profession: true }),
      head(2, 'B Crown', { ...off('crafted'), crafting_profession: 'Tailoring', wear_needs_profession: false }),
      head(3, 'C Dungeon Helm', { ...off('dungeon'), dungeon: 'Iron Docks' }),
      head(4, 'D No Boss Helm', {}),
      head(5, 'E Last Boss Helm', boss('Ula’tek', 8)),
      head(6, 'Z First Boss Helm', boss('Nek’zali', 1)),
      head(7, 'Y First Boss Helm', boss('Nek’zali', 1)),
      head(8, 'Z Token', boss('Sszorak', 5)),
      head(9, 'Z Class Helm', {}),
      head(10, 'E BoE Helm', { is_boe: true })
    ],
    tokens: [{ token_item_id: 8, resolved_item_id: 9, class: 'Death Knight' }]
  };

  it('lists tier, raid by boss, M+, crafted anyone can wear, then crafted that needs the profession', () => {
    expect(editorSlots(slot)[0]!.items.map((i) => [i.name, i.from])).toEqual([
      ['Z Class Helm', 'Sszorak'],
      ['Y First Boss Helm', 'Nek’zali'],
      ['Z First Boss Helm', 'Nek’zali'],
      ['E Last Boss Helm', 'Ula’tek'],
      ['D No Boss Helm', ''],
      ['E BoE Helm', 'BoE'],
      ['C Dungeon Helm', 'Iron Docks'],
      ['B Crown', 'Made with Tailoring'],
      ['A Goggles', 'Made with Engineering (needs Engineering to wear)']
    ]);
  });

  it('names every boss of an item, in the raid’s order, with one the season does not list last', () => {
    const [helm, none] = withBosses(
      [
        { id: 1, item_bosses: [{ boss: 'Unlisted' }, { boss: 'Second' }, { boss: 'First' }] },
        { id: 2, item_bosses: null }
      ],
      [
        { name: 'First', sort_order: 1 },
        { name: 'Second', sort_order: 2 }
      ]
    );
    expect(helm!.bosses!.map((b) => b.name)).toEqual(['First', 'Second', 'Unlisted']);
    expect(none!.bosses).toEqual([]);
  });
});
