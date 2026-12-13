// wcl-sync (#223): ports WarcraftLogs API access out of Apps Script
// (gs/WCL.gs, gs/Attendance.gs, gs/wgaWebApp.gs) into a Supabase Edge
// Function. Stage 1: the two read-only WCL proxies behind Season Settings'
// raid progression picker (getZoneEncounters, fetchProgression). Stage 2:
// the Scoring tab's "Refresh from WCL" read (refreshPerformance). Stage 3:
// the Attendance tab's "Refresh from WCL" write (refreshAttendance) -- see
// js/tabs/tab-scoring.js and js/tabs/tab-attendance.js for why the commit/
// manual-edit steps in both features stay direct Supabase writes rather
// than more actions here. fetchSeasonPerf (#264) is a later addition: an
// officer-triggered, once-per-season fetch of previous-season character-page
// performance into player_wcl_season_perf, the baseline heroic priority
// generation reads before the new season has report data of its own.
//
// No service-role key: officers already have full RLS write access to
// attendance/scoring via their own session (docs/RLS.md), so this function
// forwards the caller's JWT (auto-attached by supabase.functions.invoke())
// and lets RLS gate everything, same as every direct-write call site
// elsewhere in this app. The only real secret is WCL_CLIENT_ID/
// WCL_CLIENT_SECRET, needed purely to keep the WarcraftLogs OAuth
// credentials off the client -- configured in Project Settings > Edge
// Functions > Secrets per #205.
//
// handle() takes the caller's Supabase client as an argument (#1013), so
// tests/edge/ can run the request gate against a plain object; deps.ts
// supplies the real one and index.ts is the line that serves it. The WCL
// calls and the environment reads below still come from the platform, and
// join Deps with the PR that first puts an action under test.
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { measured } from '../_shared/wcl-rate-limit.ts';
import { isAltRun } from '../_shared/alt-run.ts';
import { gqlInt, gqlString } from '../_shared/gql.ts';
import { tierStartTimeMs } from '../_shared/tier-start.ts';
import { postAttendanceProblems } from './officer-post.ts';
import { parseRequest, type ScoringMetric } from './request.ts';
import { VERSION } from './version.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

// GAS formatted every WCL-derived date via Utilities.formatDate(ts,
// Session.getScriptTimeZone(), 'yyyy-MM-dd') -- America/New_York throughout
// this app (js/common.js, migrations, docs/database-decisions.md). Report
// startTime is a UTC epoch ms; a raid starting evening US time can already
// be past midnight UTC, so a naive `.toISOString().slice(0,10)` silently
// shifts it to the wrong calendar day -- this reproduces GAS's timezone-
// correct date instead.
const REPORT_TIME_ZONE = 'America/New_York';
// A raid that runs past midnight still belongs to the night it started, not
// the calendar day its report timestamp technically falls on -- reports
// starting in the small hours (before this cutoff, local time) are dated as
// the previous day instead.
const EARLY_MORNING_CUTOFF_HOUR = 6;

function formatReportDate(ms: number): string {
  // en-CA formats as YYYY-MM-DD, conveniently matching the date column format.
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: REPORT_TIME_ZONE }).format(new Date(ms));
  const localHour = parseInt(
    new Intl.DateTimeFormat('en-US', { timeZone: REPORT_TIME_ZONE, hourCycle: 'h23', hour: '2-digit' }).format(
      new Date(ms)
    ),
    10
  );
  if (localHour >= EARLY_MORNING_CUTOFF_HOUR) return localDate;
  // Pure calendar-date arithmetic (not ms/DST math) to step back one day.
  const d = new Date(`${localDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// ── WCL API helpers (ported from gs/WCL.gs) ─────────────────────────────────

// The platform side of a WCL call (#1845): fetch and the environment, so
// tests/edge/ can run the attendance sync against a scripted Warcraft Logs.
// Every caller but the attendance paths takes the platform default.
export type Io = { fetch: typeof fetch; env(name: string): string | undefined };
const platformIo: Io = { fetch: (input, init) => fetch(input, init), env: (name) => Deno.env.get(name) };

// The access token travels with the fetch it was got with.
type Wcl = { token: string; fetch: typeof fetch };

async function getAccessToken(io: Io = platformIo): Promise<Wcl | null> {
  const clientId = io.env('WCL_CLIENT_ID');
  const clientSecret = io.env('WCL_CLIENT_SECRET');
  const credentials = btoa(`${clientId}:${clientSecret}`);
  const response = await io.fetch('https://www.warcraftlogs.com/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const data = await response.json();
  if (!data.access_token) {
    console.error('WCL token response:', JSON.stringify(data));
    return null;
  }
  return { token: data.access_token, fetch: io.fetch };
}

async function wclQuery(token: Wcl, query: string): Promise<any | null> {
  try {
    const response = await token.fetch('https://www.warcraftlogs.com/api/v2/client', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query })
    });
    const data = await response.json();
    if (data.errors) {
      console.error('WCL GraphQL errors:', JSON.stringify(data.errors));
      return null;
    }
    return data;
  } catch (err) {
    console.error('WCL request failed:', err);
    return null;
  }
}

// Logs the hour's Warcraft Logs points before and after `run` (#1592). It takes
// its own sign-in, which costs no points, so the actions that sign in for
// themselves need no change; a sign-in that fails just runs without the line.
async function measure<T>(label: string, run: () => Promise<T>, io: Io = platformIo): Promise<T> {
  const token = await getAccessToken(io).catch(() => null);
  if (!token) return run();
  return measured(label, (q) => wclQuery(token, q), run);
}

// ── Actions ──────────────────────────────────────────────────────────────

// Ported from gs/wgaWebApp.gs's getWclZoneEncounters handler. Not
// guild-scoped -- world data, same for every team.
async function getZoneEncounters(zoneId: number) {
  const token = await getAccessToken();
  if (!token) throw new Error('Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.');

  const query = `query { worldData { zone(id: ${gqlInt(zoneId)}) { name encounters { id name } } } }`;
  const result = await wclQuery(token, query);
  const zone = result?.data?.worldData?.zone;
  if (!zone) throw new Error('Zone not found');
  return { success: true, zoneName: zone.name, encounters: zone.encounters || [] };
}

// Ported from gs/wgaWebApp.gs's fetchWclProgressionData (lines 2919-2985).
// Guild-scoped -- needs the calling team's wcl_guild_id.
async function fetchProgression(zoneId: number, guildId: number) {
  const token = await getAccessToken();
  if (!token) throw new Error('Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.');

  const query = `
    query {
      reportData {
        reports(guildID: ${gqlInt(guildId)}, zoneID: ${gqlInt(zoneId)}, limit: 100) {
          data {
            startTime
            fights(killType: Kills) {
              encounterID
              name
              difficulty
            }
          }
        }
      }
    }
  `;
  const result = await wclQuery(token, query);
  if (!result) throw new Error('WCL query returned no data');

  const reports = result.data?.reportData?.reports?.data || [];
  const firstKills: Record<number, { name: string; mythicMs: number | null; heroicMs: number | null }> = {};

  for (const report of reports) {
    const fights = report.fights || [];
    for (const fight of fights) {
      const encId = fight.encounterID;
      const diff = fight.difficulty;
      const name = fight.name || '';
      const ts = report.startTime;

      if (!firstKills[encId]) firstKills[encId] = { name, mythicMs: null, heroicMs: null };
      if (name && !firstKills[encId].name) firstKills[encId].name = name;

      if (diff === 5) {
        if (firstKills[encId].mythicMs === null || ts < firstKills[encId].mythicMs!) firstKills[encId].mythicMs = ts;
      } else if (diff === 4) {
        if (firstKills[encId].heroicMs === null || ts < firstKills[encId].heroicMs!) firstKills[encId].heroicMs = ts;
      }
    }
  }

  const encIds = Object.keys(firstKills)
    .map((id) => parseInt(id, 10))
    .sort((a, b) => a - b);

  function formatDate(ms: number | null): string {
    if (!ms) return '';
    return formatReportDate(ms);
  }

  const bosses = encIds.map((encId) => {
    const k = firstKills[encId];
    return {
      encounterID: encId,
      name: k.name,
      mythicDate: formatDate(k.mythicMs),
      heroicDate: formatDate(k.heroicMs)
    };
  });

  const aotcDate = bosses.length > 0 ? bosses[bosses.length - 1].heroicDate || '' : '';

  return { success: true, bosses, aotcDate };
}

// Ported from gs/WCL.gs's refreshWclPerformanceCore + collectPlayerData +
// writeDualScores. Guild-scoped -- needs the calling team's wcl_guild_id.
// Read-only: unlike GAS (which writes "draft" cells the app never reads
// back), this just returns the computed scores -- the frontend already
// treats the response as the draft state (sessionStorage cache), and the
// actual commit is a direct Supabase write from the client (see
// js/tabs/tab-scoring.js), not another Edge Function round trip.
const RECENT_REPORTS = 2;
const TREND_REPORTS = 8;
const BEST_REPORTS = 20;
const MYTHIC_DIFF = 5;
const HEROIC_DIFF = 4;

type Role = 'tank' | 'healer' | 'dps';

function classRoleToScoringRole(role: string | null | undefined): Role {
  if (role === 'Tank') return 'tank';
  if (role === 'Heal') return 'healer';
  return 'dps';
}

async function fetchReportFights(token: Wcl, reportCode: string): Promise<any[]> {
  async function fightsForDifficulty(difficulty: number): Promise<any[]> {
    const query = `
      query {
        reportData {
          report(code: ${gqlString(reportCode)}) {
            rankings(difficulty: ${difficulty})
          }
        }
      }
    `;
    const result = await wclQuery(token, query);
    const rankingsRaw = result?.data?.reportData?.report?.rankings;
    if (!rankingsRaw) return [];
    try {
      const rankings = typeof rankingsRaw === 'string' ? JSON.parse(rankingsRaw) : rankingsRaw;
      return rankings?.data || [];
    } catch (err) {
      console.error('Failed to parse rankings JSON:', err);
      return [];
    }
  }

  let fights = await fightsForDifficulty(MYTHIC_DIFF);
  if (!fights || fights.length === 0) fights = await fightsForDifficulty(HEROIC_DIFF);
  return fights;
}

// A score from Warcraft Logs percents: their average, out of 100 to one
// decimal (#1554), so an 84th-percentile parse is 84.
export function calcScore(pcts: number[] | undefined): number | null {
  if (!pcts || pcts.length === 0) return null;
  const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length;
  return Math.round(avg * 10) / 10;
}

async function refreshPerformance(
  token: Wcl,
  guildId: number,
  teamId: number,
  supabase: SupabaseClient<any>,
  scoringMetric: ScoringMetric
) {
  const reportsQuery = `
    query {
      reportData {
        reports(guildID: ${gqlInt(guildId)}, limit: ${BEST_REPORTS}) {
          data { code title startTime endTime }
        }
      }
    }
  `;
  const reportsResult = await wclQuery(token, reportsQuery);
  const reports = reportsResult?.data?.reportData?.reports?.data || [];
  if (reports.length === 0) throw new Error('No reports found for this guild.');

  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('id, name_realm, classes_specs(role)')
    .eq('team_id', teamId)
    .is('archived_at', null);
  if (playersError) throw new Error(playersError.message);

  const roleByFirstName = new Map<string, Role>();
  const rosterByFirstName = new Map<string, { playerId: number; displayName: string }>();
  for (const p of players || []) {
    const displayName = String(p.name_realm).split('-')[0].trim();
    const firstName = displayName.toLowerCase();
    if (!firstName) continue;
    const classSpec = Array.isArray(p.classes_specs) ? p.classes_specs[0] : p.classes_specs;
    roleByFirstName.set(firstName, classRoleToScoringRole(classSpec?.role));
    rosterByFirstName.set(firstName, { playerId: p.id, displayName });
  }

  // recent(2)/trend(8)/best(20) are prefixes of the same 20-report window,
  // so each report's rankings are fetched exactly once here and bucketed
  // into all three accumulators it belongs to -- GAS refetches per window
  // (up to 3x per report), which isn't viable under an Edge Function's
  // execution time limit.
  const recentData = new Map<string, number[]>();
  const trendData = new Map<string, number[]>();
  const bestData = new Map<string, number[]>();

  for (let i = 0; i < reports.length; i++) {
    const fights = await fetchReportFights(token, reports[i].code);
    for (const fight of fights) {
      if (!fight.roles) continue;
      for (const roleKey of ['dps', 'healers', 'tanks'] as const) {
        const entries = fight.roles[roleKey]?.characters || [];
        for (const character of entries) {
          const name = character.name;
          // bracketPercent (percentile within the player's ilvl bracket) vs
          // rankPercent (percentile across everyone who logged the fight) --
          // an officer's per-refresh choice, not a saved setting. bracketPercent's
          // own comparison pool shifts size as the tier goes on (few players
          // at a given ilvl early, many by the end), so the same performance
          // can score differently over time under it; rankPercent's pool is
          // the whole playerbase and far more stable, but folds gear level
          // back into the score the way bracketPercent was chosen to avoid.
          const pct = scoringMetric === 'overall' ? character.rankPercent : character.bracketPercent;
          if (!name || pct == null || pct === 0) continue;

          const firstName = String(name).trim().toLowerCase();
          const expectedRole = roleByFirstName.get(firstName) || 'dps';
          if (expectedRole === 'tank') continue;
          if (expectedRole === 'healer') continue;
          if (expectedRole === 'dps' && roleKey !== 'dps') continue;

          if (i < RECENT_REPORTS) {
            if (!recentData.has(firstName)) recentData.set(firstName, []);
            recentData.get(firstName)!.push(pct);
          }
          if (i < TREND_REPORTS) {
            if (!trendData.has(firstName)) trendData.set(firstName, []);
            trendData.get(firstName)!.push(pct);
          }
          if (!bestData.has(firstName)) bestData.set(firstName, []);
          bestData.get(firstName)!.push(pct);
        }
      }
    }
  }

  let updated = 0;
  const scores: Array<{
    playerId: number;
    name: string;
    role: Role;
    recent: number | null;
    trend: number | null;
    best: number | null;
    noData: boolean;
    usedTrend: boolean;
    manual: boolean;
  }> = [];

  for (const [firstName, { playerId, displayName }] of rosterByFirstName) {
    const role = roleByFirstName.get(firstName) || 'dps';

    if (role === 'tank' || role === 'healer') {
      scores.push({
        playerId,
        name: displayName,
        role,
        recent: null,
        trend: null,
        best: null,
        noData: false,
        usedTrend: false,
        manual: true
      });
      continue;
    }

    const recentScore = calcScore(recentData.get(firstName));
    const trendScore = calcScore(trendData.get(firstName));
    const bestPcts = bestData.get(firstName) || [];
    const bestScore = bestPcts.length > 0 ? calcScore([Math.max(...bestPcts)]) : null;

    if (recentScore !== null) updated++;

    scores.push({
      playerId,
      name: displayName,
      role,
      recent: recentScore !== null ? recentScore : trendScore,
      trend: trendScore,
      best: bestScore,
      noData: recentScore === null && trendScore === null,
      usedTrend: recentScore === null && trendScore !== null,
      manual: false
    });
  }

  return {
    success: true,
    updated,
    recentReports: Math.min(RECENT_REPORTS, reports.length),
    trendReports: Math.min(TREND_REPORTS, reports.length),
    scoringMetric,
    scores
  };
}

// Ported from gs/Attendance.gs's refreshAttendanceCore + helpers. Guild-
// scoped -- needs the calling team's wcl_guild_id. Writes attendance rows
// directly (source='WCL'/'Auto (Bench)') rather than a sheet -- see the
// attendance.source migration comment for why that column exists. The
// commit step (weighted score/pct into scoring) stays a direct client
// write, same reasoning as refreshPerformance/js/tabs/tab-scoring.js: no
// WCL secret is needed to aggregate rows that are already in the table.
const SEASON_REPORT_LIMIT = 50;
// reports(guildID, limit) returns only one page (up to SEASON_REPORT_LIMIT
// reports) per call, oldest-first -- a guild with more than 50 reports since
// season start (raid nights plus every M+/delve/alt log anyone uploaded)
// silently never reaches its most recent nights on a single-page fetch. Same
// has_more_pages pagination wcl-progression-sync already needed for the same
// reason (see its REPORT_LIMIT/MAX_REPORT_PAGES comment). 20 pages * 50/page
// = 1000 reports per run -- far beyond any real season, just a guard against
// an unexpected has_more_pages loop.
const MAX_REPORT_PAGES = 20;

async function getReportZone(token: Wcl, reportCode: string): Promise<number | null> {
  const query = `query { reportData { report(code: ${gqlString(reportCode)}) { zone { id } } } }`;
  const result = await wclQuery(token, query);
  return result?.data?.reportData?.report?.zone?.id ?? null;
}

// A report's single top-level `zone` field reflects whatever zone WCL
// considers primary for the report as a whole -- reliable for a
// dungeons-only or raid-only log, but a raid night that also has M+ keys
// logged in the same continuous session (before pull, during a break, etc.)
// can come back tagged with the dungeon's zone instead of the raid's,
// silently excluding a real raid night that has boss pulls in it. Checked as
// a fallback only (one extra query, just for reports the zone check already
// rejected) rather than replacing the zone check outright, since it needs
// the season's raids (raid_encounters, #1531) to name the boss
// and a zone-only report (wipes on a brand-new boss with no ranked kill yet)
// wouldn't show up here either.
async function getReportEncounterIds(token: Wcl, reportCode: string): Promise<Set<number>> {
  const query = `
    query {
      reportData {
        report(code: ${gqlString(reportCode)}) {
          fights(killType: Kills) { encounterID }
        }
      }
    }
  `;
  const result = await wclQuery(token, query);
  const fights = result?.data?.reportData?.report?.fights || [];
  return new Set(fights.map((f: any) => f.encounterID).filter((id: any) => typeof id === 'number'));
}

// Ported from gs/Attendance.gs's getReportParticipants: combines ranked-fight
// characters (mythic->heroic fallback, unlike refreshPerformance this is NOT
// role-filtered -- any character in the log counts as present) with a
// masterData.actors combatant dump, to also catch players present on nights
// with no ranked boss kill (wipes-only, non-kill logs).
// null when the combatant dump itself failed (#1845): read as "nobody came",
// it would mark the whole roster Absent? and cache the report for good.
async function getReportParticipants(token: Wcl, reportCode: string): Promise<Set<string> | null> {
  const names = new Set<string>();

  const fights = await fetchReportFights(token, reportCode);
  for (const fight of fights) {
    if (!fight.roles) continue;
    for (const roleKey of ['dps', 'healers', 'tanks'] as const) {
      const entries = fight.roles[roleKey]?.characters || [];
      for (const character of entries) {
        if (character.name) names.add(String(character.name).split('-')[0].trim().toLowerCase());
      }
    }
  }

  const combatantsQuery = `
    query {
      reportData {
        report(code: ${gqlString(reportCode)}) {
          masterData { actors(type: "Player") { name } }
        }
      }
    }
  `;
  const combatantsResult = await wclQuery(token, combatantsQuery);
  if (!combatantsResult?.data?.reportData?.report) return null;
  const actors = combatantsResult.data.reportData.report.masterData?.actors || [];
  for (const actor of actors) {
    if (actor.name) names.add(String(actor.name).split('-')[0].trim().toLowerCase());
  }

  return names;
}

// #1242: once a night has a per-boss lineup, "on time" is judged against a
// raider's own first assigned boss rather than the raid's first pull -- see
// firstAssignedWclEncounter and decideLineupStatus below. A night with no
// lineup (no raid_night_bosses rows) keeps the old first-pull rule exactly,
// via getFirstPullParticipants further down.

// #1688: a night is planned in halves, Heroic and Mythic. A Heroic into
// Mythic night has both, the Heroic half raided first.
export type Plan = 'heroic' | 'mythic';
export type LineupBossRow = {
  encounterId: number;
  wclEncounterId: number;
  position: number;
  skipped: boolean;
  plan: Plan;
};

// One boss on one half of the night: "mythic:3".
export const halfKey = (plan: Plan, id: number) => `${plan}:${id}`;
export const asPlan = (value: unknown): Plan => (value === 'heroic' ? 'heroic' : 'mythic');

// The half a Warcraft Logs fight counts toward: a Mythic fight (difficulty 5)
// the Mythic half, any other the Heroic half (Normal nights use the Heroic
// plan).
export const fightPlan = (difficulty: number): Plan => (difficulty === 5 ? 'mythic' : 'heroic');

// The night's bosses in pull order, the Heroic half first, skipped ones left
// out: a skipped boss carries no lineup of its own and cannot be anyone's
// "first assigned boss".
export function orderedLineupBosses(bosses: LineupBossRow[]): LineupBossRow[] {
  const half = (b: LineupBossRow) => (b.plan === 'heroic' ? 0 : 1);
  return bosses
    .filter((b) => !b.skipped)
    .slice()
    .sort((a, b) => half(a) - half(b) || a.position - b.position);
}

// The first boss (in pull order) a raider is listed in for that night, as
// halfKey(its half, its WCL encounter id), or null if they are on the roster
// but assigned to no boss at all -- a full night's rest in a 24-on-20
// rotation. lineupPlayerIds is keyed by halfKey(plan, encounterId).
export function firstAssignedWclEncounter(
  ordered: LineupBossRow[],
  lineupPlayerIds: ReadonlyMap<string, ReadonlySet<number>>,
  playerId: number
): string | null {
  for (const boss of ordered) {
    if (lineupPlayerIds.get(halfKey(boss.plan, boss.encounterId))?.has(playerId)) {
      return halfKey(boss.plan, boss.wclEncounterId);
    }
  }
  return null;
}

// A raider already known to be present somewhere in the report (see the
// caller): where the lineup reference lands them. Assigned to nothing, or
// present for their own first assigned boss, reads Present -- Kat's call on
// #1242 not to add a new status for "came, wasn't needed" when Present
// already scores the same 1.0. Present in the report but not for the boss
// their own lineup starts them on is the same flag as a missed first pull
// always was: status stays unset for an officer to fill in.
export function decideLineupStatus(
  firstAssignedWclId: string | null,
  presentAtFirstAssigned: boolean
): { status: 'Present' | null; source: 'WCL' | 'WCL (Late?)' } {
  if (firstAssignedWclId === null || presentAtFirstAssigned) return { status: 'Present', source: 'WCL' };
  return { status: null, source: 'WCL (Late?)' };
}

// #1846: what a Tentative no-show may become, as set_team_attendance_tentative() allows.
const TENTATIVE_STATUSES = ['Present', 'Bench', 'Late (with notice)', 'Excused', 'Late (no notice)', 'No Show'];

// #1846: what the night's log made of a raider, with their Calendar RSVP
// (one made before the start, see attendance_rsvps_before_start) laid over
// it. Only a flag is ever filled in: a raider the log already settled stays
// as the log says. Absent -> Excused and Late -> Late (with notice) are fixed
// (Kat, 2026-11-16); Tentative becomes the team's choice, and without one
// stays a flag for an officer.
type SyncedStatus = { status: string | null; source: string };

export function applyRsvp(
  decided: SyncedStatus,
  rsvp: string | undefined,
  tentativeStatus: string | null
): SyncedStatus {
  const filled = (status: string) => ({ status, source: 'Calendar (RSVP)' });
  if (decided.source === 'WCL (Late?)' && rsvp === 'Late') return filled('Late (with notice)');
  if (decided.source === 'WCL (Absent?)') {
    if (rsvp === 'Absent') return filled('Excused');
    if (rsvp === 'Tentative' && tentativeStatus) return filled(tentativeStatus);
  }
  return decided;
}

// #1860: a raider on leave who is not in the night's log is Extended Leave,
// not Absent?. Only that flag is filled: a raider in the log stays Present,
// and an officer-set night never reaches here.
export type LeaveRange = { startsOn: string; endsOn: string | null };

export function applyLeave(decided: SyncedStatus, date: string, leave: LeaveRange | undefined): SyncedStatus {
  if (!leave || decided.source !== 'WCL (Absent?)') return decided;
  if (date < leave.startsOn || (leave.endsOn !== null && date > leave.endsOn)) return decided;
  return { status: 'Extended Leave', source: 'Leave' };
}

// Two roster raiders sharing a first name can't be told apart in WCL data by
// name alone -- excluded here rather than guessed at, so a real match never
// gets written to the wrong player_id in raid_night_participation. (#1242;
// attendance status itself doesn't use this index, each roster row checks
// its own name independently, and is unaffected by a name collision here.)
export function uniqueFirstNameIndex<T extends { firstName: string; playerId: number }>(
  roster: readonly T[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of roster) counts.set(p.firstName, (counts.get(p.firstName) ?? 0) + 1);
  return new Map(roster.filter((p) => counts.get(p.firstName) === 1).map((p) => [p.firstName, p.playerId]));
}

// Who was actually in for a real pull of each boss (#1242): one query, keyed
// by WCL encounter id. friendlyPlayers lists the actor ids in a fight;
// masterData.actors resolves them to names, the same combatant dump
// getReportParticipants already reads for its own fallback. Real pulls only
// (difficulty != null, same as getFirstPullParticipants), restricted to the
// encounter ids asked for so a fight for a boss nobody planned that night
// doesn't get counted.
// null (not an empty Map) means the fetch itself failed -- a WCL hiccup, not
// "queried fine, this boss had nobody" -- so a caller can fail open on it the
// same way getFirstPullParticipants' null already does, instead of reading a
// failure as "absent from every boss" and flagging the whole roster.
// Keyed by halfKey(plan, WCL encounter id) (#1688): on a night with one half,
// every pull counts toward it, whatever its difficulty (a Heroic farm pull on
// a Mythic night, as before #1688); on a two-half night, a pull counts toward
// the half run at its difficulty.
async function getReportParticipationByEncounter(
  token: Wcl,
  reportCode: string,
  wclEncounterIds: ReadonlySet<number>,
  nightPlans: ReadonlySet<Plan>
): Promise<Map<string, Set<string>> | null> {
  const onlyPlan = nightPlans.size === 1 ? [...nightPlans][0] : null;
  const byEncounter = new Map<string, Set<string>>();
  if (wclEncounterIds.size === 0) return byEncounter;

  const query = `
    query {
      reportData {
        report(code: ${gqlString(reportCode)}) {
          fights { difficulty encounterID friendlyPlayers }
          masterData { actors(type: "Player") { id name } }
        }
      }
    }
  `;
  const result = await wclQuery(token, query);
  const report = result?.data?.reportData?.report;
  if (!report) return null;

  const nameByActorId = new Map<number, string>();
  for (const actor of report.masterData?.actors || []) {
    if (typeof actor.id === 'number' && actor.name) {
      nameByActorId.set(actor.id, String(actor.name).split('-')[0].trim().toLowerCase());
    }
  }

  for (const fight of report.fights || []) {
    if (fight.difficulty == null) continue;
    if (!wclEncounterIds.has(fight.encounterID)) continue;
    const key = halfKey(onlyPlan ?? fightPlan(fight.difficulty), fight.encounterID);
    if (!byEncounter.has(key)) byEncounter.set(key, new Set());
    const names = byEncounter.get(key)!;
    for (const actorId of fight.friendlyPlayers || []) {
      const name = nameByActorId.get(actorId);
      if (name) names.add(name);
    }
  }

  return byEncounter;
}

// Late-arrival detection (#633 follow-up): who was present for the raid's
// first actual boss pull of the night, as opposed to getReportParticipants'
// report-wide "present at all" set. Deliberately a *separate* query rather
// than reusing fetchReportFights' `rankings` data -- rankings only include
// ranked kills, so a progression night that wipes repeatedly before its
// first kill would make the first *ranked* fight far later than the raid
// actually started, silently flagging on-time players as late. The raw
// `fights` list includes wipes too and is already in chronological order by
// fight ID, so the first difficulty-tagged (real pull, not trash) entry is
// the actual first pull regardless of whether it was a kill.
//
// `difficulty` alone isn't enough to tell a real raid pull from an M+
// dungeon pull -- both carry a difficulty value, so a session that also has
// keys logged before the raid (the same mixed-log shape the isMain zone
// fallback above handles) picked the first *dungeon* pull as "the first
// pull," and flagged everyone not in that 5-person key as late. Filtering to
// `validEncounterIds` (the configured raid's own boss list) when it's
// populated rules dungeon pulls out the same way the zone fallback does.
async function getFirstPullParticipants(
  token: Wcl,
  reportCode: string,
  validEncounterIds: Set<number>
): Promise<Set<string> | null> {
  const fightsQuery = `
    query {
      reportData {
        report(code: ${gqlString(reportCode)}) {
          fights { id startTime difficulty encounterID }
        }
      }
    }
  `;
  const fightsResult = await wclQuery(token, fightsQuery);
  const fights = fightsResult?.data?.reportData?.report?.fights || [];
  const firstPull = fights
    .filter((f: any) => f.difficulty != null && (validEncounterIds.size === 0 || validEncounterIds.has(f.encounterID)))
    .sort((a: any, b: any) => a.startTime - b.startTime)[0];
  if (!firstPull) return null;

  const detailsQuery = `
    query {
      reportData {
        report(code: ${gqlString(reportCode)}) {
          playerDetails(fightIDs: [${firstPull.id}])
        }
      }
    }
  `;
  const detailsResult = await wclQuery(token, detailsQuery);
  const raw = detailsResult?.data?.reportData?.report?.playerDetails;
  if (!raw) return null;
  let details: any;
  try {
    details = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (err) {
    console.error('Failed to parse playerDetails JSON:', err);
    return null;
  }

  const roleGroups = details?.data?.playerDetails || {};
  const names = new Set<string>();
  for (const roleKey of ['dps', 'healers', 'tanks'] as const) {
    const entries = roleGroups[roleKey] || [];
    for (const character of entries) {
      if (character.name) names.add(String(character.name).split('-')[0].trim().toLowerCase());
    }
  }
  return names;
}

// The tier every team is on (current_season(), app-wide since #1189) and its
// start date. Null when no tier has started, which leaves the reports query
// unbounded the way a blank date did.
export async function currentTierStartMs(supabase: SupabaseClient<any>): Promise<number | null> {
  const { data: code, error: codeError } = await supabase.rpc('current_season');
  if (codeError) throw new Error(codeError.message);
  if (!code) return null;
  const { data: tier, error: tierError } = await supabase
    .from('seasons')
    .select('starts_at')
    .eq('code', code)
    .maybeSingle();
  if (tierError) throw new Error(tierError.message);
  return tierStartTimeMs((tier as any)?.starts_at ?? null);
}

// The one raid night's plan (#1216 tables), for #1242's attendance
// reference: every boss on the list (skipped included, so a stale
// participation write from before a boss was skipped still gets replaced),
// and who is lined up for each. Two reads rather than one PostgREST embed
// across raid_night_bosses' composite FK to raid_night_lineups, which
// PostgREST does not follow.
async function getNightLineup(
  supabase: SupabaseClient<any>,
  teamId: number,
  date: string
): Promise<{ bosses: LineupBossRow[]; lineupPlayerIds: Map<string, Set<number>> }> {
  const { data: bossRows, error: bossError } = await supabase
    .from('raid_night_bosses')
    .select('encounter_id, plan, position, skipped, raid_encounters(wcl_encounter_id)')
    .eq('team_id', teamId)
    .eq('raid_date', date);
  if (bossError) throw new Error(bossError.message);
  const bosses: LineupBossRow[] = (bossRows || []).map((r: any) => ({
    encounterId: r.encounter_id,
    wclEncounterId: r.raid_encounters?.wcl_encounter_id,
    position: r.position,
    skipped: !!r.skipped,
    plan: asPlan(r.plan)
  }));
  if (bosses.length === 0) return { bosses: [], lineupPlayerIds: new Map() };

  const { data: lineupRows, error: lineupError } = await supabase
    .from('raid_night_lineups')
    .select('encounter_id, plan, player_id')
    .eq('team_id', teamId)
    .eq('raid_date', date);
  if (lineupError) throw new Error(lineupError.message);
  const lineupPlayerIds = new Map<string, Set<number>>();
  for (const row of (lineupRows || []) as any[]) {
    const key = halfKey(asPlan(row.plan), row.encounter_id);
    if (!lineupPlayerIds.has(key)) lineupPlayerIds.set(key, new Set());
    lineupPlayerIds.get(key)!.add(row.player_id);
  }
  return { bosses, lineupPlayerIds };
}

// PostgREST stops a read at 1000 rows and still answers 200 with no error,
// so a short read looks complete. Every team-wide read here pages by id
// (fresh review on PR #1858: team 1 already had 1785 attendance rows).
const PAGE = 1000;
async function readAllRows(
  page: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>
): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

// The current season's raids and bosses, the same for every team (#1531):
// raid_zones and raid_encounters, kept by migration. A team's own typed list
// (team_settings.config.raidProgression) is no longer read.
export async function seasonRaidIds(
  supabase: SupabaseClient<any>
): Promise<{ zoneIds: Set<number>; encounterIds: Set<number> }> {
  const { data: code, error: codeError } = await supabase.rpc('current_season');
  if (codeError) throw new Error(codeError.message);
  if (!code) return { zoneIds: new Set(), encounterIds: new Set() };
  const { data, error } = await supabase
    .from('raid_zones')
    .select('wcl_zone_id, raid_encounters(wcl_encounter_id)')
    .eq('season', code);
  if (error) throw new Error(error.message);
  const zones = (data ?? []) as Array<{ wcl_zone_id: number; raid_encounters: Array<{ wcl_encounter_id: number }> }>;
  return {
    zoneIds: new Set(zones.map((z) => z.wcl_zone_id)),
    encounterIds: new Set(zones.flatMap((z) => (z.raid_encounters ?? []).map((e) => e.wcl_encounter_id)))
  };
}

async function refreshAttendance(token: Wcl, guildId: number, teamId: number, supabase: SupabaseClient<any>) {
  const { data: settingsRow } = await supabase
    .from('team_settings')
    .select('config')
    .eq('team_id', teamId)
    .maybeSingle();
  const config: any = (settingsRow as any)?.config || {};
  const { zoneIds: validZoneIds, encounterIds: validEncounterIds } = await seasonRaidIds(supabase);
  const startTimeMs = await currentTierStartMs(supabase);

  const reports: Array<{ code: string; title: string; startTime: number }> = [];
  let page = 1;
  for (;;) {
    const reportsQuery = `
      query {
        reportData {
          reports(guildID: ${gqlInt(guildId)}, limit: ${SEASON_REPORT_LIMIT}, page: ${page}${startTimeMs ? `, startTime: ${startTimeMs}` : ''}) {
            data { code title startTime }
            has_more_pages
          }
        }
      }
    `;
    const pageResult = await wclQuery(token, reportsQuery);
    const pageReports = pageResult?.data?.reportData?.reports;
    if (!pageReports) break;
    reports.push(...(pageReports.data || []).filter((r: any) => r.title));
    if (!pageReports.has_more_pages || page >= MAX_REPORT_PAGES) break;
    page++;
  }
  if (reports.length === 0) return { success: true, mainNights: 0, excluded: 0 };

  // A report already recorded (some attendance row references its code) is
  // trusted as a known main night and skipped entirely -- no zone or
  // participant re-fetch. Excluded reports never get attendance rows, so
  // they're re-classified every refresh; that's a cheap single zone-fetch
  // each, not the 3x-per-report cost stage 2 had to solve for.
  const existingReportRows = await readAllRows((from, to) =>
    supabase
      .from('attendance')
      .select('id, report_id')
      .eq('team_id', teamId)
      .not('report_id', 'is', null)
      .order('id')
      .range(from, to)
  );
  const cachedReportIds = new Set(existingReportRows.map((r: any) => r.report_id));

  // #1471: whether a report is the team's raid is team_raid_reports' call
  // (the officer's override, else the title rule's verdict), kept by
  // wcl-progression-sync. A report it has not read yet, uploaded since its
  // last run, falls back to the title rule here.
  const kindRows = await readAllRows((from, to) =>
    supabase
      .from('team_raid_reports')
      .select('report_code, effective_kind')
      .eq('team_id', teamId)
      .order('report_code')
      .range(from, to)
  );
  const reportKinds = new Map<string, string>(kindRows.map((r: any) => [r.report_code, r.effective_kind]));

  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('id, name_realm, is_bench, join_date, team_member_id')
    .eq('team_id', teamId)
    .is('archived_at', null);
  if (playersError) throw new Error(playersError.message);

  // #1860: each membership's leave, at most one row per raider on the team.
  const leaveRows = await readAllRows((from, to) =>
    supabase
      .from('team_leave')
      .select('id, team_member_id, starts_on, ends_on')
      .eq('team_id', teamId)
      .order('id')
      .range(from, to)
  );
  const leaveByMember = new Map<number, LeaveRange>(
    leaveRows.map((r: any) => [r.team_member_id, { startsOn: r.starts_on, endsOn: r.ends_on }])
  );

  const roster = (players || [])
    .map((p: any) => ({
      playerId: p.id as number,
      firstName: String(p.name_realm).split('-')[0].trim().toLowerCase(),
      isBench: !!p.is_bench,
      joinDate: p.join_date as string | null,
      leave: p.team_member_id == null ? undefined : leaveByMember.get(p.team_member_id)
    }))
    .filter((p) => p.firstName);

  // Rows already set by an officer are never touched by a refresh -- same
  // "Auto sources are always recomputed, Officer sources are sticky" rule
  // gs/Attendance.gs's readExistingAttendance enforced via the sheet.
  const existingStatusRows = await readAllRows((from, to) =>
    supabase
      .from('attendance')
      .select('id, player_id, raid_date, source, report_excluded')
      .eq('team_id', teamId)
      .order('id')
      .range(from, to)
  );
  const officerLocked = new Set(
    existingStatusRows.filter((r: any) => r.source === 'Officer').map((r: any) => `${r.raid_date}|${r.player_id}`)
  );
  // toggleReportExcluded marks a whole raid_date excluded team-wide, but a
  // later sync run (e.g. a player added to the roster after the toggle, or
  // any re-sync of that date) used to hardcode report_excluded: false on
  // every row it upserted, silently un-excluding the night for just that
  // row -- one straggler row with report_excluded: false was enough to make
  // _teamRaidNightsByMonth() (js/common.js) still count the whole night.
  // Any existing row with the flag set means an officer excluded this date,
  // so new rows for that date must preserve it rather than default to false.
  const excludedDates = new Set(existingStatusRows.filter((r: any) => r.report_excluded).map((r: any) => r.raid_date));

  // #1846: RSVPs made before each night's start, for the nights this run
  // reads (a report already saved is never read again), and what the team
  // counts a Tentative no-show as (null: an officer decides).
  const newDates = [
    ...new Set(reports.filter((r) => !cachedReportIds.has(r.code)).map((r) => formatReportDate(r.startTime)))
  ];
  // One night per call: raid_rsvps is unique on (team, player, night), so an
  // answer holds at most one row per team player, far under PostgREST's
  // 1000-row cap, which would otherwise cut a team's first refresh short
  // without an error (CodeRabbit on PR #1861).
  const rsvpByKey = new Map<string, string>();
  for (const date of newDates) {
    const { data: rsvpRows, error: rsvpError } = await supabase.rpc('attendance_rsvps_before_start', {
      p_team_id: teamId,
      p_dates: [date]
    });
    if (rsvpError) throw new Error(rsvpError.message);
    for (const r of (rsvpRows || []) as Array<{ player_id: number; raid_date: string; status: string }>) {
      rsvpByKey.set(`${r.player_id}|${r.raid_date}`, r.status);
    }
  }
  // Only a status set_team_attendance_tentative() would save: a value written
  // another way (set_team_setting) never fills a leave status or breaks the
  // run (fresh review).
  const tentativeStatus: string | null = TENTATIVE_STATUSES.includes(config.attendanceTentative)
    ? config.attendanceTentative
    : null;

  let mainNights = 0;
  let excluded = 0;
  let latestNewZoneId: number | null = null;
  // Keyed by player_id|raid_date rather than a plain array: attendance's
  // unique constraint is (team_id, player_id, raid_date), not report_id, so
  // two reports landing on the same calendar date would otherwise produce
  // two rows for the same conflict target in one upsert batch -- Postgres
  // rejects that ("ON CONFLICT DO UPDATE command cannot affect row a second
  // time"). A Map collapses same-date duplicates to one row (last report
  // processed wins), which is the same "one report per date" limitation
  // this table already has via toggleReportExcluded/setPlayerStatus.
  const rowsToUpsert = new Map<string, any>();
  // #1242: one lineup fetch per calendar date, not per report -- two reports
  // landing on the same date (rare, but the same case rowsToUpsert's own Map
  // is keyed against) would otherwise re-fetch it.
  const lineupByDate = new Map<string, { bosses: LineupBossRow[]; lineupPlayerIds: Map<string, Set<number>> }>();
  const playerIdByFirstName = uniqueFirstNameIndex(roster);
  const rosterNames = new Set(roster.map((p) => p.firstName));
  const logNames = new Map<string, { team_id: number; raid_date: string; character_name: string; report_id: string }>();

  // #1242: who was seen at which boss, per date, unioned across every report
  // on that date this run touches -- written once per date after the whole
  // report loop, rather than report by report. A raid night split across two
  // WCL reports (a relog, a disconnect) would otherwise have whichever
  // report is processed second silently erase the first one's real data for
  // any boss its own fight list doesn't mention: getReportParticipationByEncounter
  // only returns entries for encounters it actually saw a real fight for, so
  // merging (rather than replacing) is what keeps a boss neither report
  // touches this run untouched, instead of overwritten with an empty guess.
  const participationByDate = new Map<string, Map<string, Set<string>>>();
  const datesTouchedThisRun = new Set<string>();

  function mergeParticipation(date: string, byEncounter: Map<string, Set<string>>) {
    datesTouchedThisRun.add(date);
    if (!participationByDate.has(date)) participationByDate.set(date, new Map());
    const forDate = participationByDate.get(date)!;
    for (const [encounterId, names] of byEncounter) {
      if (!forDate.has(encounterId)) forDate.set(encounterId, new Set());
      for (const name of names) forDate.get(encounterId)!.add(name);
    }
  }

  // A date this team has never recorded any boss-by-boss "actual" for yet,
  // so a lineup added or edited after a report already synced still gets
  // caught up. Re-deriving this for every cached report on every run would
  // re-fetch a full season's WCL data for nothing the cache below already
  // exists to avoid -- this bounds the catch-up to once per date.
  const participationDateRows = await readAllRows((from, to) =>
    supabase.from('raid_night_participation').select('id, raid_date').eq('team_id', teamId).order('id').range(from, to)
  );
  const datesWithParticipation = new Set(participationDateRows.map((r: any) => r.raid_date));

  const sorted = [...reports].sort((a: any, b: any) => b.startTime - a.startTime);

  for (const report of sorted) {
    const date = formatReportDate(report.startTime);

    if (cachedReportIds.has(report.code)) {
      mainNights++;
      // #1242: this report's attendance status is trusted and not
      // recomputed (see the comment on cachedReportIds), but its per-boss
      // participation may genuinely never have been recorded, if a lineup
      // was set or edited after this report first synced. Catch that up
      // alone, without touching the status this report already has.
      if (!datesWithParticipation.has(date)) {
        if (!lineupByDate.has(date)) lineupByDate.set(date, await getNightLineup(supabase, teamId, date));
        const { bosses: nightBosses } = lineupByDate.get(date)!;
        if (nightBosses.length > 0) {
          const wclIds = new Set(
            nightBosses.map((b) => b.wclEncounterId).filter((id): id is number => typeof id === 'number')
          );
          const byEncounter = await getReportParticipationByEncounter(
            token,
            report.code,
            wclIds,
            new Set(nightBosses.map((b) => b.plan))
          );
          if (byEncounter) mergeParticipation(date, byEncounter);
        }
      }
      continue;
    }

    const kind = reportKinds.get(report.code);
    if (kind ? kind === 'alt' : isAltRun(report.title)) {
      excluded++;
      continue;
    }

    const zoneId = await getReportZone(token, report.code);

    // Classification, matching gs/Attendance.gs's refreshAttendanceCore:
    // raid-progression zones take priority; a tier-start filter with no
    // progression trusts every report the query already returned; with no
    // progression and no tier started (the window is the tier's since
    // #1269, so only before the first seasons row), fall back to comparing
    // against the most recent *new* report's zone (a non-persisted stand-in
    // for GAS's script-property-backed "current zone" heuristic).
    let isMain: boolean;
    if (validZoneIds.size > 0) {
      isMain = zoneId != null && validZoneIds.has(zoneId);
      // The report-level zone can come back as a M+ dungeon's zone instead
      // of the raid's when a night's log also has keys pushed in the same
      // continuous session -- a real raid boss kill in the log is a more
      // reliable signal than that single top-level field, so a
      // zone-mismatch gets one more check before being excluded.
      if (!isMain && validEncounterIds.size > 0) {
        const encounterIds = await getReportEncounterIds(token, report.code);
        isMain = [...encounterIds].some((id) => validEncounterIds.has(id));
      }
    } else if (startTimeMs) {
      isMain = true;
    } else {
      if (latestNewZoneId === null) latestNewZoneId = zoneId;
      isMain = zoneId === latestNewZoneId;
    }

    if (!isMain) {
      excluded++;
      continue;
    }

    mainNights++;
    const participants = await getReportParticipants(token, report.code);
    // Nothing is written this run, so the report stays new and the next run
    // tries again.
    if (participants === null) throw new Error(`Could not read who was in Warcraft Logs report ${report.code}`);

    if (!lineupByDate.has(date)) lineupByDate.set(date, await getNightLineup(supabase, teamId, date));
    const { bosses: nightBosses, lineupPlayerIds } = lineupByDate.get(date)!;
    const orderedBosses = orderedLineupBosses(nightBosses);
    const lineupExists = orderedBosses.length > 0;

    // Present-at-boss reference for a night with a lineup, present-at-first-
    // pull for one without (#1242) -- exactly one of these two is fetched,
    // never both, so a lineup night costs no extra WCL round trip over what
    // this already made.
    let firstPullParticipants: Set<string> | null = null;
    let perEncounterParticipants: Map<string, Set<string>> | null = null;
    if (lineupExists) {
      const wclIds = new Set(
        nightBosses.map((b) => b.wclEncounterId).filter((id): id is number => typeof id === 'number')
      );
      perEncounterParticipants = await getReportParticipationByEncounter(
        token,
        report.code,
        wclIds,
        new Set(nightBosses.map((b) => b.plan))
      );
      if (perEncounterParticipants) mergeParticipation(date, perEncounterParticipants);
    } else {
      // null (not an empty set) means detection failed/found no real pulls --
      // fail open to the normal Present/WCL path rather than flagging anyone,
      // same "don't let a detection gap silently penalize someone" principle
      // as computeSeasonAttendancePct's treatment of an unset status.
      firstPullParticipants = await getFirstPullParticipants(token, report.code, validEncounterIds);
    }

    for (const player of roster) {
      if (officerLocked.has(`${date}|${player.playerId}`)) continue;

      const base = {
        team_id: teamId,
        player_id: player.playerId,
        raid_date: date,
        report_id: report.code,
        report_title: report.title,
        report_excluded: excludedDates.has(date)
      };

      const key = `${player.playerId}|${date}`;
      if (participants.has(player.firstName)) {
        if (lineupExists && perEncounterParticipants === null) {
          // The per-boss fetch itself failed -- fail open exactly like the
          // no-lineup path does on a detection gap, rather than reading "no
          // data" as "absent from every boss" and flagging the whole roster.
          rowsToUpsert.set(key, { ...base, status: 'Present', source: 'WCL' });
        } else if (lineupExists) {
          const firstAssigned = firstAssignedWclEncounter(orderedBosses, lineupPlayerIds, player.playerId);
          const presentAtAssigned =
            firstAssigned !== null && (perEncounterParticipants.get(firstAssigned)?.has(player.firstName) ?? false);
          const decided = decideLineupStatus(firstAssigned, presentAtAssigned);
          rowsToUpsert.set(key, { ...base, status: decided.status, source: decided.source });
        } else {
          const missedFirstPull = firstPullParticipants !== null && !firstPullParticipants.has(player.firstName);
          if (missedFirstPull) {
            // Flagged, not classified -- the sync doesn't know whether this
            // was Late (with notice) or Late (no notice), only that they
            // weren't there for the first pull but were present later. Status
            // stays unset for an officer to fill in via the grid.
            rowsToUpsert.set(key, { ...base, status: null, source: 'WCL (Late?)' });
          } else {
            rowsToUpsert.set(key, { ...base, status: 'Present', source: 'WCL' });
          }
        }
      } else if (player.isBench) {
        rowsToUpsert.set(key, { ...base, status: 'Bench', source: 'Auto (Bench)' });
      } else if (player.joinDate && date < player.joinDate) {
        rowsToUpsert.set(key, { ...base, status: 'Not on Roster', source: 'WCL' });
      } else {
        // #1845: on the roster, not in the log, no status. Saved blank under
        // its own source so it reads as needing a look, the way Late? does,
        // until an officer picks Bench, Excused, No Show or the rest.
        rowsToUpsert.set(key, { ...base, status: null, source: 'WCL (Absent?)' });
      }

      // Leave before the RSVP: a raider on leave is on leave, whatever they
      // answered for the night.
      const row = rowsToUpsert.get(key);
      const withLeave = applyLeave(row, date, player.leave);
      const withRsvp = applyRsvp(withLeave, rsvpByKey.get(key), tentativeStatus);
      if (withRsvp !== row) rowsToUpsert.set(key, { ...row, ...withRsvp });
    }

    // #1845: in the log, matching nobody on the roster -- a pug, a guest, an
    // alt. Listed for an officer; never holds back the commit (Kat,
    // 2026-11-16).
    for (const name of participants) {
      if (!rosterNames.has(name)) {
        logNames.set(`${date}|${name}`, {
          team_id: teamId,
          raid_date: date,
          character_name: name,
          report_id: report.code
        });
      }
    }
  }

  // #1242: the actual record next to raid_night_lineups' plan, one date and
  // boss at a time -- only for a (date, boss) pair some report processed
  // this run actually reported on (mergeParticipation only adds keys for
  // encounters a report's own fight list mentions), so a boss neither this
  // run's reports nor an already-recorded prior run touched is left alone
  // rather than overwritten with an empty guess. Best-effort: this table
  // documents itself as sync-derived, not authoritative (raid_night_participation's
  // own comment), so one boss's write failing is logged and skipped rather
  // than discarding every attendance row this whole run already computed.
  for (const date of datesTouchedThisRun) {
    const { bosses: nightBosses } = lineupByDate.get(date) ?? { bosses: [] as LineupBossRow[] };
    // Keys already name a half this night has (see
    // getReportParticipationByEncounter).
    const localBoss = new Map(nightBosses.map((b) => [halfKey(b.plan, b.wclEncounterId), b] as const));
    const forDate = participationByDate.get(date) ?? new Map<string, Set<string>>();
    for (const [key, names] of forDate) {
      const boss = localBoss.get(key);
      if (boss === undefined) continue;
      const encounterId = boss.encounterId;
      const playerIds = [...names]
        .map((name) => playerIdByFirstName.get(name))
        .filter((id): id is number => typeof id === 'number');
      const { error: participationError } = await supabase.rpc('record_raid_night_participation', {
        p_team_id: teamId,
        p_raid_date: date,
        p_encounter_id: encounterId,
        p_player_ids: playerIds,
        p_plan: boss.plan
      });
      if (participationError) {
        console.error('record_raid_night_participation failed:', date, encounterId, participationError.message);
      }
    }
  }

  // Names first: once the attendance rows land, the report counts as done
  // and is never read again, so a failed names write must come before them.
  if (logNames.size > 0) {
    const { error: namesError } = await supabase
      .from('attendance_log_names')
      .upsert([...logNames.values()], { onConflict: 'team_id,raid_date,character_name', ignoreDuplicates: true });
    if (namesError) throw new Error(namesError.message);
  }

  if (rowsToUpsert.size > 0) {
    const { error: upsertError } = await supabase
      .from('attendance')
      .upsert([...rowsToUpsert.values()], { onConflict: 'team_id,player_id,raid_date' });
    if (upsertError) throw new Error(upsertError.message);
  }

  return { success: true, mainNights, excluded };
}

// Ported from #264: officer-triggered fetch of each roster DPS player's
// *previous* season heroic/mythic character-page performance, written to
// player_wcl_season_perf as the baseline heroic priority reads before the
// current season has enough of its own report data (see refreshPerformance
// above for that ongoing-season path).
//
// Queries each character directly (characterData.character(name, serverSlug,
// serverRegion)) rather than guildData.guild(id).members() -- confirmed live
// that guild-membership silently misses real roster players who are
// currently tagged to a different guild on WCL's side (e.g. a large parent/
// community guild rather than the specific raid-team guild stored in
// teams.wcl_guild_id). A direct character lookup doesn't care what guild WCL
// thinks someone is in.
//
// No `difficulty` argument on zoneRankings -- confirmed live that omitting
// it resolves to whichever difficulty the character actually has the
// highest data for that zone (mythic if they have any mythic kills logged,
// heroic otherwise), matching the character page's own "Highest Difficulty"
// filter exactly.
function realmToServerSlug(realm: string): string {
  const r = String(realm).trim();
  // An apostrophe is just dropped, not hyphenated (e.g. Mal'Ganis -> malganis
  // -- confirmed live; a uniform "punctuation becomes a hyphen" rule gets
  // this one wrong, returning no character at all).
  if (r.indexOf("'") !== -1) {
    return r.replace(/'/g, '').toLowerCase();
  }
  return r
    .replace(/([a-z])([A-Z])/g, '$1-$2') // EarthenRing -> Earthen-Ring
    .replace(/([a-zA-Z])(\d)/g, '$1-$2') // Area52 -> Area-52
    .replace(/\s+/g, '-') // Area 52 / Argent Dawn -> hyphenated
    .toLowerCase();
}

// Batched via GraphQL aliases (confirmed live) rather than one request per
// character -- keeps this to a handful of round trips for a normal-sized
// roster instead of one per player.
const CHARACTERS_PER_QUERY = 10;

async function fetchSeasonPerf(teamId: number, season: string, zoneId: number, supabase: SupabaseClient<any>) {
  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('id, name_realm, classes_specs(role)')
    .eq('team_id', teamId)
    .is('archived_at', null);
  if (playersError) throw new Error(playersError.message);

  // Tanks/healers are excluded from WCL-derived performance everywhere else
  // in this app (refreshPerformance's classRoleToScoringRole skip) -- their
  // Performance score is always officer-set manually, never WCL-sourced.
  const roster: Array<{ playerId: number; displayName: string; firstName: string; serverSlug: string }> = [];
  for (const p of players || []) {
    const classSpec = Array.isArray(p.classes_specs) ? p.classes_specs[0] : p.classes_specs;
    const role = classSpec?.role;
    if (role !== 'Melee' && role !== 'Ranged') continue;
    const parts = String(p.name_realm).split('-');
    const displayName = (parts[0] || '').trim();
    const realm = parts.slice(1).join('-').trim();
    if (!displayName || !realm) continue;
    roster.push({ playerId: p.id, displayName, firstName: displayName, serverSlug: realmToServerSlug(realm) });
  }
  if (roster.length === 0) {
    return { success: true, updated: 0, noData: 0, players: [] };
  }

  const token = await getAccessToken();
  if (!token) throw new Error('Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.');

  const matched: Array<{ playerId: number; name: string; bestPerfAvg: number; medianPerfAvg: number }> = [];
  let noData = 0;

  for (let i = 0; i < roster.length; i += CHARACTERS_PER_QUERY) {
    const chunk = roster.slice(i, i + CHARACTERS_PER_QUERY);
    const aliasedFields = chunk
      .map(
        (p, j) =>
          `p${j}: character(name: ${JSON.stringify(p.firstName)}, serverSlug: ${JSON.stringify(p.serverSlug)}, serverRegion: "US") { zoneRankings(zoneID: ${gqlInt(zoneId)}, metric: dps) }`
      )
      .join('\n');
    const query = `query { characterData { ${aliasedFields} } }`;
    const result = await wclQuery(token, query);
    const characterData = result?.data?.characterData || {};

    chunk.forEach((p, j) => {
      const bestPerfAvg = characterData[`p${j}`]?.zoneRankings?.bestPerformanceAverage;
      if (bestPerfAvg == null) {
        noData++;
        return;
      }
      matched.push({
        playerId: p.playerId,
        name: p.displayName,
        bestPerfAvg,
        medianPerfAvg: characterData[`p${j}`]?.zoneRankings?.medianPerformanceAverage ?? bestPerfAvg
      });
    });
  }

  if (matched.length > 0) {
    const rows = matched.map((m) => ({
      player_id: m.playerId,
      team_id: teamId,
      season,
      best_perf_avg: m.bestPerfAvg,
      median_perf_avg: m.medianPerfAvg,
      fetched_at: new Date().toISOString()
    }));
    const { error: upsertError } = await supabase
      .from('player_wcl_season_perf')
      .upsert(rows, { onConflict: 'player_id,season' });
    if (upsertError) throw new Error(upsertError.message);
  }

  return {
    success: true,
    updated: matched.length,
    noData,
    players: matched.map((m) => ({
      playerId: m.playerId,
      name: m.name,
      bestPerfAvg: m.bestPerfAvg,
      medianPerfAvg: m.medianPerfAvg
    }))
  };
}

// ── Entry point ──────────────────────────────────────────────────────────

// The caller's client; and for the hourly run (#1845) the service-role
// client and the platform (fetch, env), which tests/edge/ script.
export type Deps = {
  supabase(authHeader: string): SupabaseClient<any>;
  service?(): SupabaseClient<any>;
  cronSecret?: string;
  io?: Io;
};

export type TeamRun = {
  started_at: string;
  finished_at: string;
  main_nights: number;
  excluded: number;
  waiting: number | null;
  committed: number | null;
  error: string | null;
};

// #1845: the hourly run. Every team with a Warcraft Logs guild, one after
// another, the same refresh the officer's button runs. Then, only when
// nothing this season needs an officer's look, the same commit the button
// runs. Each team's outcome lands on team_settings.attendance_sync_last_run,
// so a broken schedule shows (#1174's shape). One team failing does not
// stop the next.
export async function runScheduled(supabase: SupabaseClient<any>, io: Io): Promise<Record<number, TeamRun>> {
  const { data: teams, error: teamsError } = await supabase
    .from('teams')
    .select('id, wcl_guild_id')
    .not('wcl_guild_id', 'is', null)
    .is('archived_at', null)
    .order('id');
  if (teamsError) throw new Error(teamsError.message);

  // A thrown sign-in (network, a bad reply) is recorded on every team the
  // same way a refused one is, rather than skipping the records.
  const token = await getAccessToken(io).catch((err) => {
    console.error('wcl-sync: WCL sign-in failed:', err);
    return null;
  });
  const runs: Record<number, TeamRun> = {};
  for (const team of (teams || []) as Array<{ id: number; wcl_guild_id: number }>) {
    const run: TeamRun = {
      started_at: new Date().toISOString(),
      finished_at: '',
      main_nights: 0,
      excluded: 0,
      waiting: null,
      committed: null,
      error: null
    };
    try {
      if (!token) throw new Error('Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.');
      const result = await refreshAttendance(token, team.wcl_guild_id, team.id, supabase);
      run.main_nights = result.mainNights;
      run.excluded = result.excluded;
      const { data: waiting, error: waitingError } = await supabase.rpc('attendance_items_waiting', {
        p_team_id: team.id
      });
      if (waitingError) throw new Error(waitingError.message);
      run.waiting = waiting as number;
      if (run.waiting === 0) {
        const { data: committed, error: commitError } = await supabase.rpc('commit_attendance_scores', {
          p_team_id: team.id
        });
        if (commitError) throw new Error(commitError.message);
        run.committed = (committed as { committed: number }).committed;
      }
    } catch (err) {
      console.error('wcl-sync scheduled run failed for team', team.id, err);
      run.error = err instanceof Error ? err.message : String(err);
    }
    // #1847: the officer channel hears about each new night's items. A post
    // that fails is tried again next hour and never fails the run.
    if (!run.error) {
      await postAttendanceProblems(supabase, io, team.id, new Date()).catch((err) =>
        console.error('wcl-sync: officer post failed for team', team.id, err)
      );
    }
    run.finished_at = new Date().toISOString();
    const { error: recordError } = await supabase
      .from('team_settings')
      .update({ attendance_sync_last_run: run })
      .eq('team_id', team.id);
    if (recordError) console.error('wcl-sync: could not record the run for team', team.id, recordError.message);
    runs[team.id] = run;
  }
  return runs;
}

// ── Recommended setup (#1935) ────────────────────────────────────────────

// WCL refuses page 21 ("The maximum page value supported by the API is 20"),
// so 1,000 kills is the most a boss can count. About 1.3 points a page.
const SETUP_PAGES = 20;
const SETUP_ROLES = [
  ['tanks', 'Tank'],
  ['healers', 'Heal'],
  ['melee', 'Melee'],
  ['ranged', 'Ranged']
] as const;
export type SetupRow = { encounter_id: number; role: string; raiders: number; kills: number };

// How many kills brought each number of each role, from fightRankings'
// entries (each carries its own tanks, healers, melee and ranged counts). An
// entry without a count for a role is left out of that role only.
export function tallySetups(encounterId: number, rankings: any[]): SetupRow[] {
  const rows: SetupRow[] = [];
  for (const [field, role] of SETUP_ROLES) {
    const counts = new Map<number, number>();
    for (const r of rankings) {
      const n = r?.[field];
      if (Number.isInteger(n) && n >= 0 && n <= 40) counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    for (const [raiders, kills] of [...counts].sort((a, b) => a[0] - b[0])) {
      rows.push({ encounter_id: encounterId, role, raiders, kills });
    }
  }
  return rows;
}

// The daily run: for each boss of the current season, the 1,000 fastest
// public Mythic kills (Kat, 2026-11-30: fastest, Mythic only). A boss's rows
// are replaced only when WCL returned kills for it, so a bad day keeps
// yesterday's. Returns each boss's kill count, or its error.
export async function runBossSetups(supabase: SupabaseClient<any>, io: Io): Promise<Record<number, number | string>> {
  const { data: season, error: seasonError } = await supabase.rpc('current_season');
  if (seasonError) throw new Error(seasonError.message);
  if (!season) return {};
  const { data: bosses, error: bossError } = await supabase
    .from('raid_encounters')
    .select('id, wcl_encounter_id, raid_zones!inner(season)')
    .eq('raid_zones.season', season)
    .order('sort_index');
  if (bossError) throw new Error(bossError.message);

  const token = await getAccessToken(io);
  if (!token) throw new Error('Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.');

  const result: Record<number, number | string> = {};
  for (const boss of (bosses ?? []) as { id: number; wcl_encounter_id: number }[]) {
    try {
      const rankings: any[] = [];
      for (let page = 1; page <= SETUP_PAGES; page++) {
        const data = await wclQuery(
          token,
          `query { worldData { encounter(id: ${gqlInt(boss.wcl_encounter_id)}) { fightRankings(difficulty: ${MYTHIC_DIFF}, metric: speed, page: ${page}) } } }`
        );
        const ranked = data?.data?.worldData?.encounter?.fightRankings;
        if (!ranked || ranked.error) throw new Error(ranked?.error ?? 'No answer from Warcraft Logs');
        rankings.push(...(ranked.rankings ?? []));
        if (!ranked.hasMorePages) break;
      }
      if (!rankings.length) {
        result[boss.id] = 0;
        continue;
      }
      // One call, one transaction: a failed insert keeps the old rows.
      const { error: replaceError } = await supabase.rpc('replace_boss_setups', {
        p_encounter_id: boss.id,
        p_rows: tallySetups(boss.id, rankings).map(({ role, raiders, kills }) => ({ role, raiders, kills }))
      });
      if (replaceError) throw new Error(replaceError.message);
      result[boss.id] = rankings.length;
    } catch (err) {
      console.error('wcl-sync: boss setups failed for encounter', boss.id, err);
      result[boss.id] = err instanceof Error ? err.message : String(err);
    }
  }
  return result;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  // The hourly job (#1845): the secret header the gear sync's job uses,
  // WCL_SYNC_SECRET, read in deps.ts.
  const cronHeader = req.headers.get('x-cron-secret');
  if (cronHeader) {
    if (!deps.cronSecret || cronHeader !== deps.cronSecret || !deps.service) {
      return jsonResponse({ success: false, error: 'Not authorized' }, 401);
    }
    try {
      const io = deps.io ?? platformIo;
      // The daily job (#1935) says which it is in its body; the hourly one
      // sends {}.
      const body = await req.json().catch(() => ({}));
      if (body?.job === 'bossSetups') {
        const bosses = await measure('daily boss setups', () => runBossSetups(deps.service(), io), io);
        return jsonResponse({ success: true, bosses });
      }
      const runs = await measure('hourly attendance, every team', () => runScheduled(deps.service(), io), io);
      return jsonResponse({ success: true, teams: runs });
    } catch (err) {
      console.error('wcl-sync scheduled run error:', err);
      return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' }, 500);
    }
  }

  // Every response is HTTP 200 with a { success, error } body, matching the
  // GAS jsonpResponse convention this replaces -- callers check `.success`/
  // `.error` themselves rather than unpacking supabase-js's FunctionsHttpError
  // (which requires reading error.context separately to get this same body).
  try {
    // The whole body is validated before the gate (#1013): a zoneId or
    // teamId is a positive integer or the request is refused, so nothing
    // below interpolates text it did not choose.
    const parsed = parseRequest(await req.json());
    if (parsed.ok === false) {
      return jsonResponse({ success: false, error: parsed.error });
    }
    const { action, teamId, zoneId, season, scoringMetric } = parsed.request;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ success: false, error: 'Not signed in' });
    }

    // The caller's own JWT rather than the service role, so RLS and
    // has_team_permission resolve exactly as they would for a direct
    // frontend call -- see the file header comment for why. Built in
    // deps.ts. Attendance from logs is the grid's "Attendance and bench";
    // everything else here is scoring or the season tab's lookups, "Import
    // loot, edit priority and scoring" (#1646).
    const supabase = deps.supabase(authHeader);

    const [{ data: allowed }, { data: isSiteAdmin }] = await Promise.all([
      supabase.rpc('has_team_permission', {
        p_team_id: teamId,
        p_permission: action === 'refreshAttendance' ? 'attendance' : 'manage_loot'
      }),
      supabase.rpc('is_site_admin')
    ]);
    const authorized = allowed === true || isSiteAdmin === true;
    if (!authorized) {
      return jsonResponse({ success: false, error: 'Not authorized' });
    }

    if (action === 'getZoneEncounters') {
      const result = await getZoneEncounters(zoneId);
      return jsonResponse(result);
    }

    if (action === 'fetchProgression') {
      const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('wcl_guild_id')
        .eq('id', teamId)
        .maybeSingle();
      if (teamError) return jsonResponse({ success: false, error: teamError.message });
      if (!team?.wcl_guild_id) {
        return jsonResponse({ success: false, error: 'No WCL guild ID configured for this team' });
      }
      const result = await measure(`fetchProgression team ${teamId}`, () =>
        fetchProgression(zoneId, team.wcl_guild_id)
      );
      return jsonResponse(result);
    }

    if (action === 'refreshPerformance') {
      const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('wcl_guild_id')
        .eq('id', teamId)
        .maybeSingle();
      if (teamError) return jsonResponse({ success: false, error: teamError.message });
      if (!team?.wcl_guild_id) {
        return jsonResponse({ success: false, error: 'No WCL guild ID configured for this team' });
      }
      const token = await getAccessToken();
      if (!token)
        return jsonResponse({
          success: false,
          error: 'Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.'
        });
      const result = await measured(
        `refreshPerformance team ${teamId}`,
        (q) => wclQuery(token, q),
        () => refreshPerformance(token, team.wcl_guild_id, teamId, supabase, scoringMetric)
      );
      return jsonResponse(result);
    }

    if (action === 'refreshAttendance') {
      const { data: team, error: teamError } = await supabase
        .from('teams')
        .select('wcl_guild_id')
        .eq('id', teamId)
        .maybeSingle();
      if (teamError) return jsonResponse({ success: false, error: teamError.message });
      if (!team?.wcl_guild_id) {
        return jsonResponse({ success: false, error: 'No WCL guild ID configured for this team' });
      }
      const token = await getAccessToken(deps.io);
      if (!token)
        return jsonResponse({
          success: false,
          error: 'Failed to get WCL access token. Check WCL_CLIENT_ID/WCL_CLIENT_SECRET.'
        });
      const result = await refreshAttendance(token, team.wcl_guild_id, teamId, supabase);
      return jsonResponse(result);
    }

    if (action === 'fetchSeasonPerf') {
      // No wcl_guild_id lookup here -- unlike every other action in this
      // file, fetchSeasonPerf queries each character directly rather than
      // through guild membership, so it has no guild-ID dependency at all.
      const result = await measure(`fetchSeasonPerf team ${teamId}`, () =>
        fetchSeasonPerf(teamId, season, zoneId, supabase)
      );
      return jsonResponse(result);
    }

    return jsonResponse({ success: false, error: 'Unknown action: ' + action });
  } catch (err) {
    console.error('wcl-sync error:', err);
    return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' });
  }
}
