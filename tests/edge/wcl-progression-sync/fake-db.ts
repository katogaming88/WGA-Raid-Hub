// The injected database of wcl-progression-sync (#932): an in-memory
// ProgressDb with a call log, so a test can assert what was written and
// that nothing was written before a refusal.
import type {
  FightRow,
  KillRow,
  ProgressDb,
  ReportRow,
  SeasonZone,
  TeamRow
} from '../../../supabase/functions/wcl-progression-sync/handler.ts';

export type FakeDbState = {
  teams?: TeamRow[];
  // The tier current_season() answers with; MID2 unless a test says otherwise.
  currentSeason?: string | null;
  // That tier's seasons.starts_at; 2026-08-11 unless a test says otherwise.
  seasonStart?: string | null;
  // The season's raids (#1531); unless a test says otherwise, one raid whose
  // bosses are Warcraft Logs' 3001 and 3002, raid_encounters 500 and 501.
  seasonZones?: SeasonZone[];
};

export const ONE_SEASON_RAID: SeasonZone[] = [
  {
    encounters: [
      { id: 500, wcl_encounter_id: 3001 },
      { id: 501, wcl_encounter_id: 3002 }
    ]
  }
];

export type DbCall = { method: keyof ProgressDb; args: unknown[] };

export type FakeDb = ProgressDb & { calls: DbCall[] };

export function fakeDb(state: FakeDbState = {}): FakeDb {
  const calls: DbCall[] = [];
  const record = (method: keyof ProgressDb, ...args: unknown[]) => calls.push({ method, args });
  return {
    calls,
    teams() {
      record('teams');
      return Promise.resolve(state.teams ?? []);
    },
    currentSeason() {
      record('currentSeason');
      const code = state.currentSeason === undefined ? 'MID2' : state.currentSeason;
      const startsAt = state.seasonStart === undefined ? '2026-08-11' : state.seasonStart;
      return Promise.resolve(code === null ? null : { code, startsAt });
    },
    seasonZones(code: string) {
      record('seasonZones', code);
      return Promise.resolve(state.seasonZones ?? ONE_SEASON_RAID);
    },
    upsertReports(rows: ReportRow[]) {
      record('upsertReports', rows);
      return Promise.resolve();
    },
    markMissingReports(teamId: number, from: string | null, seen: string[]) {
      record('markMissingReports', teamId, from, seen);
      return Promise.resolve();
    },
    upsertFights(rows: FightRow[]) {
      record('upsertFights', rows);
      return Promise.resolve();
    },
    rebuildProgress(teamId: number) {
      record('rebuildProgress', teamId);
      return Promise.resolve();
    },
    insertKills(rows: KillRow[]) {
      record('insertKills', rows);
      return Promise.resolve();
    }
  };
}
