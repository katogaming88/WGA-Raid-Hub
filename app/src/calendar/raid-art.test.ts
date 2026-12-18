import { describe, expect, it } from 'vitest';
import { raidArtsOn, type EncounterRow } from './lineup';

const zone = (name: string, season: string, mini = false) => ({
  id: 1,
  name,
  season,
  is_mini_raid: mini,
  sort_index: 0
});
const enc = (z: ReturnType<typeof zone>) => ({ zone: z }) as EncounterRow;
const raid = (slug: string) => `https://render.worldofwarcraft.com/us/zones/${slug}-small.jpg`;
const midnight = expect.stringContaining('wow.zamimg.com/uploads/blog/images/');
const seasons = [
  { code: 'MID1', display_name: 'One', starts_at: '2026-03-01', ends_at: '2026-06-30', expansion: 'Midnight' },
  { code: 'MID2', display_name: 'Two', starts_at: '2026-07-01', ends_at: null, expansion: 'Midnight' },
  { code: 'TWW1', display_name: 'Old', starts_at: '2025-01-01', ends_at: '2025-12-31', expansion: 'The War Within' }
];
const encounters = [
  enc(zone('Sporefall', 'MID1', true)),
  enc(zone("March on Quel'Danas", 'MID1')),
  enc(zone('The Venomous Abyss', 'MID2'))
];

describe('raidArtsOn', () => {
  it('puts the season raid first, with the apostrophe dropped, then the expansion', () => {
    expect(raidArtsOn(seasons, encounters, '2026-04-01')).toEqual([raid('march-on-queldanas'), midnight]);
  });

  it('has no expansion picture for an expansion without one', () => {
    expect(raidArtsOn(seasons, [enc(zone('Nerub-ar Palace', 'TWW1'))], '2025-06-01')).toEqual([
      raid('nerub-ar-palace')
    ]);
  });

  it('is empty with no season, and skips mini raids', () => {
    expect(raidArtsOn(seasons, encounters, '2020-01-01')).toEqual([]);
    expect(raidArtsOn(seasons, [enc(zone('Sporefall', 'MID1', true))], '2026-04-01')).toEqual([midnight]);
  });
});
