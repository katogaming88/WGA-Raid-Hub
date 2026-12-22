// scripts/fetch-item-effects.js (#2231): an Equip or Use line marks an effect;
// stats and set bonuses do not, and the update keeps every id it was given.
import { describe, it, expect } from 'vitest';
import { hasEffect, effectsSql } from '../../scripts/fetch-item-effects.js';

describe('fetch-item-effects', () => {
  it('finds an Equip or Use line, not stats or a set bonus', () => {
    expect(hasEffect('<span class="q2">Equip: Your attacks have a chance to <a>burn</a>.</span>')).toBe(true);
    expect(hasEffect('<span>Use:</span> Unleash the void')).toBe(true);
    expect(hasEffect('<span>+812 Agility</span><br>(2) Set: Your spells')).toBe(false);
  });

  it('writes one update with every id', () => {
    const sql = effectsSql([
      { id: '101', effect: true },
      { id: '102', effect: false }
    ]);
    expect(sql).toContain('(101, true),\n  (102, false)');
    expect(sql.match(/update public\.items/g)).toHaveLength(1);
  });
});
