import { describe, expect, it } from 'vitest';
import {
  averageItemLevel,
  instantOfLocal,
  keyLabel,
  localDateOf,
  neededLabel,
  placesOpen,
  roleOfSpec,
  upcoming,
  usualPlaces,
  type GroupRow,
  type MemberRow
} from './mplus';

const group = (over: Partial<GroupRow> = {}): GroupRow => ({
  id: 1,
  team_id: 1,
  leader_player_id: 1,
  starts_at: '2099-01-10T12:00:00Z',
  dungeon_id: null,
  key_min: 10,
  key_max: 12,
  need_tank: 0,
  need_healer: 1,
  need_dps: 2,
  armor_type: null,
  note: null,
  ...over
});
const member = (player_id: number, role: MemberRow['role'], status: MemberRow['status'] = 'member'): MemberRow => ({
  group_id: 1,
  player_id,
  role,
  status,
  remind_minutes: null
});

describe('what a group reads as', () => {
  it('counts Melee and Ranged as DPS, and Heal as Healer', () => {
    expect([
      roleOfSpec('Tank'),
      roleOfSpec('Heal'),
      roleOfSpec('Melee'),
      roleOfSpec('Ranged'),
      roleOfSpec(null)
    ]).toEqual(['Tank', 'Healer', 'DPS', 'DPS', 'DPS']);
  });

  it('writes a key as one level or a range', () => {
    expect(keyLabel({ key_min: 10, key_max: 12 })).toBe('+10 to +12');
    expect(keyLabel({ key_min: 10, key_max: null })).toBe('+10');
    expect(keyLabel({ key_min: 10, key_max: 10 })).toBe('+10');
  });

  it('counts the wanted places off by the members besides the leader, by role', () => {
    const g = group({ leader_player_id: 1 });
    const members = [
      member(1, 'Tank'),
      member(2, 'DPS'),
      member(3, 'Healer', 'requested'),
      member(4, 'DPS', 'declined')
    ];
    // The leader's own place and a request that is not accepted take none.
    expect(placesOpen(g, members)).toEqual({ tank: 0, healer: 1, dps: 1 });
    // Once the healer who asked is accepted, that place is taken.
    expect(placesOpen(g, [member(1, 'Tank'), member(2, 'DPS'), member(3, 'Healer')])).toEqual({
      tank: 0,
      healer: 0,
      dps: 1
    });
  });

  it('never counts a place below nothing, and a removed member opens theirs again', () => {
    const g = group({ need_healer: 1, need_dps: 1 });
    const crowd = [member(1, 'Tank'), member(2, 'DPS'), member(3, 'DPS'), member(4, 'Healer')];
    expect(placesOpen(g, crowd)).toEqual({ tank: 0, healer: 0, dps: 0 });
    expect(placesOpen(g, crowd.slice(0, 2))).toEqual({ tank: 0, healer: 1, dps: 0 });
  });

  it('says what is wanted in plain words', () => {
    expect(neededLabel({ tank: 0, healer: 1, dps: 2 })).toBe('a healer and 2 DPS');
    expect(neededLabel({ tank: 1, healer: 1, dps: 1 })).toBe('a tank, a healer and 1 DPS');
    expect(neededLabel({ tank: 0, healer: 0, dps: 3 })).toBe('3 DPS');
    expect(neededLabel({ tank: 0, healer: 0, dps: 0 })).toBe('');
  });
});

describe('a usual group', () => {
  it('wants one tank, one healer and three DPS, less the leader’s own place', () => {
    expect(usualPlaces('Tank')).toEqual({ tank: 0, healer: 1, dps: 3 });
    expect(usualPlaces('Healer')).toEqual({ tank: 1, healer: 0, dps: 3 });
    expect(usualPlaces('DPS')).toEqual({ tank: 1, healer: 1, dps: 2 });
  });
});

describe('which groups are listed', () => {
  it('keeps the groups that have not started, soonest first, and drops one at its start', () => {
    const now = new Date('2099-01-10T12:00:00Z');
    const list = upcoming(
      [
        group({ id: 3, starts_at: '2099-01-12T00:00:00Z' }),
        group({ id: 1, starts_at: '2099-01-10T12:00:00Z' }),
        group({ id: 2, starts_at: '2099-01-10T20:00:00Z' }),
        group({ id: 0, starts_at: '2099-01-09T20:00:00Z' })
      ],
      now
    );
    expect(list.map((g) => g.id)).toEqual([2, 3]);
  });
});

describe('times', () => {
  it('reads a datetime-local value as the viewer’s own clock, and empty or bad values as nothing', () => {
    expect(instantOfLocal('2099-01-10T20:00')).toBe(new Date('2099-01-10T20:00').toISOString());
    expect(instantOfLocal('')).toBeNull();
    expect(instantOfLocal('soon')).toBeNull();
  });

  it('gives an instant’s date in the viewer’s own zone', () => {
    expect(localDateOf('2099-01-10T12:00:00Z')).toBe('2099-01-10');
    const local = new Date(2099, 0, 10, 23, 30);
    expect(localDateOf(local.toISOString())).toBe('2099-01-10');
  });
});

describe('item level', () => {
  it('averages the synced levels and says nothing when there are none', () => {
    expect(averageItemLevel([270, 280, null, 275])).toBe(275);
    expect(averageItemLevel([null, 0])).toBeNull();
    expect(averageItemLevel([])).toBeNull();
  });
});
