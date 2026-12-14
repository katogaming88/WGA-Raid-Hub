import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import { refusalOf } from '../characters/useCharacters';

// Settings › Viserio (#1514): the team's Viserio key and who each Member is in
// Viserio. The key is read and used only by the viserio Edge Function.

export type ViserioMember = {
  team_member_id: number;
  name: string;
  viserio_member_id: string | null;
  viserio_name: string | null;
  matched_by: 'character' | 'officer' | 'added' | null;
};

export type ViserioSettings =
  | { connected: false }
  | {
      connected: true;
      key_hint: string;
      group_name: string;
      added_at: string;
      last_sent_at: string | null;
      last_error: string | null;
      last_error_at: string | null;
      lineup_setups: LineupSetups;
      waiting: number;
      members: ViserioMember[];
    };

// Where Send to Viserio puts a raid night's lineup (#1514 part 3): one
// setup per raid night, or one per difficulty.
export type LineupSetups = 'night' | 'difficulty';

// One of Viserio's roster members, read live for a pick. Not kept.
export type ViserioRosterMember = { memberId: string; displayName: string; characters: string[] };

const settingsKey = (teamId: number) => ['viserio-settings', teamId] as const;

export function useViserioSettings(teamId: number) {
  return useSupabaseQuery<ViserioSettings>(settingsKey(teamId), async (client) => {
    const result = await client.rpc('team_viserio_settings', { p_team_id: teamId });
    return { data: (result.data as ViserioSettings | null) ?? null, error: result.error };
  });
}

// A send's own problem (Viserio busy, a refused change) comes back as `error`
// on a call that otherwise worked.
type Answer = {
  success: true;
  error?: string | null;
  groupName?: string;
  members?: ViserioRosterMember[];
  // A lineup send: the setup it went to, and what Viserio refused.
  setup?: string;
  problems?: string[];
};

async function invoke(client: Client, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke('viserio', { body });
  if (error) return { data: null, error: await refusalOf(error as { message: string; context?: unknown }) };
  return { data: data as Answer, error: null };
}

export function useViserioRoster(teamId: number, enabled: boolean) {
  return useSupabaseQuery<ViserioRosterMember[]>(
    ['viserio-roster', teamId],
    async (client) => {
      const result = await invoke(client, { teamId, action: 'roster' });
      return { data: result.data?.members ?? null, error: result.error };
    },
    { enabled }
  );
}

const useViserioCall = <V>(teamId: number, name: string, body: (v: V) => Record<string, unknown>) =>
  useSupabaseMutation<Answer, V>((client, v) => invoke(client, { teamId, ...body(v) }), {
    key: [name, teamId],
    refreshes: [settingsKey(teamId)]
  });

export const useConnectViserio = (teamId: number) =>
  useViserioCall<string>(teamId, 'viserio-connect', (apiKey) => ({ action: 'connect', apiKey }));

export const useDisconnectViserio = (teamId: number) =>
  useViserioCall<void>(teamId, 'viserio-disconnect', () => ({ action: 'disconnect' }));

export const useMatchViserio = (teamId: number) =>
  useViserioCall<{ teamMemberId: number; viserioMemberId: string }>(teamId, 'viserio-match', (m) => ({
    action: 'match',
    ...m
  }));

export const useSetLineupSetups = (teamId: number) =>
  useSupabaseMutation<undefined, LineupSetups>(
    (client, setups) => client.rpc('set_viserio_lineup_setups', { p_team_id: teamId, p_setups: setups }),
    { key: ['viserio-lineup-setups', teamId], refreshes: [settingsKey(teamId)] }
  );

// Boss Lineup shows Send to Viserio only to whoever may save the lineup, on a
// team with a key.
export function useSendsLineupsToViserio(teamId: number, enabled: boolean) {
  return useSupabaseQuery<boolean>(
    ['viserio-sends-lineups', teamId],
    async (client) => {
      const result = await client.rpc('team_sends_lineups_to_viserio', { p_team_id: teamId });
      return { data: result.data === true, error: result.error };
    },
    { enabled }
  );
}

export const useSendLineup = (teamId: number) =>
  useSupabaseMutation<Answer, { date: string; plan: 'heroic' | 'mythic' }>(
    (client, v) => invoke(client, { teamId, action: 'lineup', ...v }),
    { key: ['viserio-lineup', teamId], refreshes: [] }
  );
