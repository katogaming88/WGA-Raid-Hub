// The Roster page's data, turned into what it shows (#870). Kept apart from
// the component so the rules (who is listed, in what order, how item level is
// worked out) are tested without rendering.

import {
  attendance,
  DEFAULT_SHARES,
  seasonLoot,
  type AttendanceRow,
  type AttendanceShares,
  type LootRow,
  type SeasonWindow
} from '../profile/profile';
import type { NameRow } from './names';

export type Role = 'Tank' | 'Heal' | 'Melee' | 'Ranged';

export const ROLE_ORDER: Role[] = ['Tank', 'Heal', 'Melee', 'Ranged'];
export const ROLE_LABELS: Record<Role, string> = { Tank: 'Tanks', Heal: 'Healers', Melee: 'Melee', Ranged: 'Ranged' };

export type PlayerRow = {
  id: number;
  name_realm: string;
  url_code?: string | null;
  nickname: string | null;
  is_trial: boolean;
  is_bench: boolean;
  tier_pieces_equipped: number | null;
  // When the gear sync last counted them (#1359's Tier sets report).
  tier_pieces_synced_at?: string | null;
  join_date?: string | null;
  team_member_id?: number | null;
  // The unclaimed Member carrying this character while nobody has claimed it
  // (#1485); null once it has a membership.
  name_id?: number | null;
  classes_specs: { class: string; spec: string; role: string | null } | null;
};

export type GearRow = { player_id: number; equipment_slot: string; item_level: number | null };

export type IncomingRow = {
  signup_id: number | null;
  signup_name_realm: string | null;
  class: string | null;
  spec: string | null;
  role: string | null;
  swap_from_name_realm?: string | null;
};

// How a signup reads on the Projected Roster (#1342): a character already on
// the roster stays, one replacing theirs is a change, anything else is new.
export type SignupKind = 'stays' | 'swap' | 'new';

export type ProjectedRaider = {
  signupId: number;
  name: string;
  nameRealm: string;
  className: string;
  spec: string;
  role: Role;
  kind: SignupKind;
  // The character it replaces, on a swap, and whether that one is a Trial:
  // a swap left unset takes it when signups close (#1871).
  swapFrom: string | null;
  swapFromTrial: boolean | null;
};

export type ProjectedGroup = { role: Role; label: string; raiders: ProjectedRaider[] };

const nameKey = (nameRealm: string) => nameRealm.toLowerCase().replace(/\s/g, '');

export function toProjected(
  rows: IncomingRow[],
  roster: Array<{ name_realm: string; is_trial: boolean }>
): ProjectedGroup[] {
  const onRoster = new Map(roster.map((p) => [nameKey(p.name_realm), p.is_trial]));
  const raiders: ProjectedRaider[] = [];
  for (const row of rows) {
    const nameRealm = row.signup_name_realm?.trim();
    if (!nameRealm || row.signup_id == null || !isRole(row.role)) continue;
    const kind: SignupKind = onRoster.has(nameKey(nameRealm)) ? 'stays' : row.swap_from_name_realm ? 'swap' : 'new';
    raiders.push({
      signupId: row.signup_id,
      name: firstName(nameRealm),
      nameRealm,
      className: row.class ?? '',
      spec: row.spec ?? '',
      role: row.role,
      kind,
      swapFrom: kind === 'swap' ? firstName(row.swap_from_name_realm!) : null,
      swapFromTrial: kind === 'swap' ? (onRoster.get(nameKey(row.swap_from_name_realm!)) ?? null) : null
    });
  }
  return ROLE_ORDER.map((role) => ({
    role,
    label: ROLE_LABELS[role],
    raiders: raiders.filter((r) => r.role === role).sort((a, b) => a.name.localeCompare(b.name))
  })).filter((group) => group.raiders.length > 0);
}

export type Status = 'Trial' | 'Bench';

export type Raider = {
  key: string;
  // The roster character behind a row, and its profile address code. Null for
  // a signup on next season's roster.
  playerId: number | null;
  urlCode: string | null;
  // What the roster calls them: the claimed Name's label when there is one
  // (#1355), else the nickname, else the character's own name.
  name: string;
  // The character's own name, shown beside a Name/nickname.
  character: string | null;
  className: string;
  spec: string;
  role: Role;
  itemLevel: number | null;
  tierPieces: number | null;
  statuses: Status[];
  // The names row claiming this row's membership, if any (#1355) -- lets the
  // row carry its own officer actions (Edit/Remove claim/Archive Member).
  nameId?: number | null;
  teamMemberId?: number | null;
};

export type RoleGroup = { role: Role; label: string; raiders: Raider[] };

const isRole = (role: string | null | undefined): role is Role => ROLE_ORDER.includes(role as Role);

export const firstName = (nameRealm: string) => nameRealm.split('-')[0]!.trim();

export type SignupSeasonRow = {
  season_code: string;
  seasons: { starts_at: string | null; display_name: string } | null;
};

// The seasons with signups open, newest first. An undated season (#1714) is
// the newest, so the Sign up button offers it over the running one.
export function newestSignupSeasons(rows: SignupSeasonRow[]): { code: string; name: string }[] {
  const startOf = (r: SignupSeasonRow) => (r.seasons ? (r.seasons.starts_at ?? '9999-12-31') : '');
  return [...rows]
    .sort((a, b) => (startOf(a) < startOf(b) ? 1 : -1))
    .map((r) => ({ code: r.season_code, name: r.seasons?.display_name ?? r.season_code }));
}

// Blizzard's equipped item level: the sixteen gear slots averaged, with a
// two-handed weapon counted in both hands when the off hand is empty. The shirt
// and tabard carry no item level that counts.
const GEAR_SLOTS = 16;
const IGNORED_SLOTS = new Set(['SHIRT', 'TABARD']);

export function equippedItemLevel(gear: Pick<GearRow, 'equipment_slot' | 'item_level'>[]): number | null {
  const levels = new Map<string, number>();
  for (const row of gear) {
    if (IGNORED_SLOTS.has(row.equipment_slot) || row.item_level == null) continue;
    levels.set(row.equipment_slot, row.item_level);
  }
  if (levels.size === 0) return null;
  let total = 0;
  for (const level of levels.values()) total += level;
  const mainHand = levels.get('MAIN_HAND');
  if (mainHand !== undefined && !levels.has('OFF_HAND')) total += mainHand;
  return Math.round((total / GEAR_SLOTS) * 10) / 10;
}

function groupByRole(raiders: Raider[]): RoleGroup[] {
  return ROLE_ORDER.map((role) => ({
    role,
    label: ROLE_LABELS[role],
    raiders: raiders.filter((r) => r.role === role).sort((a, b) => a.name.localeCompare(b.name))
  })).filter((group) => group.raiders.length > 0);
}

// The claimed Name for each membership, keyed by team_member_id (#1355).
// A row with no team_member_id, or whose membership nobody has claimed a
// Name for yet, has none.
function claimedNameByMember(names: NameRow[]): Map<number, { id: number; label: string }> {
  const map = new Map<number, { id: number; label: string }>();
  for (const n of names) if (n.team_member_id !== null) map.set(n.team_member_id, { id: n.id, label: n.label });
  return map;
}

// A character's Name: its membership's claimed one, or the unclaimed Member
// carrying it while nobody has claimed it (#1485).
function nameOfPlayer(names: NameRow[]): (p: PlayerRow) => { id: number; label: string } | undefined {
  const claimed = claimedNameByMember(names);
  const byId = new Map(names.map((n) => [n.id, { id: n.id, label: n.label }]));
  return (p) =>
    p.team_member_id != null ? claimed.get(p.team_member_id) : p.name_id != null ? byId.get(p.name_id) : undefined;
}

// Unclaimed Members that carry a character: that character's row shows them,
// so they get no row of their own (#1485).
export function carried(players: PlayerRow[]): Set<number> {
  return new Set(players.map((p) => p.name_id).filter((id): id is number => id != null));
}

// Bare Names with no role guess (#1355): nothing places them on the roster,
// so the page lists them as plain rows with no group of their own, only in
// the unfiltered Everyone view. Sorted by label, like every other grouping.
// A bare Name with a role folds into that role's group in toRoster() instead.
export function bareNames(names: NameRow[], players: PlayerRow[] = []): NameRow[] {
  const withCharacter = carried(players);
  return names
    .filter((n) => n.team_member_id === null && !n.role && !withCharacter.has(n.id))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// Claimed Names whose membership is current and has no character on the
// roster (#1355): Kat's "No characters yet" row, listed below the role groups
// since a claimed Name's role guess no longer counts. `current` is the
// memberships the viewer can tell are current, null while that is unknown, so
// a departed member's Name never shows as if they were still here.
export function nameOnlyRows(names: NameRow[], players: PlayerRow[], current: ReadonlySet<number> | null): NameRow[] {
  if (!current) return [];
  const rostered = new Set(players.map((p) => p.team_member_id).filter((id): id is number => id != null));
  return names
    .filter((n) => n.team_member_id !== null && current.has(n.team_member_id) && !rostered.has(n.team_member_id))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// A character on the roster with no spec yet (#1724): Blizzard had none for
// it, or it joined before the join read a below-max-level character's spec.
// It has no role group to sit in, so it gets its own row below them, with its
// claimed Member's label, instead of hiding it and its Member both.
export type NoSpecRow = {
  playerId: number;
  name: string;
  character: string;
  teamMemberId: number | null;
  nameId: number | null;
};

export function noSpecRows(players: PlayerRow[], names: NameRow[] = []): NoSpecRow[] {
  const nameOf = nameOfPlayer(names);
  return players
    .filter((p) => p.name_realm.trim() && !isRole(p.classes_specs?.role))
    .map((p) => {
      const character = firstName(p.name_realm);
      const claim = nameOf(p);
      return {
        playerId: p.id,
        name: claim?.label ?? (p.nickname?.trim() || character),
        character,
        teamMemberId: p.team_member_id ?? null,
        nameId: claim?.id ?? null
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// A player with no role is not in a role group: noSpecRows() lists them.
export function toRoster(players: PlayerRow[], gear: GearRow[], names: NameRow[] = []): RoleGroup[] {
  const gearByPlayer = new Map<number, GearRow[]>();
  for (const row of gear) {
    const rows = gearByPlayer.get(row.player_id) ?? [];
    rows.push(row);
    gearByPlayer.set(row.player_id, rows);
  }
  const nameOf = nameOfPlayer(names);
  const withCharacter = carried(players);
  const raiders: Raider[] = [];
  for (const p of players) {
    const role = p.classes_specs?.role;
    if (!p.name_realm.trim() || !isRole(role)) continue;
    const character = firstName(p.name_realm);
    const claim = nameOf(p);
    const name = claim?.label ?? (p.nickname?.trim() || character);
    const statuses: Status[] = [];
    if (p.is_trial) statuses.push('Trial');
    if (p.is_bench) statuses.push('Bench');
    raiders.push({
      key: `player-${p.id}`,
      playerId: p.id,
      urlCode: p.url_code ?? null,
      name,
      character: name === character ? null : character,
      className: p.classes_specs!.class,
      spec: p.classes_specs!.spec,
      role,
      itemLevel: equippedItemLevel(gearByPlayer.get(p.id) ?? []),
      tierPieces: p.tier_pieces_equipped,
      statuses,
      nameId: claim?.id ?? null,
      teamMemberId: p.team_member_id ?? null
    });
  }
  // A bare Name an officer gave a role guess: no character, so it takes its
  // role's group directly rather than waiting for one (#1355).
  for (const n of names) {
    if (n.team_member_id !== null || !isRole(n.role) || withCharacter.has(n.id)) continue;
    raiders.push({
      key: `name-${n.id}`,
      playerId: null,
      urlCode: null,
      name: n.label,
      character: null,
      className: '',
      spec: '',
      role: n.role,
      itemLevel: null,
      tierPieces: null,
      statuses: [],
      nameId: n.id,
      teamMemberId: null
    });
  }
  return groupByRole(raiders);
}

// Approved signups not yet on the roster: the next season's projected roster.
export function toIncoming(rows: IncomingRow[]): RoleGroup[] {
  const raiders: Raider[] = [];
  for (const row of rows) {
    const nameRealm = row.signup_name_realm?.trim();
    if (!nameRealm || !isRole(row.role)) continue;
    raiders.push({
      key: `signup-${row.signup_id}`,
      playerId: null,
      urlCode: null,
      name: firstName(nameRealm),
      character: null,
      className: row.class ?? '',
      spec: row.spec ?? '',
      role: row.role,
      itemLevel: null,
      tierPieces: null,
      statuses: []
    });
  }
  return groupByRole(raiders);
}

// Tier sets are one per armor type, so officers plan around this split.
export const ARMOR_BY_CLASS: Record<string, 'Cloth' | 'Leather' | 'Mail' | 'Plate'> = {
  Mage: 'Cloth',
  Priest: 'Cloth',
  Warlock: 'Cloth',
  'Demon Hunter': 'Leather',
  Druid: 'Leather',
  Monk: 'Leather',
  Rogue: 'Leather',
  Evoker: 'Mail',
  Hunter: 'Mail',
  Shaman: 'Mail',
  'Death Knight': 'Plate',
  Paladin: 'Plate',
  Warrior: 'Plate'
};

export const ARMOR_ORDER = ['Cloth', 'Leather', 'Mail', 'Plate'] as const;

export type RosterSummary = {
  total: number;
  trial: number;
  bench: number;
  roles: { role: Role; label: string; count: number }[];
  averageItemLevel: number | null;
  lowest: { name: string; itemLevel: number } | null;
  withoutGear: number;
  armor: { type: (typeof ARMOR_ORDER)[number]; count: number }[];
};

export function summarize(groups: RoleGroup[]): RosterSummary {
  const raiders = groups.flatMap((g) => g.raiders);
  const geared = raiders.filter((r): r is Raider & { itemLevel: number } => r.itemLevel !== null);
  const lowest = geared.reduce<(typeof geared)[number] | null>(
    (low, r) => (low === null || r.itemLevel < low.itemLevel ? r : low),
    null
  );
  const average = geared.length
    ? Math.round((geared.reduce((sum, r) => sum + r.itemLevel, 0) / geared.length) * 10) / 10
    : null;
  return {
    total: raiders.length,
    trial: raiders.filter((r) => r.statuses.includes('Trial')).length,
    bench: raiders.filter((r) => r.statuses.includes('Bench')).length,
    roles: ROLE_ORDER.map((role) => ({
      role,
      label: ROLE_LABELS[role],
      count: raiders.filter((r) => r.role === role).length
    })),
    averageItemLevel: average,
    lowest: lowest ? { name: lowest.name, itemLevel: lowest.itemLevel } : null,
    withoutGear: raiders.length - geared.length,
    armor: ARMOR_ORDER.map((type) => ({
      type,
      count: raiders.filter((r) => ARMOR_BY_CLASS[r.className] === type).length
    }))
  };
}

export function summaryLine(summary: RosterSummary): string {
  const parts = [`${summary.total} ${summary.total === 1 ? 'raider' : 'raiders'}`];
  if (summary.trial) parts.push(`${summary.trial} on trial`);
  if (summary.bench) parts.push(`${summary.bench} on the bench`);
  return parts.join(', ');
}

export function classColor(className: string): string {
  return `var(--class-${className.toLowerCase().replace(/\s+/g, '-')}, var(--text))`;
}

// Officer-only numbers for each raider (Kat, 2026-09-14): this season's
// attendance and items awarded, worked out the way the profile does so the
// two always agree. Other raiders never see these, to keep loot and
// attendance comparisons out of the public roster.
export type OfficerStats = { attendancePct: number; items: number };

//
// Items count every item the raider received this season (Kat, 2026-09-15),
// so loot on an earlier character counts for the roster row it now belongs
// to: `earlierOwner` maps each earlier character to that row. Rows are counted
// once however many reads they came from.
export function officerStats(
  players: Pick<PlayerRow, 'id' | 'join_date'>[],
  attendanceRows: (AttendanceRow & { player_id: number | null })[],
  lootRows: (LootRow & { player_id: number | null })[],
  season: SeasonWindow,
  earlierOwner: Map<number, number> = new Map(),
  shares: AttendanceShares = DEFAULT_SHARES
): Map<number, OfficerStats> {
  const nights = new Map<number, AttendanceRow[]>();
  for (const row of attendanceRows)
    if (row.player_id !== null) nights.set(row.player_id, [...(nights.get(row.player_id) ?? []), row]);
  const loot = new Map<number, LootRow[]>();
  const counted = new Set<number>();
  for (const row of lootRows) {
    if (row.player_id === null || counted.has(row.id)) continue;
    counted.add(row.id);
    const owner = earlierOwner.get(row.player_id) ?? row.player_id;
    loot.set(owner, [...(loot.get(owner) ?? []), row]);
  }
  return new Map(
    players.map((p) => [
      p.id,
      {
        attendancePct: attendance(nights.get(p.id) ?? [], season, p.join_date ?? null, shares).pct,
        items: seasonLoot(loot.get(p.id) ?? [], season).count
      }
    ])
  );
}
