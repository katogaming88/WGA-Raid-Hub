import { readAll, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import type { SeasonWindow } from '../profile/profile';
import { countedLoot } from '../settings/useSettings';
import type { FeedLootRow } from './home';
import type { ProgressRow, SeasonRaid } from './progression';
import { monthRange, type ExceptionRow, type RsvpRow, type ScheduleRow } from '../calendar/nights';

// The team's awards for the season, for the stats row and the recent loot
// feed. Paged, since a season's loot for a whole team runs past the 1000 rows
// one request returns. The season is filtered here and again in lootFeed(), so
// the page never counts another season's items even if the filter is dropped.
export function useSeasonLoot(teamId: number, season: SeasonWindow | null) {
  return useSupabaseQuery<FeedLootRow[]>(
    ['home-loot', teamId, season?.code ?? null],
    async (client) => {
      const read = await readAll<FeedLootRow>((from, to) => {
        let q = client
          .from('rclc_loot')
          .select(
            'id, team_id, track, season, awarded_at, response, items(name, wow_item_id, is_ptr, icon), players(name_realm, nickname)'
          )
          .eq('team_id', teamId);
        if (season?.code) q = q.eq('season', season.code);
        return q.order('id').range(from, to);
      });
      if (read.error) return { data: null, error: read.error };
      return countedLoot(client, read.data!);
    },
    { enabled: season !== null }
  );
}

// The current season's raids and bosses, the same for every team (#1531):
// raid_zones and raid_encounters, in their order. Only this season's (Kat,
// 2026-11-30); none on a day with no season.
export async function fetchSeasonRaids(client: Client) {
  const season = await client.rpc('current_season');
  if (season.error) return { data: null, error: season.error };
  if (!season.data) return { data: [] as SeasonRaid[], error: null };
  const zones = await client
    .from('raid_zones')
    .select('name, is_mini_raid, wcl_zone_id, sort_index, raid_encounters(name, wcl_encounter_id, sort_index)')
    .eq('season', season.data)
    .order('sort_index');
  if (zones.error) return { data: null, error: zones.error };
  const raids: SeasonRaid[] = zones.data.map((z) => ({
    name: z.name,
    isMiniRaid: z.is_mini_raid,
    wclZoneId: z.wcl_zone_id,
    bosses: [...z.raid_encounters]
      .sort((a, b) => a.sort_index - b.sort_index)
      .map((e) => ({ name: e.name, wclEncounterId: e.wcl_encounter_id }))
  }));
  return { data: raids, error: null };
}

// The season's raids alone, for the bosses' kill order (#1531).
export function useSeasonRaids() {
  return useSupabaseQuery<SeasonRaid[]>(['season-raids'], fetchSeasonRaids);
}

// The season's raids, and what the WCL sync has seen of each boss. One
// progress row per boss the team has pulled.
export function useRaidProgression(teamId: number) {
  return useSupabaseQuery<{ raids: SeasonRaid[]; rows: ProgressRow[] }>(
    ['raid-progression', teamId],
    async (client) => {
      const [raids, progress] = await Promise.all([
        fetchSeasonRaids(client),
        // team-read-guard: one row per raid boss
        client
          .from('team_raid_progress')
          .select(
            'encounter_id, mythic_date, mythic_pulls, mythic_best_pct, mythic_report_code, mythic_fight_id, heroic_date, heroic_pulls, heroic_best_pct, heroic_report_code, heroic_fight_id, raid_encounters(name, wcl_encounter_id, raid_zones(wcl_zone_id))'
          )
          .eq('team_id', teamId)
      ]);
      const error = raids.error ?? progress.error;
      if (error) return { data: null, error };
      return { data: { raids: raids.data!, rows: (progress.data ?? []) as ProgressRow[] }, error: null };
    }
  );
}

// One month of the team's raid schedule, and the reader's own answers for it
// when they have a character on the team. The weekly schedule is a row per
// raid night of the week; the changes and answers are bounded to the month.
export function useCalendarMonth(teamId: number, year: number, month: number, myPlayerIds: number[], enabled = true) {
  const { first, last } = monthRange(year, month);
  return useSupabaseQuery<{ schedule: ScheduleRow[]; exceptions: ExceptionRow[]; mine: RsvpRow[] }>(
    ['calendar-month', teamId, first, myPlayerIds],
    async (client) => {
      const [schedule, exceptions, mine] = await Promise.all([
        // team-read-guard: one row per raid night of the week
        client.from('raid_schedule').select('weekday, is_optional').eq('team_id', teamId).eq('active', true),
        // team-read-guard: one-off changes inside one month
        client
          .from('raid_schedule_exceptions')
          .select('raid_date, exception_type, is_optional')
          .eq('team_id', teamId)
          .gte('raid_date', first)
          .lte('raid_date', last),
        myPlayerIds.length
          ? // team-read-guard: the signed-in user's own characters over one month
            client
              .from('raid_rsvps')
              .select('raid_date, status')
              .eq('team_id', teamId)
              .in('player_id', myPlayerIds)
              .gte('raid_date', first)
              .lte('raid_date', last)
          : Promise.resolve({ data: [], error: null })
      ]);
      const error = schedule.error ?? exceptions.error ?? mine.error;
      if (error) return { data: null, error };
      return {
        data: {
          schedule: (schedule.data ?? []) as ScheduleRow[],
          exceptions: (exceptions.data ?? []) as ExceptionRow[],
          mine: (mine.data ?? []) as RsvpRow[]
        },
        error: null
      };
    },
    { enabled }
  );
}
