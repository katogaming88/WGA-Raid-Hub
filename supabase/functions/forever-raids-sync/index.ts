// forever-raids-sync (#2002): the daily WoW: Forever raid list sync, called by
// pg_cron with the x-cron-secret header. handler.ts holds the work.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handle } from './handler.ts';

Deno.serve((req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return handle(req, {
    env: Deno.env,
    fetch: (input, init) => fetch(input, init),
    save: async (raids) => {
      const { error } = await admin.from('forever_raids').upsert(raids, { onConflict: 'id' });
      return { error };
    }
  });
});
