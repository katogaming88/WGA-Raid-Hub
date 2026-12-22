// scripts/fetch-item-effects.js (#2231): an Equip or Use line marks an effect,
// but a raid's own damage-taken line, stats and set bonuses do not; a socket
// the item drops with counts, a socket bonus does not; the update keeps every
// id it was given.
import { describe, it, expect } from 'vitest';
import { hasEffect, hasSocket, effectsSql } from '../../scripts/fetch-item-effects.js';

const VENOM = '<span>Equip: Damage taken from Deadly Venom on the Coiled Isle reduced by 7%.</span>';

describe('fetch-item-effects', () => {
  it('finds an Equip or Use line, not stats, a set bonus or the raid line', () => {
    expect(hasEffect('<span class="q2">Equip: Your attacks have a chance to <a>burn</a>.</span>')).toBe(true);
    expect(hasEffect('<span>Use:</span> Unleash the void')).toBe(true);
    expect(hasEffect('<span>+812 Agility</span><br>(2) Set: Your spells')).toBe(false);
    expect(hasEffect(VENOM)).toBe(false);
    expect(hasEffect(`${VENOM}<span>Equip: Your spells have a chance to increase a stat.</span>`)).toBe(true);
  });

  it('finds a socket the item drops with, not a socket bonus', () => {
    expect(hasSocket('<span>+303 Haste</span><a>Prismatic Socket</a>')).toBe(true);
    expect(hasSocket('<span>Socket Bonus: +6 Haste</span>')).toBe(false);
    expect(hasSocket('<span>+303 Haste</span>')).toBe(false);
  });

  it('writes one update with every id', () => {
    const sql = effectsSql([
      { id: '101', effect: true, socket: false },
      { id: '102', effect: false, socket: true }
    ]);
    expect(sql).toContain('(101, true, false),\n  (102, false, true)');
    expect(sql.match(/update public\.items/g)).toHaveLength(1);
  });
});
