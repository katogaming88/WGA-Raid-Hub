// The production side of handler.ts's Deps (#932): supabase-js over the
// service role, the platform fetch, Deno.env. This is the only module here
// that reaches a network or an environment, so it is the one thing
// tests/edge/ cannot cover and the rehearsal against the local stack does
// (docs/supabase-local-dev-setup.md, section 11).
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Deps, ProgressDb, SeasonZone, TeamRow } from './handler.ts';

export function supabaseDb(): ProgressDb {
  // Service role: this writes progress for every team at once, which no
  // per-team RLS policy grants to an unauthenticated caller (see handler.ts).
  let service: SupabaseClient<any> | undefined;
  const db = () => {
    if (!service) {
      service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    }
    return service;
  };
  const tierStart = async (code: string) => {
    const { data, error } = await db().from('seasons').select('starts_at').eq('code', code).maybeSingle();
    if (error) throw new Error(error.message);
    return ((data as { starts_at: string } | null)?.starts_at as string) ?? null;
  };

  return {
    async teams() {
      const { data, error } = await db().from('teams').select('id, wcl_guild_id').not('wcl_guild_id', 'is', null);
      if (error) throw new Error(error.message);
      return (data || []) as TeamRow[];
    },
    async currentSeason() {
      const { data: code, error } = await db().rpc('current_season');
      if (error) throw new Error(error.message);
      if (!code) return null;
      return { code: code as string, startsAt: await tierStart(code as string) };
    },
    async seasonZones(code) {
      const { data, error } = await db()
        .from('raid_zones')
        .select('raid_encounters(id, wcl_encounter_id)')
        .eq('season', code);
      if (error) throw new Error(error.message);
      return ((data || []) as Array<{ raid_encounters: SeasonZone['encounters'] | null }>).map((z) => ({
        encounters: z.raid_encounters ?? []
      }));
    },
    async upsertReports(rows) {
      // Sets only the columns sent, so an officer's kind_override stands.
      const { error } = await db().from('team_raid_reports').upsert(rows, { onConflict: 'team_id,report_code' });
      if (error) throw new Error(error.message);
    },
    async markMissingReports(teamId, from, seen) {
      // Report codes are Warcraft Logs' own letters and digits, so the list
      // needs no quoting. ponytail: the codes ride in the URL, about 17 bytes
      // each, and the local gateway refuses one past about 470 codes (414).
      // Teams read about 40 a tier; a team past a few hundred wants an rpc
      // taking the codes in the body instead.
      let query = db()
        .from('team_raid_reports')
        .update({ missing_since: new Date().toISOString() })
        .eq('team_id', teamId)
        .is('missing_since', null)
        .not('report_code', 'in', `(${seen.join(',')})`);
      if (from !== null) query = query.gte('started_at', from);
      const { error } = await query;
      if (error) throw new Error(error.message);
    },
    async upsertFights(rows) {
      const { error } = await db()
        .from('team_raid_fights')
        .upsert(rows, { onConflict: 'team_id,report_code,fight_id' });
      if (error) throw new Error(error.message);
    },
    async rebuildProgress(teamId) {
      const { error } = await db().rpc('rebuild_team_raid_progress', { p_team_id: teamId });
      if (error) throw new Error(error.message);
    },
    async insertKills(rows) {
      const { error } = await db()
        .from('team_raid_kills')
        .upsert(rows, { onConflict: 'team_id,report_code,fight_id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
  };
}

export function productionDeps(): Deps {
  return { fetch: globalThis.fetch, env: Deno.env, db: supabaseDb() };
}
