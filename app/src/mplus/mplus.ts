// M+ Groups (#1529): Mythic+ groups a raider starts, and who asked to join.
// The pure parts: what a group's places are, how it reads, which are still to
// come. The reads and writes are in useMplus.ts.
import { ARMOR_BY_CLASS, type PlayerRow } from '../roster/roster';

export const ROLES = ['Tank', 'Healer', 'DPS'] as const;
export type MplusRole = (typeof ROLES)[number];
export type MemberStatus = 'requested' | 'member' | 'declined';
export type Armor = 'Plate' | 'Mail' | 'Leather' | 'Cloth';
export const ARMORS: readonly Armor[] = ['Plate', 'Mail', 'Leather', 'Cloth'];

// A group of five: the leader and four places.
export const GROUP_SIZE = 5;
export const MAX_NEEDED = GROUP_SIZE - 1;

export type GroupRow = {
  id: number;
  team_id: number;
  leader_player_id: number;
  starts_at: string;
  dungeon_id: number | null;
  key_min: number;
  key_max: number | null;
  need_tank: number;
  need_healer: number;
  need_dps: number;
  armor_type: Armor | null;
  note: string | null;
};

export type MemberRow = { group_id: number; player_id: number; role: MplusRole; status: MemberStatus };

// The role a character's spec plays, as an M+ group counts it: Melee and
// Ranged are both DPS.
export function roleOfSpec(role: string | null | undefined): MplusRole {
  return role === 'Tank' ? 'Tank' : role === 'Heal' ? 'Healer' : 'DPS';
}

export const armorOf = (player: PlayerRow | undefined): Armor | null => {
  const className = player?.classes_specs?.class;
  return className ? (ARMOR_BY_CLASS[className] ?? null) : null;
};

// "+10", or "+10 to +12".
export function keyLabel(group: Pick<GroupRow, 'key_min' | 'key_max'>): string {
  return group.key_max && group.key_max !== group.key_min
    ? `+${group.key_min} to +${group.key_max}`
    : `+${group.key_min}`;
}

export type Places = { tank: number; healer: number; dps: number };

// The places a usual group still wants beside its leader: one tank, one
// healer and three DPS, less the leader's own role.
export function usualPlaces(leader: MplusRole): Places {
  return { tank: leader === 'Tank' ? 0 : 1, healer: leader === 'Healer' ? 0 : 1, dps: leader === 'DPS' ? 2 : 3 };
}

// The places the leader still wants, counted off by who has taken them: the
// members besides the leader, by the role they bring. Nothing is stored, so a
// member who leaves opens theirs again.
export function placesOpen(group: GroupRow, members: MemberRow[]): Places {
  const taken = (role: MplusRole) =>
    members.filter((m) => m.status === 'member' && m.player_id !== group.leader_player_id && m.role === role).length;
  return {
    tank: Math.max(0, group.need_tank - taken('Tank')),
    healer: Math.max(0, group.need_healer - taken('Healer')),
    dps: Math.max(0, group.need_dps - taken('DPS'))
  };
}

export const memberCount = (members: MemberRow[]) => members.filter((m) => m.status === 'member').length;

// "a healer and 2 DPS", or '' when nothing is wanted.
export function neededLabel(places: Places): string {
  const parts = [
    places.tank ? (places.tank === 1 ? 'a tank' : `${places.tank} tanks`) : '',
    places.healer ? (places.healer === 1 ? 'a healer' : `${places.healer} healers`) : '',
    places.dps ? (places.dps === 1 ? '1 DPS' : `${places.dps} DPS`) : ''
  ].filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

// The groups still to come, soonest first. A group drops off at its start.
export const upcoming = (groups: GroupRow[], now: Date): GroupRow[] =>
  groups.filter((g) => new Date(g.starts_at) > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));

// The viewer's own local calendar date for an instant, as the Calendar's days
// are: a group starting at 8 PM Eastern shows on that day for someone in
// Eastern, and on the day it falls on for someone elsewhere.
export function localDateOf(instant: string): string {
  const d = new Date(instant);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// "Sat, Dec 5, 8:00 PM" in the viewer's own zone.
export function whenLabel(instant: string): string {
  return new Date(instant).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

// What a datetime-local box holds (the viewer's own clock) as the instant it
// means, for the database. null when it is empty or not a date.
export function instantOfLocal(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// The average of a character's equipped item levels, rounded, or null when
// none are synced.
export function averageItemLevel(levels: (number | null)[]): number | null {
  const known = levels.filter((l): l is number => l != null && l > 0);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
}
