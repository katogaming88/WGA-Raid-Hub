import { useSupabaseMutation, useSupabaseQuery } from '../data/query';

// A raider's leave (#1860): Extended Leave from starts_on to ends_on (null:
// until it is ended), with the reason they gave. No approval; the database
// lets the raider and the team's attendance officers change it, and tells the
// officer channel.
export type Leave = { team_member_id: number; starts_on: string; ends_on: string | null; reason: string };

const COLUMNS = 'team_member_id, starts_on, ends_on, reason';

// Leave still running or still to come, by the Eastern day: ended leave
// stays in the table until it is set again, and reads as none.
export const current = (leave: Leave | null | undefined, today: string): Leave | null =>
  leave && (leave.ends_on === null || leave.ends_on >= today) ? leave : null;

export function useMemberLeave(teamMemberId: number | null) {
  return useSupabaseQuery<Leave | null>(
    ['leave', 'member', teamMemberId],
    async (client) => {
      const { data, error } = await client
        .from('team_leave')
        .select(COLUMNS)
        .eq('team_member_id', teamMemberId!)
        .maybeSingle();
      return { data: (data as Leave | null) ?? null, error };
    },
    { enabled: teamMemberId !== null }
  );
}

// Every raider's leave on the team, for the roster. Officers only: the rule
// shows anyone else their own row at most.
export function useTeamLeave(teamId: number, enabled: boolean) {
  return useSupabaseQuery<Leave[]>(
    ['leave', 'team', teamId],
    async (client) => {
      // team-read-guard: one row per raider on the team at most, far under 1000
      const { data, error } = await client.from('team_leave').select(COLUMNS).eq('team_id', teamId).order('id');
      return { data: (data ?? []) as Leave[], error };
    },
    { enabled }
  );
}

// Saving or ending leave fills or puts back attendance nights, so every
// attendance read reads again.
const AFTER = [['leave'], ['attendance'], ['attendance-rows'], ['attendance-waiting']];

export type SetLeave = { teamMemberId: number; startsOn: string; endsOn: string | null; reason: string };

export function useSetLeave() {
  return useSupabaseMutation<null, SetLeave>(
    (client, v) =>
      client
        .rpc('set_team_leave', {
          p_team_member_id: v.teamMemberId,
          p_starts_on: v.startsOn,
          // The generated types call it a string; a null clears the end.
          p_ends_on: v.endsOn as string,
          p_reason: v.reason
        })
        .then(({ error }) => ({ data: null, error })),
    { key: ['set-leave'], refreshes: AFTER }
  );
}

export function useEndLeave() {
  return useSupabaseMutation<null, number>(
    (client, teamMemberId) =>
      client.rpc('end_team_leave', { p_team_member_id: teamMemberId }).then(({ error }) => ({ data: null, error })),
    { key: ['end-leave'], refreshes: AFTER }
  );
}
