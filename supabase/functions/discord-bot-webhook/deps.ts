// The production side of handler.ts's Deps (#1006): supabase-js, the platform
// fetch, Deno.env. The only module here that reaches a network or an
// environment.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { sheetDb } from '../_shared/signup-sheet-db.ts';
import { drawPicture, drawSvg } from '../_shared/sheet-picture-draw.ts';
import { lineupDb } from '../_shared/lineup-db.ts';
import type { Deps, QueuedPost, RelayDb } from './handler.ts';
import { type GearRow, gearLevels } from '../_shared/sim-settings.ts';
import type { RsvpTiming } from './rsvp-batch.ts';
import type { SimsReminderDb } from './sims-reminder.ts';

type QueuedRow = {
  id: number;
  team_id: number;
  kind: QueuedPost['kind'];
  action: string;
  payload: QueuedPost['payload'];
  created_at: string;
  attempts: number;
};

let service: SupabaseClient<any> | undefined;
const serviceClient = () => {
  if (!service) service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return service;
};

function supabaseDb(): RelayDb {
  // Who the caller is, and whether they may change the team's Discord
  // settings, are read as the caller. The rest is the service role: the
  // team's Discord settings and the post queue are not the caller's to read.
  const caller = (authHeader: string) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });
  const db = serviceClient;

  return {
    async getUser(authHeader) {
      const {
        data: { user }
      } = await caller(authHeader).auth.getUser();
      return user ? { id: user.id } : null;
    },
    async team(key, id) {
      let query = db().from('teams').select('id').eq('slug', key);
      if (id !== null) query = query.eq('id', id);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      const rows = (data as { id: number }[] | null) ?? [];
      if (rows.length > 1) return 'ambiguous';
      return rows[0] ?? null;
    },
    async postSetting(teamId, kind) {
      const [config, post] = await Promise.all([
        db().from('team_discord_config').select('guild_id').eq('team_id', teamId).maybeSingle(),
        db()
          .from('team_discord_posts')
          .select('channel_id, ping_role_id, rsvp_when, rsvp_time, rsvp_timezone, rsvp_hours')
          .eq('team_id', teamId)
          .eq('kind', kind)
          .maybeSingle()
      ]);
      if (config.error) throw new Error(config.error.message);
      if (post.error) throw new Error(post.error.message);
      const server = (config.data as { guild_id: string } | null)?.guild_id;
      if (!server) return null;
      const row = post.data as {
        channel_id: string | null;
        ping_role_id: string | null;
        rsvp_when: 'daily' | 'before_raid' | null;
        rsvp_time: string | null;
        rsvp_timezone: string | null;
        rsvp_hours: number | null;
      } | null;
      const rsvpTiming: RsvpTiming | null =
        row?.rsvp_when === 'daily' && row.rsvp_time && row.rsvp_timezone
          ? { when: 'daily', time: row.rsvp_time, timezone: row.rsvp_timezone }
          : row?.rsvp_when === 'before_raid' && row.rsvp_hours
            ? { when: 'before_raid', hours: row.rsvp_hours }
            : null;
      return { serverId: server, channelId: row?.channel_id ?? null, roleId: row?.ping_role_id ?? null, rsvpTiming };
    },
    async serverOf(teamId) {
      const { data, error } = await db()
        .from('team_discord_config')
        .select('guild_id')
        .eq('team_id', teamId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { guild_id: string } | null)?.guild_id ?? null;
    },
    async claimPosts() {
      const { data, error } = await db().rpc('claim_discord_posts');
      if (error) throw new Error(error.message);
      return ((data as QueuedRow[] | null) ?? []).map((r) => ({
        id: r.id,
        teamId: r.team_id,
        kind: r.kind,
        action: r.action,
        payload: r.payload,
        createdAt: r.created_at,
        attempts: r.attempts
      }));
    },
    async finishPost(id, finish) {
      const { error } = await db()
        .from('discord_post_queue')
        .update({
          status: finish.status,
          last_error: finish.lastError,
          claimed_at: null,
          ...(finish.nextTryAt ? { next_try_at: finish.nextTryAt } : {}),
          ...(finish.attempts !== undefined ? { attempts: finish.attempts } : {}),
          ...(finish.status === 'posted' ? { posted_at: new Date().toISOString() } : {})
        })
        .eq('id', id);
      // Left claimed, the row is taken again after ten minutes.
      if (error) console.error(`discord-bot-webhook: queued post ${id} not updated: ${error.message}`);
    },
    async canManageDiscord(authHeader, teamId) {
      // team_discord_settings() refuses anyone without Change Discord settings.
      const { error } = await caller(authHeader).rpc('team_discord_settings', { p_team_id: teamId });
      return !error;
    },
    async onTeam(authHeader, teamId) {
      const { data, error } = await caller(authHeader).rpc('my_team_role', { p_team_id: teamId });
      return !error && data !== null;
    },
    async markPosted(teamId, kind) {
      const { error } = await db()
        .from('team_discord_posts')
        .update({ last_posted_at: new Date().toISOString() })
        .eq('team_id', teamId)
        .eq('kind', kind);
      // "Last posted" is for the settings page; the post itself went out.
      if (error) console.error('discord-bot-webhook: last_posted_at not saved: ' + error.message);
    }
  };
}

// The sims reminder's reads and its day taken (#1891), as the service role.
function simsReminderDb(): SimsReminderDb {
  const db = serviceClient;
  // Every row, 1,000 at a time: PostgREST cuts a longer answer short without
  // saying so.
  const all = async (query: (from: number, to: number) => PromiseLike<{ data: unknown; error: any }>) => {
    const rows: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await query(from, from + 999);
      if (error) throw new Error(error.message);
      const got = (data as any[] | null) ?? [];
      rows.push(...got);
      if (got.length < 1000) return rows;
    }
  };
  const reminder = (teamId: number, values: Record<string, unknown>) =>
    db().from('team_discord_posts').update(values).eq('team_id', teamId).eq('kind', 'sims_reminder');
  return {
    async reminders() {
      const { data, error } = await db()
        .from('team_discord_posts')
        .select(
          'team_id, channel_id, post_weekdays, post_time, post_timezone, post_done_on, team_discord_config(guild_id, quiet_hours_start, quiet_hours_end, quiet_hours_timezone, teams(name))'
        )
        .eq('kind', 'sims_reminder')
        .not('channel_id', 'is', null);
      if (error) throw new Error(error.message);
      return ((data as any[] | null) ?? []).flatMap((r) => {
        const c = r.team_discord_config;
        if (!c?.guild_id) return [];
        return [
          {
            teamId: r.team_id,
            teamName: c.teams?.name ?? `Team ${r.team_id}`,
            serverId: c.guild_id,
            channelId: r.channel_id,
            weekdays: r.post_weekdays,
            time: r.post_time,
            timezone: r.post_timezone,
            doneOn: r.post_done_on,
            quietHours: c.quiet_hours_start
              ? { start: c.quiet_hours_start, end: c.quiet_hours_end, timezone: c.quiet_hours_timezone }
              : null
          }
        ];
      });
    },
    async takeDay(teamId, day) {
      const { data, error } = await reminder(teamId, { post_done_on: day })
        .or(`post_done_on.is.null,post_done_on.lt.${day}`)
        .select('team_id');
      if (error) throw new Error(error.message);
      return ((data as unknown[] | null) ?? []).length > 0;
    },
    async giveBack(teamId, doneOn) {
      const { error } = await reminder(teamId, { post_done_on: doneOn });
      if (error) throw new Error(error.message);
    },
    async teamConfig(teamId) {
      const { data, error } = await db().from('team_settings').select('config').eq('team_id', teamId).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { config: unknown } | null)?.config ?? null;
    },
    async players(teamId) {
      const rows = await all((from, to) =>
        db()
          .from('players')
          .select('id, name_realm, nickname, classes_specs(class, spec), team_members(people(discord_id))')
          .eq('team_id', teamId)
          .is('archived_at', null)
          .order('id')
          .range(from, to)
      );
      return rows.map((p) => ({
        id: p.id,
        name_realm: p.name_realm,
        nickname: p.nickname,
        classes_specs: p.classes_specs,
        discordId: p.team_members?.people?.discord_id ?? null
      }));
    },
    // Without their results: who needs a sim goes by dates and setups alone.
    async sims(teamId) {
      const [sims, gear] = await Promise.all([
        all((from, to) =>
          db()
            .from('character_sims')
            .select(
              'player_id, difficulty, source, simmed_at, fight_style, target_count, fight_length, gear_item_level, classes_specs(class, spec)'
            )
            .eq('team_id', teamId)
            .order('id')
            .range(from, to)
        ),
        all((from, to) =>
          db()
            .from('player_equipped_gear')
            .select('player_id, equipment_slot, item_level')
            .eq('team_id', teamId)
            .order('id')
            .range(from, to)
        )
      ]);
      const levels = gearLevels(gear as GearRow[]);
      return sims.map(({ classes_specs, ...s }) => ({
        ...s,
        spec: classes_specs?.spec ?? '',
        className: classes_specs?.class ?? '',
        gear_now: levels.get(s.player_id) ?? null,
        character_sim_results: []
      }));
    },
    async markPosted(teamId) {
      const { error } = await reminder(teamId, { last_posted_at: new Date().toISOString() });
      // "Last posted" is for the settings page; the post itself went out.
      if (error) console.error('sims reminder: last_posted_at not saved: ' + error.message);
    }
  };
}

export function productionDeps(): Deps {
  return {
    fetch: globalThis.fetch,
    env: Deno.env,
    db: supabaseDb(),
    sheets: sheetDb(serviceClient),
    drawPicture: (picture) => drawPicture(picture),
    lineups: lineupDb(serviceClient),
    drawSvg: (svg) => drawSvg(svg),
    simsReminders: simsReminderDb()
  };
}
