// Whether the caller's own Discord account is in a guild's Discord (#2358),
// asked right after they connect it, so an old alt gets noticed.
//
// POST { action: 'my_membership', guildKey } or { ..., inviteCode } answers
//   - inServer: true, false, or null for can't tell (no Discord connected, no
//     server set up, the bot is out of one, or Discord is down);
//   - guildName, for the warning.
//
// Anyone signed in may ask, because it only ever answers about the Discord
// account on their own sign-in, never an id from the body, and names nothing
// about the guild but the name its public pages already show.

export type Asked = { guildKey: string } | { inviteCode: string };

export interface MembershipDb {
  // The Discord account on the caller's sign-in, not the one on their person row.
  discordId(authHeader: string): Promise<string | null>;
  // The guild's name and its Discord servers (serversFor).
  guild(authHeader: string, asked: Asked): Promise<{ name: string; serverIds: string[] } | null>;
}

export type TeamServer = { id: number; unlisted: boolean; team_discord_config: { guild_id: string } };

// The servers the guild's listed teams use, each once, and the invited team's
// own even when it is unlisted: that is the server its invite is about.
export const serversFor = (teams: TeamServer[], invitedTeamId: number | null): string[] => [
  ...new Set(teams.filter((t) => !t.unlisted || t.id === invitedTeamId).map((t) => t.team_discord_config.guild_id))
];

type Call = (method: string, path: string) => Promise<{ ok: boolean; status: number }>;

export const isAsked = (body: Record<string, unknown>): boolean =>
  [body.guildKey, body.inviteCode].filter((v) => typeof v === 'string' && v.length > 0 && v.length <= 100).length === 1;

export async function myMembership(
  db: MembershipDb,
  discord: Call,
  authHeader: string,
  asked: Asked
): Promise<{ inServer: boolean | null; guildName: string | null }> {
  const [discordId, guild] = await Promise.all([db.discordId(authHeader), db.guild(authHeader, asked)]);
  const guildName = guild?.name ?? null;
  if (!discordId || !guild || guild.serverIds.length === 0) return { inServer: null, guildName };
  const found = await Promise.all(
    guild.serverIds.map(async (id) => {
      const member = await discord('GET', `/guilds/${id}/members/${discordId}`);
      if (member.ok) return true;
      // A server the bot was removed from is a 404 as well, so only a server
      // it can still read counts as a no.
      return member.status === 404 && (await discord('GET', `/guilds/${id}`)).ok ? false : null;
    })
  );
  return { inServer: found.includes(true) ? true : found.includes(null) ? null : false, guildName };
}
