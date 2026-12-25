// dm.ts's reads and writes: discord_dm_checks, as the service role (#1889).
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { DmChecks } from './dm.ts';

export const dmChecks = (db: () => SupabaseClient<any>): DmChecks => ({
  async canDm(discordId) {
    const { data, error } = await db()
      .from('discord_dm_checks')
      .select('can_dm')
      .eq('discord_id', discordId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as { can_dm: boolean } | null)?.can_dm ?? null;
  },
  async saveDm(discordId, canDm) {
    const { error } = await db()
      .from('discord_dm_checks')
      .upsert({ discord_id: discordId, can_dm: canDm, checked_at: new Date().toISOString() });
    // The message itself went out or was refused either way.
    if (error) console.error('direct message: the check was not saved: ' + error.message);
  }
});
