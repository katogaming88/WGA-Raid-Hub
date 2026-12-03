// The production side of sync: supabase-js on the service role behind the
// SyncDb interface handler.ts reads through (#1006). The only module that
// imports supabase-js. All five database functions are granted to the service
// role only.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Access, Deps, SyncDb } from './handler.ts';

function supabaseDb(): SyncDb {
  let service: SupabaseClient<any> | undefined;
  const db = () => {
    if (!service) {
      service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    }
    return service;
  };
  return {
    async redeem(code, verifier) {
      const { data, error } = await db().rpc('redeem_sync_link_code', { p_code: code, p_verifier: verifier });
      if (error) throw new Error(error.message);
      return data as { key?: string; error?: string };
    },
    async access(key) {
      const { data, error } = await db().rpc('sync_device_access', { p_key: key });
      if (error) throw new Error(error.message);
      return (data as Access | null) ?? null;
    },
    async upload(personId, data) {
      const { data: result, error } = await db().rpc('upload_game_data', { p_person_id: personId, p_data: data });
      if (error) throw new Error(error.message);
      return result;
    },
    async exportFor(personId, teamId) {
      const { data, error } = await db().rpc('sync_export', { p_person_id: personId, p_team_id: teamId });
      // sync_export() and the export it runs both raise exactly "Not authorized" for a refusal.
      if (error?.message === 'Not authorized') return null;
      if (error) throw new Error(error.message);
      return data;
    },
    async loot(personId, teamId, rows) {
      const { data, error } = await db().rpc('sync_upload_loot', {
        p_person_id: personId,
        p_team_id: teamId,
        p_rows: rows
      });
      // sync_upload_loot() and upload_rclc_loot() both raise exactly "Not authorized" for a refusal.
      if (error?.message === 'Not authorized') return null;
      if (error) throw new Error(error.message);
      return data;
    }
  };
}

export function productionDeps(): Deps {
  return { db: supabaseDb() };
}
