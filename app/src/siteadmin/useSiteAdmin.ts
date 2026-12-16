import { useSupabaseMutation, useSupabaseQuery } from '../data/query';

// The Site admin page (#1364): what belongs to the whole site, not to any one
// guild. Every call here is Owner or Admin only in the database (is_site_admin()
// inside each function); the page gate only decides what to show.

// Staff (#1520): the people with a rank, the people waiting for an approval and
// the invite links not used yet, from staff_list().
export type StaffRank = 'owner' | 'admin' | 'moderator' | 'support';
export type StaffRow = {
  kind: 'staff' | 'waiting' | 'invite';
  id: number;
  person_id: number | null;
  rank: StaffRank;
  display_name: string | null;
  discord_id: string | null;
  expires_at: string | null;
};

const staffKey = ['staff'] as const;

export function useStaff() {
  return useSupabaseQuery<StaffRow[]>(staffKey, (client) => client.rpc('staff_list') as never);
}

// The signed-in person's own rank, to offer only what the database will allow.
export function useMyStaffRank() {
  return useSupabaseQuery<StaffRank | null>(['staff-rank'], (client) => client.rpc('staff_rank') as never);
}

// The code comes back once; the page shows the link and cannot ask again.
export function useMakeStaffInvite() {
  return useSupabaseMutation<string, { rank: 'admin' | 'moderator' | 'support' }>(
    (client, v) => client.rpc('staff_make_invite', { p_rank: v.rank }),
    { key: ['staff-make-invite'], refreshes: [staffKey] }
  );
}

export function useApproveStaff() {
  return useSupabaseMutation<void, { inviteId: number }>(
    (client, v) => client.rpc('staff_approve', { p_invite_id: v.inviteId }),
    { key: ['staff-approve'], refreshes: [staffKey] }
  );
}

// Turning down also cancels a link nobody has used.
export function useTurnDownStaff() {
  return useSupabaseMutation<void, { inviteId: number }>(
    (client, v) => client.rpc('staff_turn_down', { p_invite_id: v.inviteId }),
    { key: ['staff-turn-down'], refreshes: [staffKey] }
  );
}

// staff_remove() refuses the Owner and the last Owner or Admin, so the page cannot lock the site out.
export function useRemoveStaff() {
  return useSupabaseMutation<void, { personId: number }>(
    (client, v) => client.rpc('staff_remove', { p_person_id: v.personId }),
    { key: ['staff-remove'], refreshes: [staffKey] }
  );
}

// The page a link opens: accepting puts the person in the waiting list.
export function useAcceptStaffInvite(code: string) {
  return useSupabaseMutation<StaffRank, void>(
    (client) => client.rpc('staff_accept_invite', { p_code: code }) as never,
    { key: ['staff-accept', code], refreshes: [] }
  );
}

export type SiteSwitches = { maintenanceMode: boolean; maintenanceMessage: string; guildCreationOpen: boolean };

const switchesKey = ['site-switches'] as const;

// site_settings is one public row (id 1).
export function useSiteSwitches() {
  return useSupabaseQuery<SiteSwitches>(switchesKey, async (client) => {
    const result = await client
      .from('site_settings')
      .select('maintenance_mode, maintenance_message, guild_creation_open')
      .eq('id', 1)
      .maybeSingle();
    if (result.error) return { data: null, error: result.error };
    return {
      data: {
        maintenanceMode: result.data?.maintenance_mode === true,
        maintenanceMessage: result.data?.maintenance_message ?? '',
        guildCreationOpen: result.data?.guild_creation_open === true
      },
      error: null
    };
  });
}

export function useSetMaintenance() {
  return useSupabaseMutation<void, { enabled: boolean; message: string }>(
    (client, v) =>
      client.rpc('admin_set_maintenance_mode', {
        p_enabled: v.enabled,
        ...(v.message.trim() ? { p_message: v.message.trim() } : {})
      }),
    { key: ['set-maintenance'], refreshes: [switchesKey] }
  );
}

// -- Look someone up ------------------------------------------------------
// Read-only, and no new database work: a site admin already reads every
// guild's teams, characters and memberships (#1364 "The lookup needs no new
// database work"). Names are matched anywhere in the text, case aside.

type Guild = { name: string; url_key: string };
type Team = { name: string; slug: string; archived_at: string | null; guilds: Guild | null };

export type CharacterHit = {
  id: number;
  name_realm: string;
  url_code: string | null;
  archived_at: string | null;
  teams: Team | null;
  team_members: { role: string; discord_id: string | null; archived_at: string | null } | null;
};
export type TeamHit = {
  id: number;
  name: string;
  slug: string;
  archived_at: string | null;
  team_plan: boolean;
  guilds: Guild | null;
};
export type GuildHit = { id: number; name: string; url_key: string; realm: string | null; region: string | null };
export type LookupResult = { characters: CharacterHit[]; teams: TeamHit[]; guilds: GuildHit[] };

const LIMIT = 25;

// % and _ are wildcards in a LIKE pattern; a name never needs them, so a typed
// one is matched as itself.
export function likePattern(text: string): string {
  return `%${text.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function useLookup(text: string) {
  const term = text.trim();
  return useSupabaseQuery<LookupResult>(
    ['site-lookup', term],
    async (client) => {
      const pattern = likePattern(term);
      const [characters, teams, guilds] = await Promise.all([
        client
          .from('players')
          // The character's own team: team_raider_order (#1683) links players
          // and teams too, so PostgREST needs the link named.
          .select(
            'id, name_realm, url_code, archived_at, teams!players_team_id_fkey(name, slug, archived_at, guilds(name, url_key)), team_members(role, discord_id, archived_at)'
          )
          .ilike('name_realm', pattern)
          .order('name_realm')
          .limit(LIMIT),
        client
          .from('teams')
          .select('id, name, slug, archived_at, team_plan, guilds(name, url_key)')
          .ilike('name', pattern)
          .order('name')
          .limit(LIMIT),
        client
          .from('guilds')
          .select('id, name, url_key, realm, region')
          .ilike('name', pattern)
          .order('name')
          .limit(LIMIT)
      ]);
      const failed = characters.error ?? teams.error ?? guilds.error;
      if (failed) return { data: null, error: failed };
      return {
        data: {
          characters: (characters.data ?? []) as unknown as CharacterHit[],
          teams: (teams.data ?? []) as unknown as TeamHit[],
          guilds: (guilds.data ?? []) as GuildHit[]
        },
        error: null
      };
    },
    { enabled: term.length >= 2 }
  );
}

export { LIMIT as LOOKUP_LIMIT };

// The team plan (#1935): until billing exists (#1259), a site admin turns it
// on per team. Refreshes the lookup so the box shows what was saved.
export function useSetTeamPlan() {
  return useSupabaseMutation<void, { teamId: number; on: boolean }>(
    (client, v) => client.rpc('admin_set_team_plan', { p_team_id: v.teamId, p_on: v.on }),
    { key: ['set-team-plan'], refreshes: [['site-lookup']] }
  );
}
