import { describe, it, expect } from 'vitest';
import { ARMOR_SLOTS, findGaps } from '../../scripts/season-catalog-report.js';

const item = (slot, o = {}) => ({
  name: `${slot} item`,
  slot,
  icon: 'x',
  source: 'raid',
  secondaryStats: [],
  mainStats: [],
  isBoe: false,
  bosses: ['Boss A'],
  ...o
});
const full = () => ({
  zones: ['Raid'],
  bosses: ['Boss A'],
  raidItems: [...ARMOR_SLOTS.map((s) => item(s)), item('Back', { name: 'BoE', isBoe: true, bosses: [] })],
  seasonItems: [
    item('Head', { name: 'd', source: 'dungeon', dungeon: 'Dun' }),
    item('Head', { name: 'c', source: 'crafted', profession: 'Tailoring' })
  ],
  tokenRows: 5,
  dungeonLines: null
});

describe('season catalog report', () => {
  it('is quiet for a complete season', () => {
    expect(findGaps('MID3', full())).toEqual([]);
  });
  it('names what is missing', () => {
    const d = full();
    d.bosses.push('Boss B');
    d.raidItems = d.raidItems.filter((i) => i.slot !== 'Neck');
    d.raidItems[0].icon = null;
    d.tokenRows = 0;
    d.seasonItems[0].dungeon = null;
    d.seasonItems[1].profession = null;
    d.dungeonLines = ['Dun | Boss C | 1 | Mount | | ', 'Dun | Boss D | 2 | Sword | One-Hand | Sword'];
    expect(findGaps('MID3', d)).toEqual([
      'Boss 2 (Boss B) has 0 items.',
      'No raid item in the Neck slot.',
      'Dungeon boss Dun / Boss C has 0 gear items in the dump.',
      'Head item has no icon.',
      'd has no dungeon.',
      'c has no crafting profession.',
      'No tier tokens for this season (tier_token_map).'
    ]);
  });
});
