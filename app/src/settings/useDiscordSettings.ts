import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import { refusalOf } from '../characters/useCharacters';
import type { Activity, AfterRaid, DiscordRead, DiscordSettings, PostKind } from './discord';

// The generated types mark every function argument as non-null; these
// functions take null on purpose (no channel is off, no role is no ping).
const orNull = <T>(value: T | null) => value as T;

const settingsKey = (teamId: number) => ['discord-settings', teamId] as const;
const serverKey = (teamId: number) => ['discord-server', teamId] as const;

// The team's saved Discord settings (#1712), for whoever may change them.
export function useDiscordSettings(teamId: number) {
  return useSupabaseQuery<DiscordSettings>(settingsKey(teamId), async (client) => {
    const result = await client.rpc('team_discord_settings', { p_team_id: teamId });
    return { data: (result.data as DiscordSettings | null) ?? null, error: result.error };
  });
}

// What the bot posted for the team (#1711), newest first.
export function useDiscordActivity(teamId: number) {
  return useSupabaseQuery<Activity>(['discord-activity', teamId], async (client) => {
    const result = await client.rpc('team_discord_activity', { p_team_id: teamId });
    return { data: (result.data as Activity | null) ?? null, error: result.error };
  });
}

export async function invoke<T>(client: Client, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke('discord-settings', { body });
  if (error) return { data: null, error: await refusalOf(error as { message: string; context?: unknown }) };
  return { data: data as T, error: null };
}

// What Discord says now (#994): the servers the guild's other teams use, and
// the team's server with its channels and roles. Read again after the server
// changes and when the page opens.
export function useDiscordServer(teamId: number) {
  return useSupabaseQuery<DiscordRead>(serverKey(teamId), (client) =>
    invoke<DiscordRead>(client, { teamId, action: 'load' })
  );
}

export function useSetDiscordServer(teamId: number) {
  return useSupabaseMutation<null, string>(
    async (client, serverId) => {
      const result = await client.rpc('set_team_discord_server', { p_team_id: teamId, p_server_id: serverId });
      return { data: null, error: result.error };
    },
    { key: ['set-discord-server', teamId], refreshes: [settingsKey(teamId), serverKey(teamId)] }
  );
}

// Back from Discord's own picker (#1728): the code says which server it was,
// and that becomes the team's.
export function useConnectDiscordServer(teamId: number) {
  return useSupabaseMutation<null, { code: string; redirectUri: string }>(
    async (client, { code, redirectUri }) => {
      const answer = await invoke<{ serverId: string }>(client, { teamId, action: 'connect', code, redirectUri });
      if (answer.error) return { data: null, error: answer.error };
      const result = await client.rpc('set_team_discord_server', {
        p_team_id: teamId,
        p_server_id: answer.data.serverId
      });
      return { data: null, error: result.error };
    },
    { key: ['connect-discord-server', teamId], refreshes: [settingsKey(teamId), serverKey(teamId)] }
  );
}

export function useSetDiscordPost(teamId: number) {
  return useSupabaseMutation<null, { kind: PostKind; channelId: string | null; roleId: string | null }>(
    async (client, { kind, channelId, roleId }) => {
      const result = await client.rpc('set_team_discord_post', {
        p_team_id: teamId,
        p_kind: kind,
        p_channel_id: orNull(channelId),
        p_ping_role_id: orNull(roleId)
      });
      return { data: null, error: result.error };
    },
    { key: ['set-discord-post', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// The weekly lineup post (#1709): no channel turns it off.
export type LineupDraft = {
  channelId: string | null;
  roleId: string | null;
  weekday: number;
  time: string;
  timezone: string;
};

export function useSetWeeklyLineup(teamId: number) {
  return useSupabaseMutation<null, LineupDraft>(
    async (client, draft) => {
      const result = await client.rpc('set_team_weekly_lineup_post', {
        p_team_id: teamId,
        p_channel_id: orNull(draft.channelId),
        p_ping_role_id: orNull(draft.roleId),
        p_weekday: draft.weekday,
        p_time: draft.time,
        p_timezone: draft.timezone
      });
      return { data: null, error: result.error };
    },
    { key: ['set-weekly-lineup', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// The sims reminder (#1891): no channel turns it off.
export type SimsReminderDraft = { channelId: string | null; days: number[]; time: string; timezone: string };

export function useSetSimsReminder(teamId: number) {
  return useSupabaseMutation<null, SimsReminderDraft>(
    async (client, draft) => {
      const result = await client.rpc('set_team_sims_reminder', {
        p_team_id: teamId,
        p_channel_id: orNull(draft.channelId),
        p_weekdays: draft.days,
        p_time: draft.time,
        p_timezone: draft.timezone
      });
      return { data: null, error: result.error };
    },
    { key: ['set-sims-reminder', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// The RSVP changes post (#1710): no channel turns it off, no `when` posts each
// change as it happens.
export type RsvpDraft = {
  channelId: string | null;
  roleId: string | null;
  when: 'daily' | 'before_raid' | null;
  time: string;
  timezone: string;
  hours: number;
};

export function useSetRsvpPost(teamId: number) {
  return useSupabaseMutation<null, RsvpDraft>(
    async (client, draft) => {
      const result = await client.rpc('set_team_rsvp_post', {
        p_team_id: teamId,
        p_channel_id: orNull(draft.channelId),
        p_ping_role_id: orNull(draft.roleId),
        p_when: orNull(draft.when),
        // A cleared time box is '', which the database's time type refuses.
        p_time: orNull(draft.time || null),
        p_timezone: draft.timezone,
        p_hours: draft.hours
      });
      return { data: null, error: result.error };
    },
    { key: ['set-rsvp-post', teamId], refreshes: [settingsKey(teamId)] }
  );
}

export type SheetDraft = {
  id: number | null;
  channelId: string;
  days: number[];
  keep: number | null;
  hours: number | null;
  roleId: string | null;
};

export function useSaveSignupSheet(teamId: number) {
  return useSupabaseMutation<null, SheetDraft>(
    async (client, sheet) => {
      const result = await client.rpc('save_team_discord_signup_sheet', {
        p_team_id: teamId,
        p_sheet_id: orNull(sheet.id),
        p_channel_id: sheet.channelId,
        p_raid_days: sheet.days,
        p_keep_raids_posted: orNull(sheet.keep),
        p_hours_before: orNull(sheet.hours),
        p_ping_role_id: orNull(sheet.roleId)
      });
      return { data: null, error: result.error };
    },
    { key: ['save-signup-sheet', teamId], refreshes: [settingsKey(teamId)] }
  );
}

export function useRemoveSignupSheet(teamId: number) {
  return useSupabaseMutation<null, number>(
    async (client, sheetId) => {
      const result = await client.rpc('remove_team_discord_signup_sheet', { p_team_id: teamId, p_sheet_id: sheetId });
      return { data: null, error: result.error };
    },
    { key: ['remove-signup-sheet', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// null turns quiet hours off.
export function useSetQuietHours(teamId: number) {
  return useSupabaseMutation<null, { start: string; end: string; timezone: string } | null>(
    async (client, hours) => {
      const result = await client.rpc('set_team_discord_quiet_hours', {
        p_team_id: teamId,
        p_start: orNull(hours?.start ?? null),
        p_end: orNull(hours?.end ?? null),
        p_timezone: orNull(hours?.timezone ?? null)
      });
      return { data: null, error: result.error };
    },
    { key: ['set-quiet-hours', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// What the bot does with a raid's sheet, and the week's lineup post, once the
// raid has passed (#1825).
export function useSetAfterRaid(teamId: number) {
  return useSupabaseMutation<null, AfterRaid>(
    async (client, afterRaid) => {
      const result = await client.rpc('set_team_discord_after_raid', { p_team_id: teamId, p_after_raid: afterRaid });
      return { data: null, error: result.error };
    },
    { key: ['set-after-raid', teamId], refreshes: [settingsKey(teamId)] }
  );
}

// A test message in a channel of the team's saved server, pinging nobody.
export function useSendTestMessage(teamId: number) {
  return useSupabaseMutation<null, { channelId: string; kind: PostKind | 'signup_sheet' }>(
    async (client, { channelId, kind }) => {
      const result = await invoke<unknown>(client, { teamId, action: 'test', channelId, kind });
      return { data: null, error: result.error };
    },
    { key: ['discord-test', teamId], refreshes: [] }
  );
}
