// Adding the bot through Discord's own server picker (#1728). Discord sends
// the officer back with a one-time code; swapped for a token with the bot
// app's secret, its answer names the server they picked. The token then says
// whose Discord account did it, and is handed back: never stored or logged.

export const API = 'https://discord.com/api/v10';

export class DiscordDown extends Error {}

export type BotApp = { clientId: string; clientSecret: string };

export const BAD_CODE = 'That Discord link was already used or has run out. Add the bot again.';
export const OTHER_ACCOUNT =
  'You were signed in to Discord with a different account than the one connected here. Switch accounts in Discord, then add the bot again.';

const DEADLINE_MS = 5_000;

export async function connectServer(
  fetchFn: typeof fetch,
  app: BotApp,
  discordId: string | null,
  code: string,
  redirectUri: string
): Promise<{ serverId: string } | { error: string; status: number }> {
  const ask = async (path: string, init: RequestInit) => {
    let res: Response;
    try {
      res = await fetchFn(API + path, { ...init, signal: AbortSignal.timeout(DEADLINE_MS) });
    } catch {
      throw new DiscordDown();
    }
    return { status: res.status, ok: res.ok, body: await res.json().catch(() => null) };
  };
  const form = (fields: Record<string, string>): RequestInit => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, ...fields })
  });

  // redirectUri is the page's own: Discord refuses one that isn't registered
  // on the bot's app, or isn't the one the code was made for.
  const swap = await ask('/oauth2/token', form({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }));
  if (swap.status === 400) return { error: BAD_CODE, status: 409 };
  const token = swap.body?.access_token;
  if (!swap.ok || typeof token !== 'string') throw new DiscordDown();

  try {
    const me = await ask('/users/@me', { headers: { Authorization: 'Bearer ' + token } });
    if (!me.ok) throw new DiscordDown();
    if (!discordId || me.body?.id !== discordId) return { error: OTHER_ACCOUNT, status: 403 };
    const serverId = swap.body?.guild?.id;
    // No server: the code is from another of the app's links, not the picker.
    if (typeof serverId !== 'string') return { error: BAD_CODE, status: 409 };
    return { serverId };
  } finally {
    await ask('/oauth2/token/revoke', form({ token, token_type_hint: 'access_token' })).catch(() => {
      // it runs out on its own
    });
  }
}

export type TeamServerRow = {
  name: string;
  unlisted: boolean;
  team_discord_config: { guild_id: string } | { guild_id: string }[];
};

// Each server once, with the listed teams there. An unlisted team's server is
// still offered, without saying whose it is (#1643).
export function serversOf(rows: TeamServerRow[]): Array<{ serverId: string; teams: string[] }> {
  const byServer = new Map<string, string[]>();
  for (const row of rows) {
    const config = [row.team_discord_config].flat()[0];
    if (!config) continue;
    const teams = byServer.get(config.guild_id) ?? [];
    if (!row.unlisted) teams.push(row.name);
    byServer.set(config.guild_id, teams);
  }
  return [...byServer].map(([serverId, teams]) => ({ serverId, teams }));
}
