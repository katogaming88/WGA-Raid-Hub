import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { useSeasons } from '../calendar/useCalendar';
import { currentSeason } from '../profile/profile';
import type { GearRow } from '../roster/roster';
import type { Armor, DmState, GroupRow, MemberRow, MplusRole } from './mplus';

export const groupsKey = (teamId: number) => ['mplus-groups', teamId] as const;

const GROUP_COLUMNS =
  'id, team_id, leader_player_id, starts_at, dungeon_id, key_min, key_max, need_tank, need_healer, need_dps, armor_type, note';

// The team's groups that have not started, and everyone in them or asking.
// RLS lets a team's raiders and officers read them, nobody else.
export function useMplusGroups(teamId: number) {
  return useSupabaseQuery<{ groups: GroupRow[]; members: MemberRow[] }>(groupsKey(teamId), async (client) => {
    const groups = await client
      .from('mplus_groups')
      .select(GROUP_COLUMNS)
      // team-read-guard: the team's groups that have not started, dozens at most
      .eq('team_id', teamId)
      .gte('starts_at', new Date().toISOString())
      .order('starts_at');
    if (groups.error) return { data: null, error: groups.error };
    const rows = (groups.data ?? []) as GroupRow[];
    if (!rows.length) return { data: { groups: [], members: [] }, error: null };
    const members = await client
      .from('mplus_group_members')
      .select('group_id, player_id, role, status, remind_minutes')
      .in(
        'group_id',
        rows.map((g) => g.id)
      );
    if (members.error) return { data: null, error: members.error };
    return { data: { groups: rows, members: (members.data ?? []) as MemberRow[] }, error: null };
  });
}

export type Dungeon = { dungeon_id: number; name: string };

// The dungeons in the current season's M+ pool, for the form's list.
export function useSeasonDungeons() {
  const seasons = useSeasons();
  const season = seasons.data ? (currentSeason(seasons.data)?.code ?? null) : null;
  return useSupabaseQuery<Dungeon[]>(
    ['mplus-season-dungeons', season],
    async (client) => {
      const result = await client
        .from('season_mplus_dungeons')
        .select('dungeon_id, mplus_dungeons(name)')
        .eq('season', season ?? '');
      if (result.error) return { data: null, error: result.error };
      const rows = (result.data ?? []) as unknown as { dungeon_id: number; mplus_dungeons: { name: string } | null }[];
      return {
        data: rows
          .map((r) => ({ dungeon_id: r.dungeon_id, name: r.mplus_dungeons?.name ?? `Dungeon ${r.dungeon_id}` }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        error: null
      };
    },
    { enabled: seasons.isSuccess }
  );
}

// Names for any dungeon a group can name, including one from an earlier season.
export function useDungeonNames() {
  return useSupabaseQuery<Map<number, string>>(['mplus-dungeon-names'], async (client) => {
    // team-read-guard: not team data, the 87 dungeons of every season
    const result = await client.from('mplus_dungeons').select('dungeon_id, name').limit(500);
    if (result.error) return { data: null, error: result.error };
    return {
      data: new Map(((result.data ?? []) as Dungeon[]).map((d) => [d.dungeon_id, d.name])),
      error: null
    };
  });
}

// The characters in a group, for their item levels (the leader reads a request
// with the character's average). A raider reads their own team's gear.
export function useGroupGear(teamId: number, playerIds: number[]) {
  const key = [...playerIds].sort((a, b) => a - b);
  return useSupabaseQuery<GearRow[]>(
    ['mplus-gear', teamId, key],
    async (client) => {
      const result = await client
        .from('player_equipped_gear')
        .select('player_id, equipment_slot, item_level')
        .in('player_id', key);
      if (result.error) return { data: null, error: result.error };
      return { data: (result.data ?? []) as GearRow[], error: null };
    },
    { enabled: key.length > 0 }
  );
}

export type NewGroup = {
  playerId: number;
  role: MplusRole;
  startsAt: string;
  dungeonId: number | null;
  keyMin: number;
  keyMax: number | null;
  needTank: number;
  needHealer: number;
  needDps: number;
  armor: Armor | null;
  note: string;
  remind: number | null;
};

export function useStartGroup(teamId: number) {
  return useSupabaseMutation<number, NewGroup>(
    async (client, g) => {
      const result = await client.rpc('create_mplus_group', {
        p_player_id: g.playerId,
        p_role: g.role,
        p_starts_at: g.startsAt,
        p_dungeon_id: g.dungeonId as number,
        p_key_min: g.keyMin,
        p_key_max: g.keyMax as number,
        p_need_tank: g.needTank,
        p_need_healer: g.needHealer,
        p_need_dps: g.needDps,
        p_armor_type: g.armor as string,
        p_note: g.note,
        p_remind_minutes: g.remind as number
      });
      return { data: (result.data ?? 0) as number, error: result.error };
    },
    { key: ['mplus-start', teamId], refreshes: [groupsKey(teamId)] }
  );
}

export function useAskToJoin(teamId: number) {
  return useSupabaseMutation<null, { groupId: number; playerId: number; role: MplusRole; remind: number | null }>(
    async (client, v) => {
      const result = await client.rpc('request_mplus_join', {
        p_group_id: v.groupId,
        p_player_id: v.playerId,
        p_role: v.role,
        p_remind_minutes: v.remind as number
      });
      return { data: null, error: result.error };
    },
    { key: ['mplus-ask', teamId], refreshes: [groupsKey(teamId)] }
  );
}

export function useAnswerRequest(teamId: number) {
  return useSupabaseMutation<null, { groupId: number; playerId: number; accept: boolean }>(
    async (client, v) => {
      const result = await client.rpc('answer_mplus_request', {
        p_group_id: v.groupId,
        p_player_id: v.playerId,
        p_accept: v.accept
      });
      return { data: null, error: result.error };
    },
    { key: ['mplus-answer', teamId], refreshes: [groupsKey(teamId)] }
  );
}

export function useAddMember(teamId: number) {
  return useSupabaseMutation<null, { groupId: number; playerId: number; role: MplusRole }>(
    async (client, v) => {
      const result = await client.rpc('add_mplus_member', {
        p_group_id: v.groupId,
        p_player_id: v.playerId,
        p_role: v.role
      });
      return { data: null, error: result.error };
    },
    { key: ['mplus-add', teamId], refreshes: [groupsKey(teamId)] }
  );
}

// The leader removing someone, or a raider withdrawing a request or leaving.
export function useRemoveMember(teamId: number) {
  return useSupabaseMutation<null, { groupId: number; playerId: number }>(
    async (client, v) => {
      const result = await client.rpc('remove_mplus_member', { p_group_id: v.groupId, p_player_id: v.playerId });
      return { data: null, error: result.error };
    },
    { key: ['mplus-remove', teamId], refreshes: [groupsKey(teamId)] }
  );
}

export function useDeleteGroup(teamId: number) {
  return useSupabaseMutation<null, { groupId: number }>(
    async (client, v) => {
      const result = await client.rpc('delete_mplus_group', { p_group_id: v.groupId });
      return { data: null, error: result.error };
    },
    { key: ['mplus-delete', teamId], refreshes: [groupsKey(teamId)] }
  );
}

// The viewer's own reminder for a group (#1889); null turns it off.
export function useSetReminder(teamId: number) {
  return useSupabaseMutation<null, { groupId: number; playerId: number; minutes: number | null }>(
    async (client, v) => {
      const result = await client.rpc('set_mplus_reminder', {
        p_group_id: v.groupId,
        p_player_id: v.playerId,
        p_minutes: v.minutes as number
      });
      return { data: null, error: result.error };
    },
    { key: ['mplus-remind', teamId], refreshes: [groupsKey(teamId)] }
  );
}

const dmKey = ['discord-dm-state'] as const;

// Whether the bot's last message to the viewer got through.
export function useDmState() {
  return useSupabaseQuery<DmState | null>(dmKey, async (client) => {
    const result = await client.rpc('my_discord_dm_state');
    return { data: (result.data as DmState | null) ?? null, error: result.error };
  });
}

// Finds out by messaging them: Discord has no way to ask. Someone it reached
// before is not messaged again.
export function useCheckDm() {
  return useSupabaseMutation<null, void>(
    async (client) => {
      const { error } = await client.functions.invoke('discord-bot-webhook', { body: { action: 'checkDm' } });
      return { data: null, error };
    },
    { key: ['discord-dm-check'], refreshes: [dmKey] }
  );
}
