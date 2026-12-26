// One M+ group as the bot shows it (#1889, #2304): in /mplus find's list and on
// the group's own card. The reads are the caller's; this is their shape, and
// the wording both share.
import { ARMOR_BY_CLASS, GROUP_SIZE, type MplusRole, keyLabel } from './mplus.ts';

// The button that asks to join; discord-interactions answers it, privately.
export const ASK_PREFIX = 'mplus-ask:';
export const BLUE = 0x5b8cff;

export type GroupMember = {
  player_id: number;
  role: MplusRole;
  status: 'requested' | 'member' | 'declined';
  name: string;
  className: string | null;
};
export type Group = {
  id: number;
  teamId: number;
  // The group's address on the site, without the host.
  path: string;
  leader_player_id: number;
  startsAt: string;
  dungeon: string | null;
  key_min: number;
  key_max: number | null;
  need_tank: number;
  need_healer: number;
  need_dps: number;
  armor: string | null;
  note: string | null;
  members: GroupMember[];
};

export const GROUP_COLUMNS =
  'id, team_id, leader_player_id, starts_at, key_min, key_max, need_tank, need_healer, need_dps, armor_type, note,' +
  ' teams(slug, guilds(url_key)),' +
  ' mplus_dungeons(name), mplus_group_members(player_id, role, status, created_at, players(name_realm, nickname, classes_specs(class)))';

export const groupOf = (r: any): Group => ({
  id: r.id,
  teamId: r.team_id,
  path: `/g/${r.teams.guilds.url_key}/t/${r.teams.slug}/calendar/mplus#group-${r.id}`,
  leader_player_id: r.leader_player_id,
  startsAt: r.starts_at,
  dungeon: r.mplus_dungeons?.name ?? null,
  key_min: r.key_min,
  key_max: r.key_max,
  need_tank: r.need_tank,
  need_healer: r.need_healer,
  need_dps: r.need_dps,
  armor: r.armor_type,
  note: r.note,
  members: ((r.mplus_group_members as any[] | null) ?? [])
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    .map((m) => ({
      player_id: m.player_id,
      role: m.role,
      status: m.status,
      name: m.players?.nickname?.trim() || String(m.players?.name_realm ?? 'Someone').split('-')[0],
      className: m.players?.classes_specs?.class ?? null
    }))
});

// Who is in it, the leader first; never someone waiting or declined.
export const people = (g: Group): GroupMember[] =>
  g.members
    .filter((m) => m.status === 'member')
    .sort((a, b) => Number(b.player_id === g.leader_player_id) - Number(a.player_id === g.leader_player_id));
export const isFull = (g: Group) => people(g).length >= GROUP_SIZE;
export const leaderName = (g: Group) => g.members.find((m) => m.player_id === g.leader_player_id)?.name ?? 'the leader';
export const run = (g: Pick<Group, 'dungeon' | 'key_min' | 'key_max'>) =>
  `${g.dungeon ?? 'Any dungeon'}, ${keyLabel(g)}`;
// "Tank, Plate"
export const brings = (m: GroupMember) =>
  [m.role, m.className && ARMOR_BY_CLASS[m.className]].filter(Boolean).join(', ');
