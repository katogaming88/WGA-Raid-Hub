import { describe, expect, it } from 'vitest';
import { exactVault, gameData, upgradeCap, type OfferedItem } from './gameData';
import type { GearItem, WeekRow } from './audit';

const at = '2026-11-12T10:00:00Z';
const part = (data: unknown, over: object = {}) => ({ seen_at: at, relayed: false, uploaded_by: 1, data, ...over });
const row = (over: object) => ({ name_realm_key: 'k', week_of: '2026-11-10', ...over }) as unknown as WeekRow;
const item = (over: object) => ({
  dbid: '1',
  type: 3,
  slot: 1,
  ilvl: 334,
  link: '|cffa335ee|Hitem:1::|h[Hood]|h|r',
  ...over
});

describe('gameData', () => {
  it('nothing sent is null, and zero stays zero', () => {
    expect(gameData([row({})], row({}), null, 'MID2').newest).toBeNull();
    const w = row({ game_sparks: part(0), game_crests: part([{ track: 'Myth', id: 1, quantity: 0 }]) });
    const g = gameData([w], w, null, 'MID2');
    expect(g.sparks?.data).toBe(0);
    expect(g.crests?.data).toEqual({ Myth: 0 });
  });

  it('falls back to last week for what carries over, never for the vault', () => {
    const last = row({
      week_of: '2026-11-03',
      game_sparks: part(2),
      game_vault: part({ items: [item({ picked: true })] })
    });
    const g = gameData([row({}), last], row({}), null, 'MID2');
    expect(g.sparks?.data).toBe(2);
    expect(g.vault).toBeNull();
  });

  it('reads the vault items by row, leaves out tokens, and takes {} as no items', () => {
    const w = row({ game_vault: part({ items: [item({ picked: true }), item({ type: 5, currency: true })] }) });
    expect(gameData([w], w, null, 'MID2').vault?.data).toEqual([
      { name: 'Hood', ilvl: 334, row: 'raid', slot: 1, picked: true }
    ]);
    const empty = row({ game_vault: part({ items: {} }) });
    expect(gameData([empty], empty, null, 'MID2').vault?.data).toEqual([]);
  });

  it('counts only this season’s bonus rolls', () => {
    const rolls = part({ season: 'MID2', rolls: [{ boss: 'Sszorak', difficultyID: 16, time: 1794400000 }] });
    expect(gameData([], null, rolls, 'MID2').rolls?.data).toMatchObject([
      { boss: 'Sszorak', difficulty: 'Mythic', item: 'No item' }
    ]);
    expect(gameData([], null, rolls, 'MID3').rolls).toBeNull();
  });

  it('a shape it does not know reads as no data', () => {
    const w = row({
      game_vault: 'x',
      game_crests: part('x'),
      game_upgrade_caps: part([1]),
      game_sparks: { seen_at: 'never', data: 1 }
    });
    expect(gameData([w], w, part({ season: 'MID2', rolls: [null, { time: 1e20 }] }), 'MID2')).toMatchObject({
      vault: null,
      crests: null,
      caps: null,
      sparks: null
    });
  });
});

describe('exactVault', () => {
  const worked = {
    raid: [
      { needs: 2, done: 4, track: 'Myth', rank: 1, item_level: 318 },
      { needs: 4, done: 4, track: 'Hero', rank: 1, item_level: 305 },
      { needs: 6, done: 4, left: 2 }
    ],
    dungeon: null
  };
  const offer = (slot: number, ilvl: number | null): OfferedItem => ({
    name: 'x',
    row: 'raid',
    slot,
    ilvl,
    picked: false
  });

  it('replaces the worked-out slots, keeping a track only at the same level', () => {
    const v = exactVault(worked, [offer(1, 318), offer(2, 311)]);
    expect(v.raid?.map((s) => [s.item_level, s.track])).toEqual([
      [318, 'Myth'],
      [311, undefined],
      [undefined, undefined]
    ]);
  });

  it('leaves them alone with nothing offered or a level missing', () => {
    expect(exactVault(worked, undefined)).toBe(worked);
    expect(exactVault(worked, [])).toBe(worked);
    expect(exactVault(worked, [offer(1, 318), offer(2, null)])).toBe(worked);
  });
});

it('upgradeCap: the main hand reads the cap of the kind of weapon worn', () => {
  const caps = Object.fromEntries(
    Object.entries({ Twohand: 311, MainhandWeapon: 328, OnehandWeapon: 0, Finger: 318 }).map(([k, character]) => [
      k,
      { character, account: 340 }
    ])
  );
  const w = row({ game_upgrade_caps: part(caps) });
  const g = gameData([w], w, null, 'MID2');
  const off = [{ equipment_slot: 'OFF_HAND', wow_item_id: 5 }] as GearItem[];
  expect([upgradeCap(g, [], 'MAIN_HAND'), upgradeCap(g, off, 'MAIN_HAND'), upgradeCap(g, [], 'FINGER_2')]).toEqual([
    311, 328, 318
  ]);
  expect(upgradeCap(g, [], 'HEAD')).toBeNull();
});
