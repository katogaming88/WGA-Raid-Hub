import { readAll, useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { asResponseList, seenResponses, shownLoot, type ResponseList, type SeenResponse } from './lootResponses';
import { asRsvpOff } from '../calendar/calendar';
import { tellBot } from '../calendar/useCalendar';
import type { Client } from '../lib/supabase';
import { asCalc, type PriorityCalc } from './priorityCalc';
import { fetchAttendanceShares, sharesKey } from '../profile/useProfile';
import type { ShareMode } from '../profile/profile';
import type { Json } from '../../../js/database.types';
import type { FullAttendanceRow } from '../attendance/attendance';
import type { PlayerRow } from '../roster/roster';
import {
  asEnchantCheck,
  asLootSystem,
  asVaultRule,
  LOOT_SYSTEMS,
  rosterSnapshot,
  type EnchantCheck,
  type LootSystem,
  type SettingsHistoryEntry,
  type VaultRule
} from './settings';

// Officer Settings (#1357, #1103 row 1), ported from js/tabs/tab-season.js
// and js/common.js's saveTeamSetting()/writeAuditLog(). Every write goes
// through set_team_setting, which is team-leader/site-admin only by RLS; a
// plain officer's save surfaces that rejection as this mutation's own error,
// same as the current site.

async function writeAuditLog(client: Client, teamId: number, action: string, detail: string | null) {
  // Best-effort like every other page's writeAuditLog(): a failed audit log
  // entry does not undo the write it was describing.
  try {
    await client.rpc('write_audit_log', { p_team_id: teamId, p_action: action, p_detail: detail });
  } catch {
    // The write is already recorded either way.
  }
}

export function setTeamSetting(client: Client, teamId: number, updates: Record<string, unknown>, skipAudit = false) {
  return client.rpc('set_team_setting', {
    p_team_id: teamId,
    p_updates: updates as unknown as Json,
    p_skip_audit: skipAudit
  });
}

// -- General -----------------------------------------------------------

export type GeneralSettings = {
  seasonView: string | null;
  trialWeeks: number;
  trialAttend: number;
  warcraftLogsUrl: string;
  viserioUrl: string;
  enchantCheck: EnchantCheck;
  vaultRule: VaultRule | null;
  // #1846: what a Tentative RSVP becomes when the raider isn't in the log; null: Needs a look.
  attendanceTentative: string | null;
  // #1932: the RSVP answers the team has turned off (Late, Leaving Early, Tentative).
  rsvpOff: string[];
};

const generalKey = (teamId: number) => ['general-settings', teamId] as const;

export function useGeneralSettings(teamId: number) {
  return useSupabaseQuery<GeneralSettings>(generalKey(teamId), async (client) => {
    const result = await client
      .from('team_settings')
      .select(
        'seasonView:config->>seasonView, trialWeeks:config->trialWeeks, trialAttend:config->trialAttend, warcraftLogsUrl:config->externalLinks->>warcraftLogsUrl, viserioUrl:config->>viserioUrl, enchantCheck:config->>enchantCheck, vaultRule:config->vaultRule, attendanceTentative:config->>attendanceTentative, rsvpOff:config->rsvpOff'
      )
      .eq('team_id', teamId)
      .maybeSingle();
    if (result.error) return { data: null, error: result.error };
    const row = (result.data ?? {}) as Partial<Omit<GeneralSettings, 'enchantCheck' | 'vaultRule' | 'rsvpOff'>> & {
      enchantCheck?: unknown;
      vaultRule?: unknown;
      rsvpOff?: unknown;
    };
    return {
      data: {
        seasonView: row.seasonView ?? null,
        trialWeeks: row.trialWeeks ?? 4,
        trialAttend: row.trialAttend ?? 75,
        warcraftLogsUrl: row.warcraftLogsUrl ?? '',
        viserioUrl: row.viserioUrl ?? '',
        enchantCheck: asEnchantCheck(row.enchantCheck),
        vaultRule: asVaultRule(row.vaultRule),
        attendanceTentative: row.attendanceTentative ?? null,
        rsvpOff: asRsvpOff(row.rsvpOff)
      },
      error: null
    };
  });
}

// populateSeasonViewOptions(): the seasons selectable as a Season View, from
// raid_zones.season -- a season becomes pickable once its raid has been added
// there, not a free-typed value.
export function useSeasonViewOptions() {
  return useSupabaseQuery<string[]>(['season-view-options'], async (client) => {
    const result = await client.from('raid_zones').select('season');
    if (result.error) return { data: null, error: result.error };
    const rows = (result.data ?? []) as { season: string | null }[];
    const seasons = [...new Set(rows.map((r) => r.season).filter((s): s is string => !!s))];
    seasons.sort();
    return { data: seasons, error: null };
  });
}

// saveSeasonView(): audited generically (no friendly entry of its own), since
// it also has to invalidate the wishlist editor's own cached read of the same
// config key.
export function useSaveSeasonView(teamId: number) {
  return useSupabaseMutation<null, string | null>(
    async (client, seasonView) => {
      const result = await setTeamSetting(client, teamId, { seasonView });
      if (result.error) return { data: null, error: result.error };
      return { data: null, error: null };
    },
    { key: ['save-season-view', teamId], refreshes: [generalKey(teamId), ['wishlist-settings', teamId]] }
  );
}

export function useSaveTrialThresholds(teamId: number) {
  return useSupabaseMutation<null, { weeks: number; attend: number }>(
    async (client, { weeks, attend }) => {
      const result = await setTeamSetting(client, teamId, { trialWeeks: weeks, trialAttend: attend }, true);
      if (result.error) return { data: null, error: result.error };
      await writeAuditLog(client, teamId, 'Trial Thresholds Set', `${weeks} wk / ${attend}%`);
      return { data: null, error: null };
    },
    { key: ['save-trial-thresholds', teamId], refreshes: [generalKey(teamId)] }
  );
}

export function useSaveWclUrl(teamId: number) {
  return useSupabaseMutation<null, string>(
    async (client, url) => {
      const result = await setTeamSetting(client, teamId, { externalLinks: { warcraftLogsUrl: url } }, true);
      if (result.error) return { data: null, error: result.error };
      await writeAuditLog(client, teamId, 'WarcraftLogs Guild URL Set', url);
      return { data: null, error: null };
    },
    { key: ['save-wcl-url', teamId], refreshes: [generalKey(teamId), ['guild-team-cards']] }
  );
}

// Its own setting, not beside warcraftLogsUrl in externalLinks: saving one
// there replaces the whole of externalLinks, which would erase the other.
export function useSaveViserioUrl(teamId: number) {
  return useSupabaseMutation<null, string>(
    async (client, url) => {
      const result = await setTeamSetting(client, teamId, { viserioUrl: url }, true);
      if (result.error) return { data: null, error: result.error };
      await writeAuditLog(client, teamId, 'Viserio Link Set', url);
      return { data: null, error: null };
    },
    { key: ['save-viserio-url', teamId], refreshes: [generalKey(teamId), ['guild-team-cards']] }
  );
}

// Roster audit rules (#1638): set_team_audit_rules() admits the team's
// officers, not only its leader as set_team_setting does, and writes its own
// audit entry. A rule of all zeros is saved as no rule.
export function useSaveAuditRules(teamId: number) {
  return useSupabaseMutation<null, { enchantCheck: EnchantCheck; vaultRule: VaultRule | null }>(
    async (client, { enchantCheck, vaultRule }) => {
      const result = await client.rpc('set_team_audit_rules', {
        p_team_id: teamId,
        p_enchant_check: enchantCheck,
        p_vault_rule: vaultRule as unknown as Json
      });
      return { data: null, error: result.error };
    },
    { key: ['save-audit-rules', teamId], refreshes: [generalKey(teamId)] }
  );
}

// #1932: save which RSVP answers the team has turned off, then have the bot
// bring the team's posted signup sheets up to date, so the dropdown on each
// loses the answer now rather than at the next 15-minute run. A failed call
// does not undo the save.
export function useSaveRsvpOff(teamId: number) {
  return useSupabaseMutation<null, { off: string[]; teamKey: string }>(
    async (client, { off, teamKey }) => {
      const result = await client.rpc('set_team_rsvp_off', { p_team_id: teamId, p_off: off });
      if (result.error) return { data: null, error: result.error };
      await tellBot(client, { action: 'signupSheetsRefresh', team: teamKey, teamId, payload: {} });
      return { data: null, error: null };
    },
    { key: ['save-rsvp-off', teamId], refreshes: [generalKey(teamId), ['rsvp-off', teamId]] }
  );
}

// #1846: the team's choice for a Tentative no-show, null for Needs a look.
export function useSaveAttendanceTentative(teamId: number) {
  return useSupabaseMutation<null, string | null>(
    async (client, status) => {
      const result = await client.rpc('set_team_attendance_tentative', {
        p_team_id: teamId,
        p_status: status as string
      });
      return { data: null, error: result.error };
    },
    { key: ['save-attendance-tentative', teamId], refreshes: [generalKey(teamId)] }
  );
}

// -- Loot (#1560) --------------------------------------------------------

const lootKey = (teamId: number) => ['loot-settings', teamId] as const;

// Loot council (#1563): the team doesn't use wishlists; officers decide in
// game from the rolls. The wishlist and priority pages step aside for it.
export function useLootCouncil(teamId: number): boolean {
  const system = useLootSettings(teamId);
  return system.isSuccess && (system.data === 'council' || system.data === 'sims');
}

export function useLootSettings(teamId: number) {
  return useSupabaseQuery<LootSystem>(
    lootKey(teamId),
    async (client) => {
      const result = await client
        .from('team_settings')
        .select('lootSystem:config->>lootSystem')
        .eq('team_id', teamId)
        .maybeSingle();
      if (result.error) return { data: null, error: result.error };
      return { data: asLootSystem((result.data as { lootSystem?: unknown } | null)?.lootSystem), error: null };
    },
    // The frame asks with 0 while it has no team.
    { enabled: teamId > 0 }
  );
}

// Only the loot system changes: saved priority orders are left in place, so
// switching back to the Priority system shows them again unchanged.
export function useSaveLootSystem(teamId: number) {
  return useSupabaseMutation<null, LootSystem>(
    async (client, lootSystem) => {
      const result = await setTeamSetting(client, teamId, { lootSystem }, true);
      if (result.error) return { data: null, error: result.error };
      await writeAuditLog(client, teamId, 'Loot System Set', LOOT_SYSTEMS.find((s) => s.id === lootSystem)!.name);
      return { data: null, error: null };
    },
    { key: ['save-loot-system', teamId], refreshes: [lootKey(teamId)] }
  );
}

// The team's priority numbers (#1566) and whether the team plan lets them
// change. The numbers stay saved while the plan is off.
export type PriorityNumbers = { plan: boolean; calc: PriorityCalc };

const calcKey = (teamId: number) => ['priority-calc', teamId] as const;

export function usePriorityCalc(teamId: number) {
  return useSupabaseQuery<PriorityNumbers>(calcKey(teamId), async (client) => {
    const [settings, team] = await Promise.all([
      client.from('team_settings').select('calc:config->priorityCalc').eq('team_id', teamId).maybeSingle(),
      client.from('teams').select('team_plan').eq('id', teamId).maybeSingle()
    ]);
    const error = settings.error ?? team.error;
    if (error) return { data: null, error };
    return {
      data: {
        plan: (team.data as { team_plan?: boolean } | null)?.team_plan === true,
        calc: asCalc((settings.data as { calc?: unknown } | null)?.calc)
      },
      error: null
    };
  });
}

// set_team_setting logs who changed what and when.
export function useSavePriorityCalc(teamId: number) {
  return useSupabaseMutation<null, PriorityCalc>(
    async (client, calc) => {
      const result = await setTeamSetting(client, teamId, { priorityCalc: calc });
      return result.error ? { data: null, error: result.error } : { data: null, error: null };
    },
    { key: ['save-priority-calc', teamId], refreshes: [calcKey(teamId)] }
  );
}

// Settings > Loot's access card (#1560). Anything but the restrictive value
// reads as the default, as loot_history_open() and my_loot_import_team_ids() do.
export type LootAccess = { history: 'team' | 'officers'; import: 'officers' | 'leader' };

const lootAccessKey = (teamId: number) => ['loot-access', teamId] as const;

export function useLootAccess(teamId: number) {
  return useSupabaseQuery<LootAccess>(lootAccessKey(teamId), async (client) => {
    const result = await client
      .from('team_settings')
      .select('history:config->>lootHistoryAccess, import:config->>lootImportAccess')
      .eq('team_id', teamId)
      .maybeSingle();
    if (result.error) return { data: null, error: result.error };
    const row = result.data as { history?: unknown; import?: unknown } | null;
    return {
      data: {
        history: row?.history === 'officers' ? 'officers' : 'team',
        import: row?.import === 'leader' ? 'leader' : 'officers'
      },
      error: null
    };
  });
}

// Team leader only, by set_team_setting(); its audit entry names what changed.
export function useSaveLootAccess(teamId: number) {
  return useSupabaseMutation<null, LootAccess>(
    async (client, access) => {
      const result = await setTeamSetting(client, teamId, {
        lootHistoryAccess: access.history,
        lootImportAccess: access.import
      });
      if (result.error) return { data: null, error: result.error };
      return { data: null, error: null };
    },
    { key: ['save-loot-access', teamId], refreshes: [lootAccessKey(teamId), ['loot']] }
  );
}

// What gets counted as loot received (#1561): the saved button list (null
// until an officer saves one) and every response the team's imports used.
// rclc_loot passes 1000 rows per team, so the read is paged.
export type LootResponses = { list: ResponseList | null; seen: SeenResponse[] };

const lootResponsesKey = (teamId: number) => ['loot-responses', teamId] as const;

export function useLootResponses(teamId: number) {
  return useSupabaseQuery<LootResponses>(lootResponsesKey(teamId), async (client) => {
    const [settings, loot] = await Promise.all([
      client.from('team_settings').select('lootResponses:config->lootResponses').eq('team_id', teamId).maybeSingle(),
      readAll<{ response: string | null }>((from, to) =>
        client.from('rclc_loot').select('response').eq('team_id', teamId).order('id').range(from, to)
      )
    ]);
    if (settings.error) return { data: null, error: settings.error };
    if (loot.error) return { data: null, error: loot.error };
    return {
      data: {
        list: asResponseList((settings.data as { lootResponses?: unknown } | null)?.lootResponses),
        seen: seenResponses(loot.data!.map((r) => r.response))
      },
      error: null
    };
  });
}

// Loot rows as every reader shows them: each award judged by its own team's
// saved list (team_settings is public to read), Not handed out and Hidden
// dropped. A team with no list keeps today's rules.
export async function countedLoot<T extends { team_id: number | null; response: string | null }>(
  client: Client,
  rows: T[]
) {
  const teamIds = [...new Set(rows.map((r) => r.team_id).filter((id): id is number => id !== null))];
  if (!teamIds.length) return { data: shownLoot(rows, new Map()), error: null };
  const settings = await client
    // team-read-guard: one row per team, a handful of teams
    .from('team_settings')
    .select('team_id, lootResponses:config->lootResponses')
    .in('team_id', teamIds);
  if (settings.error) return { data: null, error: settings.error };
  const lists = new Map(
    (settings.data as { team_id: number; lootResponses?: unknown }[]).map((s) => [
      s.team_id,
      asResponseList(s.lootResponses)
    ])
  );
  return { data: shownLoot(rows, lists), error: null };
}

// Every loot read follows the list, so a save refreshes them all.
const LOOT_READS = [['loot'], ['home-loot'], ['roster-officer-data'], ['earlier-loot']] as const;

// set_loot_responses() writes its own audit entry, and admits officers, not
// only the team leader as set_team_setting does.
export function useSaveLootResponses(teamId: number) {
  return useSupabaseMutation<null, ResponseList>(
    async (client, list) => {
      const result = await client.rpc('set_loot_responses', {
        p_team_id: teamId,
        p_responses: list as unknown as Json
      });
      if (result.error) return { data: null, error: result.error };
      return { data: null, error: null };
    },
    { key: ['save-loot-responses', teamId], refreshes: [lootResponsesKey(teamId), ...LOOT_READS] }
  );
}

// -- Season History / WCL Performance Baseline ---------------------------

export const seasonHistoryKey = (teamId: number) => ['season-history', teamId] as const;

export function useSeasonHistorySettings(teamId: number) {
  return useSupabaseQuery<SettingsHistoryEntry[]>(seasonHistoryKey(teamId), async (client) => {
    const result = await client
      .from('team_settings')
      .select('history:config->seasonHistory')
      .eq('team_id', teamId)
      .maybeSingle();
    if (result.error) return { data: null, error: result.error };
    const history = (result.data as { history?: unknown } | null)?.history;
    return { data: Array.isArray(history) ? (history as SettingsHistoryEntry[]) : [], error: null };
  });
}

// _checkSeasonPerfFetchedStatus(): the team's loot officers read
// player_wcl_season_perf, so this is a plain count, no RPC needed.
export function useSeasonPerfFetchedCount(teamId: number, seasonCode: string | null) {
  return useSupabaseQuery<number>(
    ['season-perf-fetched-count', teamId, seasonCode],
    async (client) => {
      const result = await client
        .from('player_wcl_season_perf')
        .select('player_id', { count: 'exact', head: true })
        .eq('team_id', teamId)
        .eq('season', seasonCode as string);
      if (result.error) return { data: null, error: result.error };
      return { data: result.count ?? 0, error: null };
    },
    { enabled: !!seasonCode }
  );
}

export type SeasonPerfResult = { updated: number; noData: number };

// fetchSeasonPerf(): once-per-season fetch of the just-archived season's WCL
// character-page performance into player_wcl_season_perf, then a best-effort
// seed of scoring.performance_score for the live season (never overwriting a
// real Commit Attendance/Performance Scores write, via ignoreDuplicates).
export function useSeasonPerfFetch(teamId: number) {
  return useSupabaseMutation<SeasonPerfResult, { season: string; zoneId: number; liveSeasonCode: string | null }>(
    async (client, { season, zoneId, liveSeasonCode }) => {
      const res = await client.functions.invoke('wcl-sync', {
        body: { action: 'fetchSeasonPerf', teamId, season, zoneId }
      });
      if (res.error) return { data: null, error: { message: res.error.message } };
      const result = res.data as
        | (SeasonPerfResult & { success: true; players: { playerId: number; bestPerfAvg: number }[] })
        | { success: false; error: string };
      if (!result.success) return { data: null, error: { message: result.error || 'Unknown error' } };

      if (liveSeasonCode && result.players?.length) {
        const rows = result.players.map((p) => ({
          team_id: teamId,
          player_id: p.playerId,
          season: liveSeasonCode,
          performance_score: p.bestPerfAvg
        }));
        await client.from('scoring').upsert(rows, { onConflict: 'player_id,season', ignoreDuplicates: true });
      }
      return { data: { updated: result.updated, noData: result.noData }, error: null };
    },
    { key: ['season-perf-fetch', teamId], refreshes: [] }
  );
}

// -- Danger zone: Close/Archive Season -----------------------------------

// executeCloseSeason(): the books are counted over the window the database
// will record as the entry's start (#1269), so team_season_start() is read
// first and the roster snapshot is built from that exact window before
// close_season() is called -- the two must agree, since a close is one-way.
export function useCloseSeason(teamId: number) {
  return useSupabaseMutation<
    SettingsHistoryEntry[],
    { code: string; tierEnd: string | null; players: PlayerRow[]; attendanceRows: FullAttendanceRow[] }
  >(
    async (client, { code, tierEnd, players, attendanceRows }) => {
      const night = await client.rpc('team_season_start', { p_team_id: teamId, p_season: code });
      if (night.error) return { data: null, error: night.error };
      // The season's last word on attendance counts by the team's shares (#1525).
      const shares = await fetchAttendanceShares(client, teamId);
      if (shares.error) return { data: null, error: shares.error };
      const snapshot = rosterSnapshot(
        players,
        attendanceRows,
        { start: (night.data as string | null) ?? null, end: tierEnd },
        shares.data
      );
      const result = await client.rpc('close_season', {
        p_team_id: teamId,
        p_season: code,
        p_roster_snapshot: snapshot
      });
      if (result.error) return { data: null, error: result.error };
      const history = (result.data as { seasonHistory?: unknown })?.seasonHistory;
      return { data: Array.isArray(history) ? (history as SettingsHistoryEntry[]) : [], error: null };
    },
    { key: ['close-season', teamId], refreshes: [seasonHistoryKey(teamId), ['roster', teamId]] }
  );
}

// #1525: the team's share for every attendance mark, as 0 to 1, and whether a
// change recounts the season or applies from the change on.
export function useSaveAttendanceShares(teamId: number) {
  return useSupabaseMutation<null, { shares: Record<string, number>; mode: ShareMode }>(
    async (client, { shares, mode }) => {
      const result = await client.rpc('set_team_attendance_shares', {
        p_team_id: teamId,
        p_shares: shares,
        p_mode: mode
      });
      return { data: null, error: result.error };
    },
    { key: ['save-attendance-shares', teamId], refreshes: [sharesKey(teamId)] }
  );
}
