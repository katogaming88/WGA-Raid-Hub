// The production side of handler.ts's Deps (#1006): supabase-js over the
// caller's session and the service role, the platform fetch, Deno.env. This
// is the only module here that reaches a network or an environment, so it is
// the one thing tests/edge/ cannot cover and the rehearsal against the local
// stack does (docs/supabase-local-dev-setup.md, section 11).
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Deps, SaleDb, SaleRow } from './handler.ts';

const SALE_COLUMNS =
  'id, team_id, finder_name, item_name, track, upgrade_rank, status, sale_price, ah_fee, guild_cut, finder_payout, payout_donated';

export function supabaseDb(): SaleDb {
  // The caller's own JWT forwarded, so my_guild_permission_team_ids(),
  // is_site_admin(), the row read and resolve_boe_finder_discord_id() resolve
  // auth.uid() exactly as they would for a direct frontend call. One client
  // per header for the request.
  const callers = new Map<string, SupabaseClient<any>>();
  const caller = (authHeader: string) => {
    let client = callers.get(authHeader);
    if (!client) {
      client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } }
      });
      callers.set(authHeader, client);
    }
    return client;
  };

  // Service role for the manager list and the guild's channel: guild_grants
  // and guild_discord_posts have no authenticated read that would do, so a
  // manager holding only the grant would read an empty list and the closing
  // line would name nobody. The row is
  // read as the caller (#1647, CodeRabbit), so another guild's find reads as
  // no find at all. The finder
  // used to need it too, for the same shape of reason; that walk now happens
  // inside resolve_boe_finder_discord_id, which is security definer and does
  // it on the caller's behalf (#918), and which is also what lets a BoE
  // manager holding no officer role anywhere read the rows behind it.
  let service: SupabaseClient<any> | undefined;
  const db = () => {
    if (!service) {
      service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    }
    return service;
  };

  return {
    async getUser(authHeader) {
      const {
        data: { user }
      } = await caller(authHeader).auth.getUser();
      return user ? { id: user.id } : null;
    },
    async recordBoeTeamIds(authHeader) {
      const { data } = await caller(authHeader).rpc('my_guild_permission_team_ids', { p_permission: 'record_boe' });
      return Array.isArray(data) ? data : [];
    },
    async isSiteAdmin(authHeader) {
      const { data } = await caller(authHeader).rpc('is_site_admin');
      return data === true;
    },
    async readSale(authHeader, id) {
      const { data, error } = await caller(authHeader)
        .from('boe_items')
        .select(SALE_COLUMNS + ', teams(guild_id)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const { teams, ...row } = data as unknown as Omit<SaleRow, 'guild_id'> & { teams: { guild_id: number } };
      return { ...row, guild_id: teams.guild_id };
    },
    async resolveFinderDiscordId(authHeader, id) {
      const { data } = await caller(authHeader).rpc('resolve_boe_finder_discord_id', { p_boe_id: id });
      return data || null;
    },
    async managerDiscordIds(guildId) {
      // A grant that is not yet active still carries a discord_id, so the
      // mention works before that person has ever signed in.
      const { data } = await db()
        .from('guild_grants')
        .select('people!inner(discord_id)')
        .eq('grant_type', 'boe_manager')
        .eq('guild_id', guildId)
        .not('people.discord_id', 'is', null);
      return ((data ?? []) as unknown as { people: { discord_id: string } }[]).map((m) => m.people.discord_id);
    },
    async soldChannel(guildId) {
      const { data, error } = await db()
        .from('guild_discord_posts')
        .select('server_id, channel_id')
        .eq('guild_id', guildId)
        .eq('kind', 'boe_sold')
        .maybeSingle();
      if (error) throw new Error(error.message);
      const row = data as { server_id: string; channel_id: string } | null;
      return row ? { serverId: row.server_id, channelId: row.channel_id } : null;
    }
  };
}

export function productionDeps(): Deps {
  return { fetch: globalThis.fetch, env: Deno.env, db: supabaseDb() };
}
