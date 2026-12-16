// Adding the bot through Discord's own server picker (#1728). The officer
// leaves for Discord and comes back to /discord/server with a one-time code,
// so which team it was for, and a nonce Discord must hand back, wait here.
// Per tab: losing it only means starting again from the settings page.
const KEY = 'wga-pending-discord-server';

// The bot's own Discord app, with the permissions already ticked (#1706): the
// four it posts with, Mention Everyone so a team's ping roles always notify,
// and what recruiting and later features use (Kat, 2026-10-29, on #963).
const CLIENT_ID = '1546653048972251309';
const PERMISSIONS = '581085184912465';

// One address for every team: Discord only sends people back to addresses
// registered on the bot's app, exactly as written.
export const RETURN_PATH = '/discord/server';
export const returnUrl = () => window.location.origin + RETURN_PATH;

export type PendingServer = { state: string; teamId: number; path: string };

// A test swaps this, since jsdom can't navigate away.
export const discordTrip = { go: (url: string) => window.location.assign(url) };

// serverId locks Discord's picker to one server, to put the bot back in it.
export function addBot(teamId: number, path: string, serverId?: string) {
  const state = crypto.randomUUID();
  sessionStorage.setItem(KEY, JSON.stringify({ state, teamId, path } satisfies PendingServer));
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    scope: 'bot applications.commands identify',
    permissions: PERMISSIONS,
    redirect_uri: returnUrl(),
    state,
    ...(serverId ? { guild_id: serverId, disable_guild_select: 'true' } : {})
  }).toString();
  discordTrip.go(url.toString());
}

export function pendingServer(): PendingServer | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<PendingServer> | null;
    return typeof p?.state === 'string' && typeof p.teamId === 'number' && typeof p.path === 'string'
      ? (p as PendingServer)
      : null;
  } catch {
    return null;
  }
}

export const forgetPendingServer = () => sessionStorage.removeItem(KEY);
