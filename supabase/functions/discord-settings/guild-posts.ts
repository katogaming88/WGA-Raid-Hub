// A guild's own Discord posts (#1087): the channels its BoE finds and sales go
// to, picked on Guild settings. set_guild_discord_post() saves them.
//
// POST { guildId, action: 'guild_load' } answers the saved channels (posts)
//   and the Discord servers the guild's teams post in, each with its text
//   channels and what the bot is missing in them. A server the bot was removed
//   from is left out.
// POST { guildId, action: 'guild_test', kind, channelId } posts a short test
//   message in a channel of one of those servers, pinging nobody.
//
// For whoever guild_discord_settings() lets read them: it is called with the
// caller's own token, so the database decides.
import {
  type DiscordChannel,
  type DiscordGuild,
  type DiscordMember,
  type ShownChannel,
  shownChannels
} from './discord.ts';
import { DiscordDown } from './connect.ts';

export const CANT_POST = "The bot can't post there. Check its permissions in that channel.";
export const NOT_YOURS = "That channel is not in a Discord server one of the guild's teams uses.";

const TEST_FOR: Record<string, string> = { boe_found: 'BoE finds', boe_sold: 'BoE sales' };
const SNOWFLAKE = /^[0-9]{17,20}$/;

export type GuildSettings = {
  posts: { kind: string; server_id: string; channel_id: string }[];
  server_ids: string[];
};

export interface GuildPostsDb {
  settings(authHeader: string, guildId: number): Promise<GuildSettings | 'forbidden'>;
}

export type GuildServer = { id: string; name: string; channels: ShownChannel[] };

type Call = (method: string, path: string, body?: unknown) => Promise<{ ok: boolean; status: number; body: any }>;
type Answer = { status: number; body: Record<string, unknown> };
const no = (error: string, status: number): Answer => ({ status, body: { success: false, error } });

async function readServer(discord: Call, serverId: string, botId: string): Promise<GuildServer | null> {
  const guild = await discord('GET', `/guilds/${serverId}`);
  if (guild.status === 403 || guild.status === 404) return null;
  const [channels, bot] = await Promise.all([
    discord('GET', `/guilds/${serverId}/channels`),
    discord('GET', `/guilds/${serverId}/members/${botId}`)
  ]);
  if (!guild.ok || !channels.ok || !bot.ok) throw new DiscordDown();
  const server = guild.body as DiscordGuild;
  return {
    id: serverId,
    name: server.name,
    channels: shownChannels(server, channels.body as DiscordChannel[], botId, bot.body as DiscordMember)
  };
}

export async function guildPosts(
  db: GuildPostsDb,
  discord: Call,
  authHeader: string,
  body: Record<string, unknown>
): Promise<Answer> {
  const { guildId, action, channelId, kind } = body;
  if (typeof guildId !== 'number' || !Number.isInteger(guildId)) return no('Missing guild', 400);
  const saved = await db.settings(authHeader, guildId);
  if (saved === 'forbidden') return no('Not authorized', 403);

  if (action === 'guild_test') {
    if (typeof channelId !== 'string' || !SNOWFLAKE.test(channelId)) return no('Missing channel', 400);
    if (typeof kind !== 'string' || !Object.hasOwn(TEST_FOR, kind)) return no('Bad request', 400);
    // Never a channel outside the guild's own teams' servers.
    const channel = await discord('GET', `/channels/${channelId}`);
    if (channel.status === 403) return no(CANT_POST, 409);
    if (!channel.ok || !saved.server_ids.includes(channel.body?.guild_id)) return no(NOT_YOURS, 404);
    const sent = await discord('POST', `/channels/${channelId}/messages`, {
      content: `Test message from WGA Raid Hub: ${TEST_FOR[kind]} will post here.`,
      allowed_mentions: { parse: [] }
    });
    if (!sent.ok) return no(CANT_POST, 409);
    return { status: 200, body: { success: true } };
  }

  let servers: GuildServer[] = [];
  if (saved.server_ids.length > 0) {
    const me = await discord('GET', '/users/@me');
    if (!me.ok) throw new DiscordDown();
    const read = await Promise.all(saved.server_ids.map((id) => readServer(discord, id, me.body.id)));
    servers = read.filter((s) => s !== null);
  }
  return { status: 200, body: { success: true, posts: saved.posts, servers } };
}
