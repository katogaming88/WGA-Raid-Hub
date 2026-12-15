import { readAll, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import { fetchSeasonRaids } from '../home/useHome';
import { isoDate } from '../calendar/nights';
import type { AttentionCounts, OfficerBio, TeamData, TeamSeasonRow, TeamSettingsRow } from './guild';

// Guild home's reads (#1102). Each covers every team in one request rather
// than one request per team card.

// Settings, progression, schedule and roster size for every team's card. The
// schedule changes run two weeks ahead, for "next raid".
export function useTeamCardData(teamIds: number[], today: Date) {
  const from = isoDate(today);
  const until = new Date(today);
  until.setDate(until.getDate() + 14);
  const to = isoDate(until);
  return useSupabaseQuery<TeamData>(
    ['guild-team-cards', teamIds, from],
    async (client) => {
      const [settings, seasons, progress, schedule, changes, seasonRaids] = await Promise.all([
        // team-read-guard: one row per team
        client
          .from('team_settings')
          .select('team_id, logs:config->externalLinks->>warcraftLogsUrl, viserio:config->>viserioUrl')
          .in('team_id', teamIds),
        // team-read-guard: one row per team and tier an officer has touched (#939)
        client.from('team_seasons').select('team_id, season_code, signups_open').in('team_id', teamIds),
        // team-read-guard: one row per team
        client
          .from('team_raid_progress')
          .select(
            'team_id, mythic_date, mythic_pulls, mythic_best_pct, mythic_report_code, mythic_fight_id, heroic_date, heroic_pulls, heroic_best_pct, heroic_report_code, heroic_fight_id, raid_encounters(name, wcl_encounter_id, raid_zones(wcl_zone_id))'
          )
          .in('team_id', teamIds),
        // team-read-guard: a handful of weekly slots per team
        client
          .from('raid_schedule')
          .select('team_id, weekday, start_time, duration_minutes, is_optional')
          .in('team_id', teamIds)
          .eq('active', true),
        // team-read-guard: a two-week window per team
        client
          .from('raid_schedule_exceptions')
          .select('team_id, raid_date, exception_type, start_time, duration_minutes, is_optional, note')
          .in('team_id', teamIds)
          .gte('raid_date', from)
          .lte('raid_date', to)
          .order('raid_date'),
        // The season's raids, the same on every card (#1531).
        fetchSeasonRaids(client)
      ]);
      const error =
        settings.error ?? seasons.error ?? progress.error ?? schedule.error ?? changes.error ?? seasonRaids.error;
      if (error) return { data: null, error };
      // A few hundred rows across the guild, paged anyway.
      const roles = await readAll<TeamData['roles'][number]>((start, end) =>
        client
          .from('players')
          .select('team_id, classes_specs(role)')
          .in('team_id', teamIds)
          .is('archived_at', null)
          .order('id')
          .range(start, end)
      );
      if (roles.error) return { data: null, error: roles.error };
      return {
        data: {
          settings: (settings.data ?? []).map((row) => ({ ...row, raids: seasonRaids.data })) as TeamSettingsRow[],
          seasons: (seasons.data ?? []) as TeamSeasonRow[],
          progress: (progress.data ?? []) as unknown as TeamData['progress'],
          schedule: schedule.data ?? [],
          changes: changes.data ?? [],
          roles: roles.data
        },
        error: null
      };
    },
    { enabled: teamIds.length > 0 }
  );
}

// The guild's officer bio cards, on its own row (#1647).
export function useGuildOfficers(guildId: number) {
  return useSupabaseQuery<OfficerBio[]>(['guild-officers', guildId], async (client) => {
    const result = await client.from('guilds').select('officer_bios').eq('id', guildId).maybeSingle();
    if (result.error) return { data: null, error: result.error };
    const bios = result.data?.officer_bios;
    return { data: Array.isArray(bios) ? (bios as OfficerBio[]) : [], error: null };
  });
}

async function waiting(client: Client, teamId: number) {
  const count = { count: 'exact', head: true } as const;
  const [reviews, signups, boe, invite] = await Promise.all([
    // team-read-guard: three count-only reads (head: true through the shared count const)
    client.from('self_received_requests').select('id', count).eq('team_id', teamId).eq('status', 'pending'),
    client.from('season_signups').select('id', count).eq('team_id', teamId).eq('status', 'pending'),
    client.from('boe_items').select('id', count).eq('team_id', teamId).eq('status', 'found'),
    // #2050: an expired invite link, for whoever may edit the roster.
    // team-read-guard: count-only (head: true), and one row per team at most
    client
      .from('team_invite_links')
      .select('team_id', count)
      .eq('team_id', teamId)
      .lt('expires_at', new Date().toISOString())
  ]);
  const error = reviews.error ?? signups.error ?? boe.error ?? invite.error;
  if (error) throw error;
  return {
    team_id: teamId,
    reviews: reviews.count ?? 0,
    signups: signups.count ?? 0,
    boe: boe.count ?? 0,
    invite: invite.count ?? 0
  };
}

// What is waiting on the reader's officer teams: received-item reviews,
// season signups, BoE finds with no price yet and an expired invite link. Officers can read these for
// their own teams only (docs/RLS.md), so the caller passes those teams.
export function useAttention(teamIds: number[]) {
  return useSupabaseQuery<AttentionCounts>(
    ['guild-attention', teamIds],
    async (client) => {
      try {
        return { data: await Promise.all(teamIds.map((id) => waiting(client, id))), error: null };
      } catch (error) {
        return { data: null, error: error as { message: string } };
      }
    },
    { enabled: teamIds.length > 0 }
  );
}
