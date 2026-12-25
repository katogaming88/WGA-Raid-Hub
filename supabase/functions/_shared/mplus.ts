// M+ groups (#1529, #1889): what the M+ groups page and the bot both work out.
// No I/O; the app imports this file too.

export const ROLES = ['Tank', 'Healer', 'DPS'] as const;
export type MplusRole = (typeof ROLES)[number];
export type Armor = 'Plate' | 'Mail' | 'Leather' | 'Cloth';
export const ARMORS: readonly Armor[] = ['Plate', 'Mail', 'Leather', 'Cloth'];

export const ARMOR_BY_CLASS: Record<string, Armor> = {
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

// A group of five: the leader and four places.
export const GROUP_SIZE = 5;
export const MAX_NEEDED = GROUP_SIZE - 1;

// The role a character's spec plays, as an M+ group counts it: Melee and
// Ranged are both DPS.
export function roleOfSpec(role: string | null | undefined): MplusRole {
  return role === 'Tank' ? 'Tank' : role === 'Heal' ? 'Healer' : 'DPS';
}

// "+10", or "+10 to +12".
export function keyLabel(group: { key_min: number; key_max: number | null }): string {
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
export function placesOpen(
  group: { leader_player_id: number; need_tank: number; need_healer: number; need_dps: number },
  members: { player_id: number; role: MplusRole; status: string }[]
): Places {
  const taken = (role: MplusRole) =>
    members.filter((m) => m.status === 'member' && m.player_id !== group.leader_player_id && m.role === role).length;
  return {
    tank: Math.max(0, group.need_tank - taken('Tank')),
    healer: Math.max(0, group.need_healer - taken('Healer')),
    dps: Math.max(0, group.need_dps - taken('DPS'))
  };
}

// "a healer and 2 DPS", or '' when nothing is wanted.
export function neededLabel(places: Places): string {
  const parts = [
    places.tank ? (places.tank === 1 ? 'a tank' : `${places.tank} tanks`) : '',
    places.healer ? (places.healer === 1 ? 'a healer' : `${places.healer} healers`) : '',
    places.dps ? `${places.dps} DPS` : ''
  ].filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

// How long before the run a reminder can come; the database takes only these.
export const REMIND_MINUTES = [15, 30, 60, 120];
export const REMIND_DEFAULT = 30;
export const remindLabel = (minutes: number): string =>
  minutes < 60 ? `${minutes} minutes` : minutes === 60 ? '1 hour' : `${minutes / 60} hours`;
