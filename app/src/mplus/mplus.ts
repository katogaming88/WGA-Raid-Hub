// M+ Groups (#1529): Mythic+ groups a raider starts, and who asked to join.
// The pure parts: what a group's places are, how it reads, which are still to
// come. The reads and writes are in useMplus.ts.
import type { PlayerRow } from '../roster/roster';
import { ARMOR_BY_CLASS, type Armor, type MplusRole } from '../../../supabase/functions/_shared/mplus.ts';

// The rules the bot shares (#1889).
export * from '../../../supabase/functions/_shared/mplus.ts';

export type MemberStatus = 'requested' | 'member' | 'declined';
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

export type MemberRow = {
  group_id: number;
  player_id: number;
  role: MplusRole;
  status: MemberStatus;
  // Their Discord reminder, in minutes before the run (#1889); null is none.
  remind_minutes: number | null;
};

// Whether the bot can message the viewer, as my_discord_dm_state() answers.
export type DmState = 'unlinked' | 'unknown' | 'open' | 'closed';

export const armorOf = (player: PlayerRow | undefined): Armor | null => {
  const className = player?.classes_specs?.class;
  return className ? (ARMOR_BY_CLASS[className] ?? null) : null;
};

export const memberCount = (members: MemberRow[]) => members.filter((m) => m.status === 'member').length;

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
