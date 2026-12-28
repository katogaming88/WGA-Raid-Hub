// The profile's loot priority list (#868 part 2): the raider's BiS picks for
// the season, where they stand on each item's Heroic and Mythic list, and
// whether they already have the item. Same rules as the current site's BiS
// List (renderProfile(), bisMergeWishlistPrefs()), recorded in
// tests/behavior/profile.js. Only BiS picks are listed (#1032, #1033).

import type { SeasonWindow } from './profile';
import { awardDate } from '../lib/dates';

export type WishlistRow = {
  item_id: number;
  status: string;
  slot: string | null;
  season: string | null;
  // A copy of a ring or trinket BiS the current site saves in the other slot.
  synced_bis?: boolean;
};
export type CatalogItem = {
  id: number;
  name: string;
  slot: string;
  wcl_zone_id: number | null;
  is_placeholder: boolean;
  // What the wishlist editor filters on (wishlist.ts).
  armor_type?: string | null;
  // jsonb: a list of STRENGTH, AGILITY and INTELLECT.
  main_stats?: unknown;
  weapon_subtype?: string | null;
  // jsonb: a list of Blizzard's secondary stat names; empty on most trinkets.
  secondary_stats?: unknown;
  // A Mythic kill drops it at 9/6, above a regular Mythic version (#2086).
  drops_myth_top?: boolean;
  // Where it comes from: raid, dungeon or crafted. A dungeon item is offered only
  // in the seasons listed in item_seasons (#1166), a crafted one in every season
  // of its expansion (#1335); useCatalog fills `seasons` either way.
  source?: string | null;
  seasons?: string[];
  // For the Wowhead link: Blizzard's item id, whether Wowhead files it under
  // PTR, and the icon's name on Wowhead's image server.
  wow_item_id?: number | null;
  is_ptr?: boolean | null;
  icon?: string | null;
  // Wowhead shows an Equip or Use line, or a socket (on a ring or neck, the
  // extra one): the rare-item suggestion (#2231). Null until checked; raid
  // weapons, armor, rings and necks are.
  has_effect?: boolean | null;
  has_socket?: boolean | null;
  // The bosses that drop it, in the raid's order (#2222).
  bosses?: { name: string; order: number }[];
  // The dungeon an M+ item drops in (#2222).
  dungeon?: string | null;
  // Bind on Equip: raid trash drops it, so no boss is on file (#2222).
  is_boe?: boolean | null;
  // A crafted item's profession, and whether the wearer needs it too (#2222).
  crafting_profession?: string | null;
  wear_needs_profession?: boolean | null;
};

const SECONDARY_LABEL: Record<string, string> = {
  CRIT_RATING: 'Crit',
  HASTE_RATING: 'Haste',
  MASTERY_RATING: 'Mastery',
  VERSATILITY: 'Vers'
};

// "Crit, Haste", or '' for an item that rolls none (#2063).
export const secondaryLabel = (stats: unknown): string =>
  Array.isArray(stats)
    ? stats
        .map((s) => SECONDARY_LABEL[s as string])
        .filter(Boolean)
        .join(', ')
    : '';

// Where an item's name links to on Wowhead. A still-PTR item needs the PTR
// address, or Wowhead shows it with no stats (#561).
export type ItemLinkData = { wowId: number; ptr: boolean; icon: string | null };

export const itemLinkData = (item: Pick<CatalogItem, 'wow_item_id' | 'is_ptr' | 'icon'> | null | undefined) =>
  item?.wow_item_id ? { wowId: item.wow_item_id, ptr: !!item.is_ptr, icon: item.icon ?? null } : null;

// Not from a raid: never ranked, and in season only where its `seasons` says.
// The small tag a dungeon or crafted item wears; a raid item has none.
const SOURCE_TAGS: Record<string, string> = { tier: 'Tier', dungeon: 'M+', crafted: 'Crafted' };
export const sourceTag = (source: string): string | null => SOURCE_TAGS[source] ?? null;

// Where to get an item, in words (#2222): a raid item's or tier token's
// bosses, an M+ item's dungeon, or the profession that makes a crafted
// one. A raid BoE has no boss, so it says BoE. '' when not known.
export function whereFrom(item: CatalogItem): string {
  if (item.crafting_profession) {
    const needs = item.wear_needs_profession ? ` (needs ${item.crafting_profession} to wear)` : '';
    return `Made with ${item.crafting_profession}${needs}`;
  }
  if (item.dungeon) return item.dungeon;
  return (item.bosses ?? []).map((b) => b.name).join(' / ') || (item.is_boe ? 'BoE' : '');
}

// The order a wishlist lists items in (#2222): tier, raid by boss, M+, crafted
// anyone can wear, crafted that needs the profession, then by name. A raid
// item with no known boss comes after the ones with one.
export type Placed = { source: string; name: string; catalog: CatalogItem };
const placeOf = ({ source, catalog }: Placed) =>
  source === 'crafted' && catalog.wear_needs_profession ? 4 : ['tier', 'raid', 'dungeon', 'crafted'].indexOf(source);
export function bySource(a: Placed, b: Placed): number {
  const [bossA, bossB] = [a.catalog.bosses?.[0], b.catalog.bosses?.[0]];
  return (
    placeOf(a) - placeOf(b) ||
    (bossA?.order ?? NO_BOSS) - (bossB?.order ?? NO_BOSS) ||
    (bossA?.name ?? '').localeCompare(bossB?.name ?? '') ||
    a.name.localeCompare(b.name)
  );
}
// Past any raid's boss count: a boss with no place on file (Season 1's), then no boss.
export const UNPLACED_BOSS = 1000;
const NO_BOSS = 1001;

export const offRaid = (item: CatalogItem) => !!item.source && item.source !== 'raid';
export type ZoneRow = { wcl_zone_id: number | null; season: string | null };
export type RankRow = { item_id: number; track: string; rank: number; player_id: number };
export type TierTokenRow = {
  token_item_id: number;
  resolved: { name: string; wow_item_id?: number | null; is_ptr?: boolean | null; icon?: string | null } | null;
};
export type ReceivedLoot = { track: string | null; awarded_at: string; items: { name: string } | null };
export type SelfReceivedRow = {
  track: string | null;
  source: string | null;
  slot: string | null;
  updated_at: string | null;
  items: { name: string } | null;
};

// Latest of a player's approved self-received rows, for the BiS List "updated
// X ago" signal (#1311, current site's mapSupabaseSelfReceivedUpdatedAt()).
export function latestSelfReceivedUpdate(rows: SelfReceivedRow[]): string | null {
  return rows.reduce<string | null>(
    (latest, r) => (!r.updated_at ? latest : !latest || r.updated_at > latest ? r.updated_at : latest),
    null
  );
}

export type Track = 'Heroic' | 'Mythic';
export type Standing = { track: Track; rank: number; of: number };
export type Received = { track: 'Mythic' | 'Heroic' | 'Normal' | null; detail: string };

export type PriorityRow = {
  key: string;
  itemId: number;
  // The slot it is picked for: the catalog's for a raid item, the wishlist
  // row's for a crafted or M+ pick.
  slot: string;
  item: string;
  // The catalog's own name, which a report sends: a tier token's, not the
  // piece it shows as.
  itemName: string;
  // The Wowhead link for what it shows as; none for an M+ or crafted stand-in.
  link: ItemLinkData | null;
  placeholder: boolean;
  // Mark Received offers Mythic 9/6 (#2086).
  mythTop: boolean;
  // BiS or Sidegrade: Sidegrade only on a Wishlist team's card (#1564).
  mark: 'bis' | 'ok';
  // raid, tier (a tier token, #2177), dungeon or crafted; the last two are never
  // ranked (#1166).
  source: string;
  ranks: Standing[];
  received: Received | null;
};

// Gear-panel order of the wishlist's sixteen slots.
export const WISHLIST_SLOTS = [
  'Head',
  'Neck',
  'Shoulder',
  'Back',
  'Chest',
  'Wrist',
  'Hands',
  'Waist',
  'Legs',
  'Feet',
  'Finger 1',
  'Finger 2',
  'Trinket 1',
  'Trinket 2',
  'Weapon',
  'Off Hand'
];

// A catalog slot's place in that order: a ring or trinket sorts as its first
// slot, any weapon type as Weapon.
const CATALOG_TO_WISHLIST_SLOT: Record<string, string> = {
  Finger: 'Finger 1',
  Trinket: 'Trinket 1',
  'One-Hand': 'Weapon',
  'Two-Hand': 'Weapon',
  Ranged: 'Weapon',
  'Held In Off-hand': 'Off Hand'
};

// One ring or trinket picked for both of its slots is one physical item.
// Weapons are not: a dual-wielder can want two copies.
const PAIRED_SLOTS = new Set(['Finger 1', 'Finger 2', 'Trinket 1', 'Trinket 2']);

const TRACK_ORDER: Record<string, number> = { Mythic: 3, Heroic: 2, Normal: 1 };
const trackName = (track: string | null) =>
  track === 'Myth' ? 'Mythic' : track === 'Hero' ? 'Heroic' : track === 'Champion' ? 'Normal' : null;

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

// Whether a pick belongs to the season: a raid item by the raid it drops in
// (raid_zones.season holds the code, #933), a crafted or M+ pick by the season
// code stamped on the wishlist row (#936). With no raids set up yet,
// every raid item counts.
//
// A pick with no season belongs to no tier rather than to whichever one is
// asked about. That is the question the wishlist write gate asks of such a row,
// and picksInSeason() in wishlist.ts asks it too, so the editor and this card
// agree about a row neither can tell apart from a current pick otherwise.
//
// Unless no season is known at all, where neither narrows: the same state the
// editor is read-only in, and a card showing nothing there reads as a profile
// with no picks rather than one that could not be loaded.
function inSeason(pick: WishlistRow, item: CatalogItem, season: SeasonWindow, zones: ZoneRow[]): boolean {
  if (item.is_placeholder) return season.code === null || pick.season === season.code;
  // A dungeon or crafted pick also needs the item offered that season (#1166).
  if (offRaid(item))
    return season.code === null || (pick.season === season.code && !!item.seasons?.includes(season.code));
  // A raid item picked for another season too is that season's pick: one
  // row, not one per season (#2127). A pick with no season saved still shows.
  if (season.code !== null && pick.season && pick.season !== season.code) return false;
  if (item.wcl_zone_id == null) return true;
  const seasonZones = zones.filter((z) => z.season === season.code).map((z) => z.wcl_zone_id);
  return seasonZones.length === 0 || seasonZones.includes(item.wcl_zone_id);
}

export function lootPriority(input: {
  playerId: number;
  wishlist: WishlistRow[];
  catalog: CatalogItem[];
  zones: ZoneRow[];
  season: SeasonWindow;
  ranks: RankRow[];
  tierTokens: TierTokenRow[];
  loot: ReceivedLoot[];
  selfReceived: SelfReceivedRow[];
  // A Wishlist team (#1564) lists Sidegrade marks too, and nobody has a place in line.
  wishlistTeam?: boolean;
}): PriorityRow[] {
  const byId = new Map(input.catalog.map((i) => [i.id, i]));
  const seen = new Set<number>();
  const rows: { row: PriorityRow; order: number; placed: Placed }[] = [];

  const marked = (status: 'bis' | 'ok') =>
    input.wishlist.filter((w) => w.status === status).map((w) => ({ ...w, status }));
  // BiS first, so a ring marked BiS in one slot and Sidegrade in the other shows as BiS.
  for (const pick of [...marked('bis'), ...(input.wishlistTeam ? marked('ok') : [])]) {
    const item = byId.get(pick.item_id);
    if (!item || !inSeason(pick, item, input.season, input.zones)) continue;
    // Already listed: a weapon can be marked in both hands, and one Sidegrade line is enough.
    if (pick.status === 'ok' && !item.is_placeholder && rows.some((r) => r.row.itemId === item.id)) continue;
    if (!item.is_placeholder && pick.slot && PAIRED_SLOTS.has(pick.slot)) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
    }
    const slot = item.is_placeholder ? (pick.slot ?? '') : item.slot;
    const orderSlot = item.is_placeholder ? slot : (CATALOG_TO_WISHLIST_SLOT[item.slot] ?? item.slot);
    const order = WISHLIST_SLOTS.indexOf(orderSlot);
    const piece = input.tierTokens.find((t) => t.token_item_id === item.id)?.resolved ?? null;
    const source = piece ? 'tier' : (item.source ?? 'raid');
    rows.push({
      order: order === -1 ? WISHLIST_SLOTS.length : order,
      placed: { source, name: piece?.name ?? item.name, catalog: item },
      row: {
        key: `${item.id}-${item.is_placeholder ? slot : ''}${pick.status === 'ok' ? '-ok' : ''}`,
        itemId: item.id,
        slot,
        item: piece?.name ?? item.name,
        itemName: item.name,
        // A tier token links to the piece it becomes for the raider's class.
        link: item.is_placeholder ? null : (itemLinkData(piece) ?? itemLinkData(item)),
        placeholder: item.is_placeholder,
        mythTop: !!item.drops_myth_top,
        mark: pick.status,
        source,
        // Crafted and M+ picks are not council loot and are never ranked.
        ranks: item.is_placeholder || offRaid(item) ? [] : standings(item.id, input.playerId, input.ranks),
        received: received(item, slot, input.loot, input.selfReceived)
      }
    });
  }
  // By slot, BiS before Sidegrade, then the wishlist's own order (#2222).
  const sidegrade = (r: (typeof rows)[number]) => Number(r.row.mark === 'ok');
  return rows
    .sort((a, b) => a.order - b.order || sidegrade(a) - sidegrade(b) || bySource(a.placed, b.placed))
    .map((r) => r.row);
}

function standings(itemId: number, playerId: number, ranks: RankRow[]): Standing[] {
  const out: Standing[] = [];
  for (const [code, track] of [
    ['Hero', 'Heroic'],
    ['Myth', 'Mythic']
  ] as const) {
    const list = ranks.filter((r) => r.item_id === itemId && r.track === code).sort((a, b) => a.rank - b.rank);
    const at = list.findIndex((r) => r.player_id === playerId);
    if (at !== -1) out.push({ track, rank: at + 1, of: list.length });
  }
  return out;
}

// The best copy the raider has: from the loot import (any season) or a
// receipt they reported themselves, whichever is the higher track.
function received(item: CatalogItem, slot: string, loot: ReceivedLoot[], self: SelfReceivedRow[]): Received | null {
  const name = norm(item.name);
  const awards = loot
    .filter((l) => l.items && norm(l.items.name) === name)
    .map((l) => ({ track: trackName(l.track), at: l.awarded_at }));
  const bestAward = awards.reduce<(typeof awards)[number] | null>(
    (best, a) => (best === null || (TRACK_ORDER[a.track ?? ''] ?? 0) > (TRACK_ORDER[best.track ?? ''] ?? 0) ? a : best),
    null
  );

  // A receipt is for the row's slot: the catalog's for a raid item, the picked
  // slot for a crafted or M+ pick. One saved without a slot still counts when
  // it is the only receipt for the item, as on the current site
  // (selfReceivedEntryForRow()).
  // Several can share a row (a Heroic copy, then a Mythic one): the best track
  // wins, not the first, or the Mythic never shows.
  const matches = self
    .filter((s) => s.items && norm(s.items.name) === name)
    .sort((a, b) => (TRACK_ORDER[trackName(b.track) ?? ''] ?? 0) - (TRACK_ORDER[trackName(a.track) ?? ''] ?? 0));
  const receipt =
    matches.find((m) => m.slot && m.slot === slot) ??
    (!slot ? matches.find((m) => !m.slot) : matches.length === 1 && !matches[0]!.slot ? matches[0] : undefined);

  const awardRank = bestAward ? (TRACK_ORDER[bestAward.track ?? ''] ?? 0) : -1;
  const receiptTrack = receipt ? trackName(receipt.track) : null;
  const receiptRank = receipt ? (TRACK_ORDER[receiptTrack ?? ''] ?? 0) : -1;

  if (bestAward && awardRank >= receiptRank) {
    return { track: bestAward.track as Received['track'], detail: awardDate(bestAward.at) };
  }
  if (receipt) {
    // The gear sync's own receipts (#1934) say where they came from.
    const detail = receipt.source === 'Gear sync' ? 'Equipped, marked by the gear sync' : receipt.source;
    return { track: receiptTrack as Received['track'], detail: detail ?? 'Self-reported' };
  }
  return null;
}
