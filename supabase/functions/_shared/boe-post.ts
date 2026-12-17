// What the two BoE posters share (#1087): which id they take, and the one post
// they send. The guild's channel comes from guild_discord_post_channel() and
// the bot posts there; a local stack posts to the test webhook, whatever is
// picked.
import type { Env, Source } from './discord-destination.ts';

export const API = 'https://discord.com/api/v10';
export const NO_CHANNEL = 'no channel picked';
export const NO_TOKEN = 'The Discord bot is not set up on this site yet';
export const CHANNEL_GONE = "The bot can't find that channel in the Discord server it was picked from";

const TIMEOUT_MS = 10_000;
const MAX_RETRY_WAIT_MS = 10_000;

export type BoeKind = 'boe_found' | 'boe_sold';
// Where a guild's post goes; null when the guild has it off.
export type BoeChannel = { serverId: string; channelId: string };
export type BoeBody = { content: string; allowed_mentions: { parse: never[]; users?: string[] } };
// resolveBot()'s answer once a skip has been handled.
export type BoeDestination = { kind: 'bot' } | { kind: 'post'; url: string; source: Source; via: string };

export type BoePostDeps = { fetch: typeof fetch; env: Env; sleep?: (ms: number) => Promise<unknown> };

// A boe_items id out of a request body: a whole number above zero, or its
// digits as text. Null for anything else, '' and true included, which Number()
// would read as 0 and 1.
export function boeId(value: unknown): number | null {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function sourceOf(dest: BoeDestination): Source {
  return dest.kind === 'bot' ? 'production' : dest.source;
}

// Posts once. Null when Discord took it, else why not, for the answer and the log.
export async function postBoe(
  deps: BoePostDeps,
  dest: BoeDestination,
  channel: BoeChannel | null,
  body: BoeBody
): Promise<string | null> {
  const send = async (url: string, headers: Record<string, string>, payload?: BoeBody) => {
    const call = () =>
      deps.fetch(url, {
        method: payload ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
    const res = await call();
    if (res.status !== 429) return res;
    // Rate limited: wait as long as Discord says, then once more.
    const wait = Number((await res.json().catch(() => null))?.retry_after ?? 1) * 1000;
    await (deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(Math.min(wait, MAX_RETRY_WAIT_MS));
    return await call();
  };

  let res: Response;
  if (dest.kind === 'bot') {
    const token = deps.env.get('DISCORD_BOT_TOKEN');
    if (!token) return NO_TOKEN;
    if (!channel) return NO_CHANNEL;
    const auth = { Authorization: 'Bot ' + token };
    // The bot is in every guild's server, so the channel has to still be in
    // the one it was picked from.
    const found = await send(`${API}/channels/${channel.channelId}`, auth);
    if (found.status === 403 || found.status === 404) return CHANNEL_GONE;
    if (!found.ok) return 'Discord responded with ' + found.status;
    if ((await found.json())?.guild_id !== channel.serverId) return CHANNEL_GONE;
    res = await send(`${API}/channels/${channel.channelId}/messages`, auth, body);
  } else {
    res = await send(dest.url, {}, body);
  }
  // Discord took it, so nothing after this may call it a failure: the found
  // post would give up its claim and go out twice.
  if (res.ok) {
    res.body?.cancel().catch(() => {});
    return null;
  }
  console.error('Discord error: ' + res.status + ' - ' + (await res.text().catch(() => '')));
  return 'Discord responded with ' + res.status;
}
