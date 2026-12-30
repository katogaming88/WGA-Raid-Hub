import { createContext, useContext } from 'react';
import { useSupabaseQuery } from './query';

export type Place = { id: number; key: string; name: string };
// What a team plays and how it runs (#2001): WoW: Forever or retail, the
// ruleset its characters must be on, and whether anyone in the guild may add
// themselves. What it switched off is in useTeamFeatures() (#2021).
export type TeamPlace = Place & {
  game: 'retail' | 'forever';
  ruleset: string | null;
  openRoster: boolean;
};
export type TeamSummary = TeamPlace & { archived: boolean };
export type Address = { guild: Place; team: TeamPlace | null; teams: TeamSummary[] };

export type Resolved = {
  guildId: number;
  guildKey: string;
  teamId: number | null;
  teamKey: string | null;
  isCanonical: boolean;
};

// resolve_address() (#1114) turns the keys in an address into ids and each
// part's current key. No row means the address does not exist; is_canonical
// false means it used a retired key or different capitals, and the page should
// move to the current address rather than show a 404.
// Off for someone signed out: the guild tables are for its members (#1699).
export function useResolvedAddress(guildKey: string, teamKey: string | undefined, enabled = true) {
  return useSupabaseQuery<Resolved | null>(
    ['address', guildKey, teamKey ?? null],
    async (client) => {
      const { data, error } = await client.rpc('resolve_address', {
        p_guild_key: guildKey,
        ...(teamKey ? { p_team_key: teamKey } : {})
      });
      if (error) return { data: null, error };
      const row = data?.[0];
      return {
        data: row
          ? {
              guildId: row.guild_id,
              guildKey: row.guild_key,
              teamId: row.team_id ?? null,
              teamKey: row.team_key ?? null,
              isCanonical: row.is_canonical
            }
          : null,
        error: null
      };
    },
    { enabled }
  );
}

// The guild a public apply page is for, for someone the guild tables are closed
// to (#2328): its current key and name, or null when there is no such guild.
export function usePublicGuild(guildKey: string, enabled: boolean) {
  return useSupabaseQuery<{ guildKey: string; name: string } | null>(
    ['public-guild', guildKey],
    async (client) => {
      const { data, error } = await client.rpc('guild_public_name', { p_guild_key: guildKey });
      const row = data?.[0];
      return { data: row ? { guildKey: row.guild_key, name: row.name } : null, error };
    },
    { enabled }
  );
}

export function useGuild(guildId: number | undefined) {
  return useSupabaseQuery<{ id: number; name: string; url_key: string; boe_sales: boolean }>(
    ['guild', guildId],
    (client) => client.from('guilds').select('id, name, url_key, boe_sales').eq('id', guildId!).single(),
    { enabled: guildId !== undefined }
  );
}

// Where the guild plays (#1102): the region and home realm its Raider.IO and
// Armory links are built from. Null for a guild that has not set them.
export function useGuildDetails(guildId: number) {
  return useSupabaseQuery<{ region: string | null; realm: string | null }>(['guild-details', guildId], (client) =>
    client.from('guilds').select('region, realm').eq('id', guildId).single()
  );
}

export type GuildTeamRow = {
  id: number;
  name: string;
  slug: string;
  archived_at: string | null;
  unlisted: boolean;
  game?: string;
  ruleset?: string | null;
  open_roster?: boolean;
};

// In the order the guild chose (#2372). A team with no place yet goes last, in
// team id order, the order the guild created them.
export function useGuildTeams(guildId: number | undefined) {
  return useSupabaseQuery<GuildTeamRow[]>(
    ['guild-teams', guildId],
    (client) =>
      client
        .from('teams')
        .select('id, name, slug, archived_at, unlisted, game, ruleset, open_roster')
        .eq('guild_id', guildId!)
        .order('sort_order', { nullsFirst: false })
        .order('id'),
    { enabled: guildId !== undefined }
  );
}

// The address a non-canonical one should become: the same page under the
// current guild and team keys.
export function canonicalPath(pathname: string, resolved: { guildKey: string; teamKey?: string | null }): string {
  const parts = pathname.split('/');
  // ['', 'g', guildKey, 't', teamKey, ...rest]
  parts[2] = resolved.guildKey;
  if (parts[3] === 't' && resolved.teamKey) parts[4] = resolved.teamKey;
  return parts.join('/');
}

const AddressContext = createContext<Address | null>(null);
export const AddressProvider = AddressContext.Provider;

// The guild and team the current page is for. Only available inside the shell,
// once the address has resolved.
export function useAddress(): Address {
  const address = useContext(AddressContext);
  if (!address) throw new Error('useAddress is only available on a resolved page');
  return address;
}

export function useTeam(): TeamPlace {
  const { team } = useAddress();
  if (!team) throw new Error('useTeam is only available on a team page');
  return team;
}
