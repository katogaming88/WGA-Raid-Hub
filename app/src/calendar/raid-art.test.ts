import { describe, expect, it } from 'vitest';
import { raidArtOn, type EncounterRow } from './lineup';

const zone = (name: string, season: string, mini = false, sort = 0) => ({
  id: 1,
  name,
  season,
  is_mini_raid: mini,
  sort_index: sort
});
const enc = (z: ReturnType<typeof zone>) => ({ zone: z }) as EncounterRow;
const seasons = [
  { code: 'MID1', display_name: 'One', starts_at: '2026-03-01', ends_at: '2026-06-30' },
  { code: 'MID2', display_name: 'Two', starts_at: '2026-07-01', ends_at: null }
];

describe('raidArtOn', () => {
  it('links the season raid by its name, with the apostrophe dropped', () => {
    const encounters = [enc(zone('Sporefall', 'MID1', true)), enc(zone("March on Quel'Danas", 'MID1'))];
    expect(raidArtOn(seasons, encounters, '2026-04-01')).toBe(
      'https://render.worldofwarcraft.com/us/zones/march-on-queldanas-small.jpg'
    );
  });

  it('uses the raid of the night’s own season', () => {
    const encounters = [enc(zone("March on Quel'Danas", 'MID1')), enc(zone('The Venomous Abyss', 'MID2'))];
    expect(raidArtOn(seasons, encounters, '2026-12-17')).toBe(
      'https://render.worldofwarcraft.com/us/zones/the-venomous-abyss-small.jpg'
    );
  });

  it('is null with no season or no full raid', () => {
    expect(raidArtOn(seasons, [enc(zone('Sporefall', 'MID1', true))], '2026-04-01')).toBeNull();
    expect(raidArtOn(seasons, [], '2026-01-01')).toBeNull();
  });
});
