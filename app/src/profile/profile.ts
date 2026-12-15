import { itemLinkData, type CatalogItem, type ItemLinkData } from './lootPriority';
import { awardDate, easternToday } from '../lib/dates';

// What a player profile shows, worked out from its reads (#868 part 1). The
// rules match the current site's renderProfile() and its helpers, so the
// recorded behavior in tests/behavior/profile.js holds on both.

export type SeasonWindow = { name: string; code: string | null; start: string | null; end: string | null };

export type SeasonRow = { code: string; display_name: string; starts_at: string | null; ends_at: string | null };

// The seasons a team sees (#1714): every one that has started, plus only the
// next one. Seasons go in an expansion at a time, undated until Blizzard
// dates them, so the rest stay hidden until the one before them starts.
// Takes the rows in season order: dated by date, then undated by position.
export function visibleSeasons<T extends { starts_at: string | null }>(rows: T[], today = easternToday()): T[] {
  const next = rows.findIndex((s) => s.starts_at === null || s.starts_at > today);
  return next === -1 ? rows : rows.slice(0, next + 1);
}

// The tier current today, by the same rule as current_season() (#933): the
// latest seasons row whose start has passed, or null before the first tier.
// A season with no date yet (#1717) has not started.
export function currentSeason(seasons: SeasonRow[], today = easternToday()): SeasonRow | null {
  const started = seasons.filter(
    (s): s is SeasonRow & { starts_at: string } => s.starts_at !== null && s.starts_at <= today
  );
  return started.sort((a, b) => (a.starts_at < b.starts_at ? 1 : -1))[0] ?? null;
}

// Attendance

export type AttendanceRow = { raid_date: string; status: string | null; report_excluded: boolean };

// How much each status counts toward attendance, before a team sets its own
// (#1525): every team starts on these. Not on Roster, and a night with no
// status yet, do not count at all.
export const ATTENDANCE_WEIGHTS: Record<string, number> = {
  Present: 1,
  Bench: 1,
  'Extended Leave': 1,
  Excused: 0.8,
  'Late (with notice)': 0.9,
  'Late (no notice)': 0.5,
  'No Show': 0
};

// A team's shares (#1525): every set it has saved, newest first, and whether
// a change recounts the season (every night by the newest set) or applies
// from the change on (each night by the set in force on its date).
export type ShareMode = 'recount' | 'from_change';
export type AttendanceShares = { mode: ShareMode; sets: { from: string; shares: Record<string, number> }[] };

export const DEFAULT_SHARES: AttendanceShares = {
  mode: 'recount',
  sets: [{ from: '2000-01-01', shares: ATTENDANCE_WEIGHTS }]
};

export function shareFor(shares: AttendanceShares, status: string, date: string): number {
  const set =
    shares.mode === 'recount' ? shares.sets[0] : (shares.sets.find((s) => s.from <= date) ?? shares.sets.at(-1));
  return set?.shares[status] ?? 0;
}

const FLAGGED = new Set(['No Show', 'Excused', 'Late (with notice)', 'Late (no notice)']);

const inWindow = (date: string, start: string | null, end: string | null) =>
  (!start || date >= start) && (!end || date <= end);

export type Attendance = { pct: number; flagged: { date: string; status: string }[] };

export function attendance(
  rows: AttendanceRow[],
  season: SeasonWindow,
  joinDate: string | null,
  shares: AttendanceShares = DEFAULT_SHARES
): Attendance {
  const nights = rows.filter((r) => !r.report_excluded);
  // The percentage starts at the later of the season start and the join date,
  // so nights before someone joined never count against them.
  const from = joinDate && (!season.start || joinDate > season.start) ? joinDate : season.start;
  const counted = nights.filter(
    (r) => r.status && r.status !== 'Not on Roster' && inWindow(r.raid_date, from, season.end)
  );
  const pct = counted.length
    ? Math.round(
        (counted.reduce((sum, r) => sum + shareFor(shares, r.status!, r.raid_date), 0) / counted.length) * 1000
      ) / 10
    : 100;
  const flagged = nights
    .filter((r) => r.status && FLAGGED.has(r.status) && inWindow(r.raid_date, season.start, season.end))
    .sort((a, b) => (a.raid_date < b.raid_date ? 1 : a.raid_date > b.raid_date ? -1 : 0))
    .map((r) => ({ date: r.raid_date, status: r.status! }));
  return { pct, flagged };
}

export const formatPct = (pct: number) => `${pct.toFixed(1)}%`;

// Loot

export type LootRow = {
  id: number;
  track: string | null;
  season: string | null;
  awarded_at: string;
  items: ({ name: string } & Pick<CatalogItem, 'wow_item_id' | 'is_ptr' | 'icon'>) | null;
  // Where an earlier character received it (#942 step 5b): an old main's name,
  // or the team they left. Null or missing for the character's own loot.
  from?: string | null;
  // Set by countedLoot() (#1561); missing means Main spec.
  offSpec?: boolean;
  counted?: boolean;
};

export type Difficulty = 'Mythic' | 'Heroic' | 'Normal' | 'Other';
export type Award = {
  key: number;
  name: string;
  link: ItemLinkData | null;
  difficulty: Difficulty;
  date: string;
  awardedAt: string;
  from: string | null;
  offSpec: boolean;
  counted: boolean;
};

export const difficultyOf = (track: string | null): Difficulty =>
  track === 'Myth' ? 'Mythic' : track === 'Hero' ? 'Heroic' : track === 'Champion' ? 'Normal' : 'Other';

// `count` is the items received: Off spec awards are listed but, once the
// team saved a list, not counted (#1561).
export type SeasonLoot = {
  season: string;
  awards: Award[];
  count: number;
  last: { date: string; awards: Award[] } | null;
};

export function seasonLoot(rows: LootRow[], season: SeasonWindow): SeasonLoot {
  const awards = rows
    .filter((r) => season.code === null || r.season === season.code)
    .map((r) => ({
      key: r.id,
      name: r.items?.name ?? 'Unknown Item',
      link: itemLinkData(r.items),
      difficulty: difficultyOf(r.track),
      date: awardDate(r.awarded_at),
      awardedAt: r.awarded_at,
      from: r.from ?? null,
      offSpec: r.offSpec ?? false,
      counted: r.counted ?? true
    }))
    .sort((a, b) => (a.awardedAt < b.awardedAt ? 1 : a.awardedAt > b.awardedAt ? -1 : b.key - a.key));
  const newest = awards[0];
  return {
    season: season.name,
    awards,
    count: awards.filter((a) => a.counted).length,
    last: newest ? { date: newest.date, awards: awards.filter((a) => a.date === newest.date) } : null
  };
}

// Equipped gear

export type GearRow = {
  equipment_slot: string;
  wow_item_id: number | null;
  item_level: number | null;
  track: string | null;
};

// Gear-panel order, and the names shown for Blizzard's slot keys.
export const EQUIPMENT_SLOTS: [string, string][] = [
  ['HEAD', 'Head'],
  ['NECK', 'Neck'],
  ['SHOULDER', 'Shoulder'],
  ['BACK', 'Back'],
  ['CHEST', 'Chest'],
  ['WRIST', 'Wrist'],
  ['HANDS', 'Hands'],
  ['WAIST', 'Waist'],
  ['LEGS', 'Legs'],
  ['FEET', 'Feet'],
  ['FINGER_1', 'Finger 1'],
  ['FINGER_2', 'Finger 2'],
  ['TRINKET_1', 'Trinket 1'],
  ['TRINKET_2', 'Trinket 2'],
  ['MAIN_HAND', 'Main Hand'],
  ['OFF_HAND', 'Off Hand']
];

export type EquippedItem = {
  slot: string;
  item: string;
  link: ItemLinkData | null;
  itemLevel: number | null;
  track: string | null;
};

// What the catalog knows of a worn item: its name, and its icon for the link.
export type WornItem = { name: string; icon: string | null; is_ptr: boolean };

export function equippedGear(rows: GearRow[], itemsByWowId: Map<number, WornItem>): EquippedItem[] {
  const bySlot = new Map(rows.map((r) => [r.equipment_slot, r]));
  const gear: EquippedItem[] = [];
  for (const [key, label] of EQUIPMENT_SLOTS) {
    const row = bySlot.get(key);
    if (!row) continue;
    const id = row.wow_item_id;
    const known = id === null ? undefined : itemsByWowId.get(id);
    gear.push({
      slot: label,
      item: known?.name || `Item #${id}`,
      link: id === null ? null : { wowId: id, ptr: known?.is_ptr ?? false, icon: known?.icon ?? null },
      itemLevel: row.item_level,
      track: row.track
    });
  }
  return gear;
}

// Header

// Realm names as the armory, Raider.IO and Warcraft Logs write them in
// addresses: lower case, apostrophes dropped, spaces as hyphens.
export function realmSlug(realm: string): string {
  return realm.toLowerCase().replace(/'/g, '').replace(/\s+/g, '-');
}

export function characterLinks(nameRealm: string) {
  const dash = nameRealm.indexOf('-');
  if (dash <= 0) return null;
  const name = encodeURIComponent(nameRealm.slice(0, dash).trim());
  const realm = realmSlug(nameRealm.slice(dash + 1).trim());
  return {
    warcraftLogs: `https://www.warcraftlogs.com/character/us/${realm}/${name}`,
    raiderIo: `https://raider.io/characters/us/${realm}/${name}`,
    armory: `https://worldofwarcraft.com/en-us/character/us/${realm}/${name}`
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatJoinDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return date;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

// Relative-age text ("3d ago", "just now") for a profile-card signal
// (#1311, same wording as the current site's timeAgoLabel()). null means the
// signal has never fired, so callers show nothing rather than a label.
export function timeAgoLabel(iso: string | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (isNaN(then)) return '';
  const seconds = Math.floor((Date.now() - then) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

export type ProfileTag = 'Trial' | 'Bench' | 'Backup Tank' | 'Backup Healer';

export function profileTags(p: {
  is_trial: boolean;
  is_bench: boolean;
  is_backup_tank: boolean;
  is_backup_healer: boolean;
}): ProfileTag[] {
  const tags: ProfileTag[] = [];
  if (p.is_trial) tags.push('Trial');
  if (p.is_bench) tags.push('Bench');
  if (p.is_backup_tank) tags.push('Backup Tank');
  if (p.is_backup_healer) tags.push('Backup Healer');
  return tags;
}
