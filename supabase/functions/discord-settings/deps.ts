// The production side of discord-settings: supabase-js behind the named
// SettingsDb interface handler.ts reads through (#1006). The only module that
// imports supabase-js.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Deps, SettingsDb } from './handler.ts';
import type { FindTicketDb } from './find-ticket.ts';
import type { GuildPostsDb, GuildSettings } from './guild-posts.ts';
import { type MembershipDb, serversFor, type TeamServer } from './membership.ts';
import { serversOf, type TeamServerRow } from './connect.ts';

function supabaseDb(): SettingsDb {
  // The caller's own token answers who they are and whether they may see the
  // team's Discord settings. The service role reads their person row and
  // writes discord_server_access, which nothing else can.
  const caller = (authHeader: string) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });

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
    async teamServer(authHeader, teamId) {
      const { data, error } = await caller(authHeader).rpc('team_discord_settings', { p_team_id: teamId });
      if (error) {
        if (/Not authorized|Not signed in/.test(error.message)) return 'forbidden';
        throw new Error(error.message);
      }
      return { serverId: (data as { server_id: string | null } | null)?.server_id ?? null };
    },
    async person(userId) {
      const { data, error } = await db()
        .from('people')
        .select('id, discord_id')
        .eq('auth_user_id', userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const row = data as { id: number; discord_id: string | null } | null;
      return row ? { id: row.id, discordId: row.discord_id } : null;
    },
    async recordAccess(personId, serverIds) {
      const now = new Date().toISOString();
      const { error } = await db()
        .from('discord_server_access')
        .upsert(serverIds.map((id) => ({ person_id: personId, server_id: id, verified_at: now })));
      if (error) throw new Error(error.message);
    },
    async guildServers(teamId) {
      const own = await db().from('teams').select('guild_id').eq('id', teamId).single();
      if (own.error) throw new Error(own.error.message);
      const { data, error } = await db()
        .from('teams')
        .select('name, unlisted, team_discord_config!inner(guild_id)')
        .eq('guild_id', (own.data as { guild_id: number }).guild_id)
        .neq('id', teamId)
        .is('archived_at', null)
        .not('team_discord_config.guild_id', 'is', null)
        .order('id');
      if (error) throw new Error(error.message);
      return serversOf(data as unknown as TeamServerRow[]);
    },
    async teamName(teamId) {
      const { data, error } = await db().from('teams').select('name').eq('id', teamId).single();
      if (error) throw new Error(error.message);
      return (data as { name: string }).name;
    }
  };
}

// Find my ticket's reads and writes (#1542). The caller's own token asks
// team_recruiting_settings(), which refuses anyone who may not edit the
// team's recruiting; discord_find_ticket is the service role's only.
function findTicketDb(): FindTicketDb {
  const caller = (authHeader: string) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });
  let service: SupabaseClient<any> | undefined;
  const db = () =>
    (service ??= createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!));
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
    return data;
  };

  return {
    async mayEditRecruiting(authHeader, teamId) {
      const { error } = await caller(authHeader).rpc('team_recruiting_settings', { p_team_id: teamId });
      if (!error) return true;
      if (/Not authorized|Not signed in/.test(error.message)) return false;
      throw new Error(error.message);
    },
    async placeOf(teamId) {
      // team_discord_config.guild_id is the Discord server; teams.guild_id the Raid Hub guild.
      const [config, team] = await Promise.all([
        db().from('team_discord_config').select('guild_id').eq('team_id', teamId).maybeSingle().then(check),
        db().from('teams').select('guild_id').eq('id', teamId).single().then(check)
      ]);
      return {
        serverId: (config as { guild_id: string | null } | null)?.guild_id ?? null,
        guildId: (team as { guild_id: number }).guild_id
      };
    },
    async ticketTeamIn(serverId) {
      const teams = check(await db().from('team_discord_config').select('team_id').eq('guild_id', serverId)) as {
        team_id: number;
      }[];
      if (teams.length === 0) return false;
      const { count, error } = await db()
        .from('team_recruiting')
        .select('team_id', { count: 'exact', head: true })
        .in(
          'team_id',
          teams.map((t) => t.team_id)
        )
        .eq('discord_mode', 'ticket');
      if (error) throw new Error(error.message);
      return (count ?? 0) > 0;
    },
    async current(serverId) {
      const row = check(
        await db()
          .from('discord_find_ticket')
          .select('channel_id, message_id, guild_id')
          .eq('server_id', serverId)
          .maybeSingle()
      ) as { channel_id: string; message_id: string | null; guild_id: number } | null;
      return row ? { channelId: row.channel_id, messageId: row.message_id, guildId: row.guild_id } : null;
    },
    async save(serverId, value, userId) {
      const person = check(await db().from('people').select('id').eq('auth_user_id', userId).maybeSingle()) as {
        id: number;
      } | null;
      check(
        await db()
          .from('discord_find_ticket')
          .upsert({
            server_id: serverId,
            channel_id: value.channelId,
            message_id: value.messageId,
            guild_id: value.guildId,
            updated_by: person?.id ?? null
          })
      );
    },
    async clear(serverId) {
      check(await db().from('discord_find_ticket').delete().eq('server_id', serverId));
    },
    async audit(teamId, userId, action, detail) {
      // Directly with the service key, as the rest of discord-settings does
      // (#1764): write_audit_log() doesn't take Edit recruiting. actor_id is the
      // caller's auth user, as write_audit_log() would record.
      check(
        await db()
          .from('audit_log')
          .insert({ team_id: teamId, actor_id: userId, action, target_type: 'discord_find_ticket', detail })
      );
    }
  };
}

// A guild's BoE post channels (#1087), read as the caller, so the database
// decides who may.
function guildPostsDb(): GuildPostsDb {
  return {
    async settings(authHeader, guildId) {
      const { data, error } = await createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } }
      }).rpc('guild_discord_settings', { p_guild_id: guildId });
      if (error) {
        if (/Not authorized|Not signed in/.test(error.message)) return 'forbidden';
        throw new Error(error.message);
      }
      return data as GuildSettings;
    }
  };
}

// Whose Discord, and which guild (#2358). The service role finds the guild and
// its servers: someone on the wrong account is no member of it, and the guild
// tables are for members only (#1699).
function membershipDb(): MembershipDb {
  const caller = (authHeader: string) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    async discordId(authHeader) {
      return check(await caller(authHeader).rpc('current_discord_id')) as string | null;
    },
    async guild(authHeader, asked) {
      const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const rows = check(
        'guildKey' in asked
          ? await service.rpc('resolve_address', { p_guild_key: asked.guildKey })
          : await caller(authHeader).rpc('team_invite_link_resolve', { p_code: asked.inviteCode })
      ) as { guild_id: number; team_id: number | null }[] | null;
      const guildId = rows?.[0]?.guild_id;
      if (!guildId) return null;
      const [guild, teams] = await Promise.all([
        service.from('guilds').select('name').eq('id', guildId).single().then(check),
        service
          .from('teams')
          .select('id, unlisted, team_discord_config!inner(guild_id)')
          .eq('guild_id', guildId)
          .is('archived_at', null)
          .then(check)
      ]);
      const invited = 'inviteCode' in asked ? (rows?.[0]?.team_id ?? null) : null;
      return {
        name: (guild as { name: string }).name,
        serverIds: serversFor(teams as unknown as TeamServer[], invited)
      };
    }
  };
}

export function productionDeps(): Deps {
  const clientId = Deno.env.get('DISCORD_APPLICATION_ID');
  const clientSecret = Deno.env.get('DISCORD_BOT_CLIENT_SECRET');
  return {
    fetch: globalThis.fetch,
    db: supabaseDb(),
    botToken: Deno.env.get('DISCORD_BOT_TOKEN'),
    botApp: clientId && clientSecret ? { clientId, clientSecret } : undefined,
    findTicket: findTicketDb(),
    guildPosts: guildPostsDb(),
    membership: membershipDb()
  };
}
