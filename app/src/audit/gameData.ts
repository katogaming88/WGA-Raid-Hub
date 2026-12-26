// What only the game knows (#1444): crests and sparks on hand, upgrade caps,
// the Great Vault's real items and the season's bonus rolls, as the addon saved
// them and an officer's Sync sent them (#1440). A part can come from a
// guildmate's addon, so every value is checked here: a shape this does not know
// reads as no data, never as an error on the page.

import type { GearItem, Vault, VaultRowId, VaultSlot, WeekRow } from './audit';

export type GamePart<T> = { data: T; seenAt: string; relayed: boolean };
export type OfferedItem = { name: string; ilvl: number | null; row: VaultRowId; slot: number; picked: boolean };
export type BonusRoll = { boss: string; difficulty: string; item: string; at: string };

export type GameData = {
  crests: GamePart<Record<string, number>> | null;
  sparks: GamePart<number> | null;
  caps: GamePart<Record<string, number>> | null;
  // This week's vault only: last week's pick says nothing about this one.
  vault: GamePart<OfferedItem[]> | null;
  rolls: GamePart<BonusRoll[]> | null;
  // The newest part of any kind; null when the addon has sent nothing.
  newest: GamePart<unknown> | null;
};

const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
// An empty Lua table arrives as {}, not [].
const rows = (v: unknown) =>
  Array.isArray(v) ? v.map(obj).filter((r): r is Record<string, unknown> => r !== null) : [];

function part<T>(raw: unknown, read: (data: unknown) => T | null): GamePart<T> | null {
  const p = obj(raw);
  const seenAt = str(p?.['seen_at']);
  if (!p || !seenAt || Number.isNaN(Date.parse(seenAt))) return null;
  const data = read(p['data']);
  return data === null ? null : { data, seenAt, relayed: p['relayed'] === true };
}

// "|cffa335ee|Hitem:123::|h[Hood of the Hollow Choir]|h|r" -> the name in brackets.
const linkName = (link: unknown) =>
  str(link)
    ?.match(/\[([^\]|]+)/)?.[1]
    ?.trim() ?? null;

const readCrests = (data: unknown) => {
  const out: Record<string, number> = {};
  for (const c of rows(data)) {
    const track = str(c['track']);
    const quantity = num(c['quantity']);
    if (track && quantity !== null) out[track] = quantity;
  }
  return Object.keys(out).length ? out : null;
};

const readCaps = (data: unknown) => {
  const out: Record<string, number> = {};
  for (const [slot, v] of Object.entries(obj(data) ?? {})) {
    const level = num(obj(v)?.['character']);
    if (level) out[slot] = level;
  }
  return Object.keys(out).length ? out : null;
};

// The game's vault row types. Others are the tokens taken instead of an item.
const VAULT_TYPE: Record<number, VaultRowId> = { 1: 'dungeon', 3: 'raid', 6: 'world' };

const readVault = (data: unknown): OfferedItem[] | null => {
  const d = obj(data);
  if (!d) return null;
  return rows(d['items']).flatMap((i) => {
    const row = VAULT_TYPE[num(i['type']) ?? 0];
    if (!row || i['currency'] === true) return [];
    return [
      {
        name: linkName(i['link']) ?? 'An item',
        ilvl: num(i['ilvl']),
        row,
        slot: num(i['slot']) ?? 1,
        picked: i['picked'] === true
      }
    ];
  });
};

const DIFFICULTY: Record<number, string> = { 14: 'Normal', 15: 'Heroic', 16: 'Mythic', 17: 'Raid Finder' };

const readRolls = (season: string | null) => (data: unknown) => {
  const d = obj(data);
  if (!d || !season || d['season'] !== season) return null;
  return rows(d['rolls'])
    .map((r) => {
      const time = num(r['time']);
      const at = time === null ? null : new Date(time * 1000);
      return {
        boss: str(r['boss']) ?? str(r['instance']) ?? 'Unknown boss',
        difficulty: DIFFICULTY[num(r['difficultyID']) ?? 0] ?? '',
        item: linkName(r['link']) ?? 'No item',
        at: at && !Number.isNaN(at.getTime()) ? at.toISOString() : ''
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
};

// `weeks` is newest first (this and last week); `rolls` is the season's newest
// bonus roll part, which can be on any earlier week.
export function gameData(weeks: WeekRow[], thisWeek: WeekRow | null, rolls: unknown, season: string | null): GameData {
  const latest = <T>(column: keyof WeekRow, read: (data: unknown) => T | null) => {
    for (const w of weeks) {
      const p = part(w[column], read);
      if (p) return p;
    }
    return null;
  };
  const vault = (w: WeekRow | null) => part(w?.game_vault, readVault);
  const out = {
    crests: latest('game_crests', readCrests),
    sparks: latest('game_sparks', num),
    caps: latest('game_upgrade_caps', readCaps),
    vault: vault(thisWeek),
    rolls: part(rolls, readRolls(season))
  };
  const all = [out.crests, out.sparks, out.caps, out.rolls, ...weeks.map(vault)].filter((p) => p !== null);
  return {
    ...out,
    newest: all.length ? all.reduce((a, b) => (Date.parse(a.seenAt) >= Date.parse(b.seenAt) ? a : b)) : null
  };
}

// The items a vault offers were earned the week before it opened, so they are
// that week's real slots and replace the worked-out ones. When any item's level
// is missing the worked-out slots stay: a gap would read as a slot not filled.
export function exactVault(worked: Vault, offer: OfferedItem[] | undefined): Vault {
  if (!offer?.length || offer.some((i) => i.ilvl === null)) return worked;
  const out: Vault = {};
  for (const row of ['raid', 'dungeon', 'world'] as const) {
    out[row] = [0, 1, 2].map((n): VaultSlot => {
      const base = worked[row]?.[n];
      const levels = offer.filter((i) => i.row === row && i.slot === n + 1).map((i) => i.ilvl!);
      const slot = { needs: base?.needs ?? 0, done: base?.done ?? 0 };
      if (!levels.length) return slot;
      const item_level = Math.max(...levels);
      // The addon does not say the track; the worked-out one holds only at the same level.
      return base?.item_level === item_level ? base : { ...slot, item_level };
    });
  }
  return out;
}

// The game's names for the slots it keeps an upgrade cap for.
const CAP_SLOT: Record<string, string> = {
  HEAD: 'Head',
  NECK: 'Neck',
  SHOULDER: 'Shoulder',
  BACK: 'Cloak',
  CHEST: 'Chest',
  WRIST: 'Wrist',
  HANDS: 'Hand',
  WAIST: 'Waist',
  LEGS: 'Legs',
  FEET: 'Feet',
  FINGER_1: 'Finger',
  FINGER_2: 'Finger',
  TRINKET_1: 'Trinket',
  TRINKET_2: 'Trinket',
  OFF_HAND: 'Offhand'
};

// The item level a slot upgrades to at the cheaper cost. Weapons have one cap
// per kind, so what is worn decides: an empty off hand means a two-hander.
export function upgradeCap(game: GameData, gear: GearItem[], slot: string): number | null {
  const caps = game.caps?.data;
  if (!caps) return null;
  if (slot !== 'MAIN_HAND') return caps[CAP_SLOT[slot] ?? ''] ?? null;
  const offHand = gear.some((g) => g.equipment_slot === 'OFF_HAND' && g.wow_item_id != null);
  if (!offHand) return caps['Twohand'] ?? null;
  return Math.max(caps['MainhandWeapon'] ?? 0, caps['OnehandWeapon'] ?? 0) || null;
}
