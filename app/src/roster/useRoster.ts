import { readAll, useSupabaseMutation, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import type { AttendanceRow, LootRow, SeasonWindow } from '../profile/profile';
import { countedLoot } from '../settings/useSettings';
import { newestSignupSeasons, type GearRow, type IncomingRow, type PlayerRow, type SignupSeasonRow } from './roster';

// The active roster, one row per character (80 on the largest team).
export function useRosterPlayers(teamId: number) {
  return useSupabaseQuery<PlayerRow[]>(['roster', teamId], (client) =>
    // team-read-guard: one row per active character (80 on the largest team)
    client
      .from('players')
      .select(
        'id, name_realm, url_code, nickname, is_trial, is_bench, tier_pieces_equipped, tier_pieces_synced_at, join_date, team_member_id, name_id, classes_specs(class, spec, role)'
      )
      .eq('team_id', teamId)
      .is('archived_at', null)
      .order('name_realm')
  );
}

// Equipped gear synced from Blizzard (#845), read on its own team column
// (#944). Sixteen slots per raider outgrow one page at 63 raiders.
export function useRosterGear(teamId: number) {
  return useSupabaseQuery<GearRow[]>(['roster-gear', teamId], (client) =>
    readAll<GearRow>((from, to) =>
      client
        .from('player_equipped_gear')
        .select('player_id, equipment_slot, item_level')
        .eq('team_id', teamId)
        .order('id')
        .range(from, to)
    )
  );
}

// Next season's projected roster: signups for the team's signup season,
// waiting or approved, that are not on the roster yet (#1342).
export function useIncomingRoster(teamId: number) {
  return useSupabaseQuery<IncomingRow[]>(['incoming-roster', teamId], (client) =>
    // team-read-guard: signups not on the roster yet, dozens at most
    client
      .from('incoming_roster')
      .select('signup_id, signup_name_realm, class, spec, role, swap_from_name_realm')
      .eq('team_id', teamId)
  );
}

export type SignupFlags = { id: number; is_trial: boolean | null; is_backup_tank: boolean; is_backup_healer: boolean };
export type SignupFlag = 'is_trial' | 'is_backup_tank' | 'is_backup_healer';

// Officers: the Trial and backup flags on each signup (#1465), applied when
// signups close (#1467). season_signups is officers' only, so nobody else
// reads it.
export function useSignupFlags(teamId: number, signupIds: number[], enabled: boolean) {
  return useSupabaseQuery<Map<number, SignupFlags>>(
    ['signup-flags', teamId, signupIds],
    async (client) => {
      const { data, error } = await client
        .from('season_signups')
        .select('id, is_trial, is_backup_tank, is_backup_healer')
        .in('id', signupIds);
      if (error) return { data: null, error };
      return { data: new Map((data ?? []).map((r) => [r.id, r])), error: null };
    },
    { enabled: enabled && signupIds.length > 0 }
  );
}

const GONE = { message: 'That signup is no longer waiting. Reload the page to see it as it is now.' };

// Officers: flip one flag on a signup still waiting to go on the roster.
export function useSetSignupFlag(teamId: number) {
  return useSupabaseMutation<null, { signupId: number; flag: SignupFlag; value: boolean }>(
    async (client, { signupId, flag, value }) => {
      const result = await client
        .from('season_signups')
        .update({ [flag]: value } as Record<SignupFlag, boolean>)
        .eq('id', signupId)
        .in('status', ['pending', 'approved'])
        .select('id');
      if (result.error) return result;
      if (result.data?.length === 0) return { data: null, error: GONE };
      return { data: null, error: null };
    },
    { key: ['set-signup-flag', teamId], refreshes: [['signup-flags', teamId]] }
  );
}

// Officers: a signup that should not count comes off the Projected Roster.
// It is turned down rather than deleted, so the signer can sign up again.
export function useRemoveSignup(teamId: number) {
  return useSupabaseMutation<null, { signupId: number; name: string }>(
    async (client, { signupId, name }) => {
      const result = await client
        .from('season_signups')
        .update({ status: 'rejected' })
        .eq('id', signupId)
        .in('status', ['pending', 'approved'])
        .select('id');
      if (result.error) return result;
      if (result.data?.length === 0) return { data: null, error: GONE };
      // Best-effort, as elsewhere: the removal stands if the log entry fails.
      try {
        await client.rpc('write_audit_log', {
          p_team_id: teamId,
          p_action: 'Signup Removed',
          p_target_type: 'season_signups',
          p_target_id: signupId,
          p_detail: name
        });
      } catch {
        // Recorded either way.
      }
      return { data: null, error: null };
    },
    {
      key: ['remove-signup', teamId],
      refreshes: [
        ['incoming-roster', teamId],
        ['signup-flags', teamId]
      ]
    }
  );
}

export type SignupSeason = { code: string; name: string };

// The tiers the team has signups open for (#934): its team_seasons rows with
// the switch on, newest first, each with the name stored on the season (#1388).
// No row means closed (#939).
export function useSignupSeasons(teamId: number) {
  return useSupabaseQuery<SignupSeason[]>(['signup-seasons', teamId], async (client) => {
    // team-read-guard: one row per season the team has, a handful
    const { data, error } = await client
      .from('team_seasons')
      .select('season_code, seasons(starts_at, display_name)')
      .eq('team_id', teamId)
      .eq('signups_open', true);
    if (error) return { data: null, error };
    return { data: newestSignupSeasons((data ?? []) as SignupSeasonRow[]), error: null };
  });
}

// The team's attendance and loot for the season, for the officer-only roster
// columns (Kat, 2026-09-14). Not read at all for anyone else.
export function useRosterOfficerData(teamId: number, season: SeasonWindow | null, enabled: boolean) {
  return useSupabaseQuery<{
    attendance: (AttendanceRow & { player_id: number | null })[];
    loot: (LootRow & { player_id: number | null })[];
  }>(
    ['roster-officer-data', teamId, season?.name ?? null],
    async (client: Client) => {
      const nights = await readAll<AttendanceRow & { player_id: number | null }>((from, to) => {
        let q = client.from('attendance').select('player_id, raid_date, status, report_excluded').eq('team_id', teamId);
        if (season?.start) q = q.gte('raid_date', season.start);
        return q.order('id').range(from, to);
      });
      if (nights.error) return { data: null, error: nights.error };
      const read = await readAll<
        LootRow & { player_id: number | null; team_id: number | null; response: string | null }
      >((from, to) => {
        let q = client
          .from('rclc_loot')
          .select('id, player_id, team_id, response, track, season, awarded_at, items(name)')
          .eq('team_id', teamId);
        if (season?.code) q = q.eq('season', season.code);
        return q.order('id').range(from, to);
      });
      if (read.error) return { data: null, error: read.error };
      const loot = await countedLoot(client, read.data!);
      if (loot.error) return { data: null, error: loot.error };
      return { data: { attendance: nights.data, loot: loot.data }, error: null };
    },
    { enabled: enabled && season !== null }
  );
}

// Which of these raiders have a wishlist row this season, for the Needs a
// look box (#1360). Asked only for the few who joined in the last 30 days,
// not the whole team.
export function useWishlistsStarted(playerIds: number[], season: string | null) {
  return useSupabaseQuery<Set<number>>(
    ['wishlists-started', season, playerIds],
    async (client) => {
      const { data, error } = await client
        .from('item_preferences')
        .select('player_id')
        .in('player_id', playerIds)
        .eq('season', season!);
      if (error) return { data: null, error };
      return { data: new Set((data ?? []).map((r) => r.player_id as number)), error: null };
    },
    { enabled: playerIds.length > 0 && season !== null }
  );
}

export type ArchivedRow = {
  id: number;
  name_realm: string;
  nickname: string | null;
  team_member_id: number | null;
  archived_at: string;
  classes_specs: { class: string; spec: string } | null;
  player_officer_notes: { archived_reason: string | null; archived_reason_detail: string | null } | null;
};

// Officers: every archived character on the team, newest first, with why it
// left (#1360 part 3). The reason is officer-only, so nobody else reads it.
// A row a loot import made for someone never on the roster is left out (#2196).
export function useArchivedPlayers(teamId: number, enabled: boolean) {
  return useSupabaseQuery<ArchivedRow[]>(
    ['archived', teamId],
    async (client) => {
      const rows = await readAll<ArchivedRow>((from, to) =>
        client
          .from('players')
          .select(
            'id, name_realm, nickname, team_member_id, archived_at, classes_specs(class, spec), player_officer_notes(archived_reason, archived_reason_detail)'
          )
          .eq('team_id', teamId)
          .not('archived_at', 'is', null)
          .eq('loot_only', false)
          .order('id')
          .range(from, to)
      );
      if (rows.error) return rows;
      return { data: rows.data.sort((a, b) => (a.archived_at < b.archived_at ? 1 : -1)), error: null };
    },
    { enabled }
  );
}

// Officers: puts an archived character back on the roster as it was, and
// brings back its membership if that was archived too (restore_player(),
// #1133). Why it left stays on record.
export function useRestorePlayer(teamId: number) {
  return useSupabaseMutation<null, { playerId: number; name: string }>(
    async (client, { playerId }) => {
      const result = await client.rpc('restore_player', { p_player_id: playerId });
      return { data: null, error: result.error };
    },
    {
      key: ['restore-player', teamId],
      refreshes: [
        ['roster', teamId],
        ['archived', teamId],
        ['team-alts', teamId],
        ['unnamed-members', teamId],
        ['names', teamId]
      ]
    }
  );
}

// The raider's own character with no spec yet (#1724): set_own_missing_spec()
// takes it once; after that only an officer changes it.
export function useSetOwnSpec(teamId: number) {
  return useSupabaseMutation<null, { playerId: number; classSpecId: number }>(
    async (client, { playerId, classSpecId }) => {
      const result = await client.rpc('set_own_missing_spec', {
        p_player_id: playerId,
        p_class_spec_id: classSpecId
      });
      return { data: null, error: result.error };
    },
    { key: ['set-own-spec', teamId], refreshes: [['roster', teamId]] }
  );
}

export type AccountLinks = {
  battlenet: boolean;
  battletag: string | null;
  discord: boolean;
  discordName: string | null;
};

// Officers: which Battle.net and Discord account each current member
// connected (#1360 part 4, #1484), so a wrong or stale link shows.
export function useAccountLinks(teamId: number, enabled: boolean) {
  return useSupabaseQuery<Map<number, AccountLinks>>(
    ['account-links', teamId],
    async (client) => {
      // team-read-guard: one row per current member of the team (80 on the largest)
      const result = await client.rpc('team_member_accounts', { p_team_id: teamId });
      if (result.error) return { data: null, error: result.error };
      const rows = (result.data ?? []) as {
        team_member_id: number;
        battlenet: boolean;
        battletag: string | null;
        discord: boolean;
        discord_username: string | null;
      }[];
      return {
        data: new Map(
          rows.map((m) => [
            m.team_member_id,
            { battlenet: m.battlenet, battletag: m.battletag, discord: m.discord, discordName: m.discord_username }
          ])
        ),
        error: null
      };
    },
    { enabled }
  );
}

export type WelcomeBackMark = {
  team_member_id: number;
  welcome_back: boolean;
  why_not: string;
  marked_by: string | null;
  marked_at: string;
  watch_note: string | null;
  officer_record: boolean;
};

const welcomeBackKey = (teamId: number) => ['welcome-back', teamId];

// Officers: who the guild does not want back, by membership on this team
// (#1500). The mark is on the person, so one set on another team shows here
// too. Keyed by team_member_id for the Archived tab, the Roster's watch note
// and the Ranks warning.
export function useWelcomeBack(teamId: number, enabled: boolean) {
  return useSupabaseQuery<Map<number, WelcomeBackMark>>(
    welcomeBackKey(teamId),
    async (client) => {
      // team-read-guard: at most one row per membership on the team, marked people only
      const result = await client.rpc('team_welcome_back', { p_team_id: teamId });
      if (result.error) return { data: null, error: result.error };
      return {
        data: new Map(((result.data ?? []) as WelcomeBackMark[]).map((m) => [m.team_member_id, m])),
        error: null
      };
    },
    { enabled }
  );
}

// Officers: lifts a No, with an optional watch-closely note.
export function useSetWelcomeBack(teamId: number) {
  return useSupabaseMutation<null, { teamMemberId: number; watchNote: string }>(
    async (client, { teamMemberId, watchNote }) => {
      const result = await client.rpc('set_welcome_back', {
        p_team_id: teamId,
        p_team_member_id: teamMemberId,
        p_watch_note: watchNote
      });
      return { data: null, error: result.error };
    },
    { key: ['set-welcome-back', teamId], refreshes: [welcomeBackKey(teamId), ['guild-welcome-back', teamId]] }
  );
}

// Guild officers: clears the record that someone was an officer when marked No.
export function useClearOfficerRecord(teamId: number) {
  return useSupabaseMutation<null, { teamMemberId: number }>(
    async (client, { teamMemberId }) => {
      const result = await client.rpc('clear_officer_record', { p_team_id: teamId, p_team_member_id: teamMemberId });
      return { data: null, error: result.error };
    },
    { key: ['clear-officer-record', teamId], refreshes: [welcomeBackKey(teamId), ['guild-welcome-back', teamId]] }
  );
}

export type GuildWelcomeBackRow = {
  name: string | null;
  teams: string | null;
  welcome_back: boolean;
  why_not: string;
  marked_by: string | null;
  marked_at: string;
  watch_note: string | null;
  officer_record: boolean;
};

// Officers: everyone marked in the guild, whatever team they were on (#1500).
export function useGuildWelcomeBack(teamId: number, enabled: boolean) {
  return useSupabaseQuery<GuildWelcomeBackRow[]>(
    ['guild-welcome-back', teamId],
    async (client) => {
      // team-read-guard: one row per person marked in the guild, a handful
      const result = await client.rpc('guild_welcome_back', { p_team_id: teamId });
      return { data: result.error ? null : ((result.data ?? []) as GuildWelcomeBackRow[]), error: result.error };
    },
    { enabled }
  );
}

// Officers: marks someone not welcome back after they were removed (#1500),
// for anyone archived before the question was asked.
export function useMarkNotWelcomeBack(teamId: number) {
  return useSupabaseMutation<null, { teamMemberId: number; whyNot: string }>(
    async (client, { teamMemberId, whyNot }) => {
      const result = await client.rpc('mark_not_welcome_back', {
        p_team_id: teamId,
        p_team_member_id: teamMemberId,
        p_why_not: whyNot
      });
      return { data: null, error: result.error };
    },
    { key: ['mark-not-welcome-back', teamId], refreshes: [welcomeBackKey(teamId), ['guild-welcome-back', teamId]] }
  );
}
