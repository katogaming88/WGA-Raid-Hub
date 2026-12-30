import { useQueryClient } from '@tanstack/react-query';
import { readAll, useSupabaseMutation, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import type { LootRow, SeasonWindow } from '../profile/profile';
import { countedLoot } from '../settings/useSettings';
import type { AnySavedCharacter, CharactersAnswer, EarlierPair, EarlierPlayer, SavedCharacter } from './characters';

const CHARACTER_COLUMNS = 'id, person_id, name, realm, class_name, spec_name, item_level';

// Retail characters only, for the screens that are retail only: the roster and the signup. A retail row always has
// its realm (a database check), so the rows are SavedCharacter as they are. The profile shows WoW: Forever ones too
// (#2000).
type Retail = { data: SavedCharacter[] | null; error: { message: string } | null };
const retailOf = (client: Client, people: number[]) =>
  client
    .from('characters')
    .select(CHARACTER_COLUMNS)
    .eq('game', 'retail')
    .in('person_id', people) as unknown as PromiseLike<Retail>;

// The person behind a roster row. Read through the membership, which only the
// raider and their team's officers can read, so anyone else gets null.
export function usePersonOfPlayer(playerId: number, enabled: boolean) {
  return useSupabaseQuery<number | null>(
    ['person-of-player', playerId],
    async (client) => {
      const { data, error } = await client
        .from('players')
        .select('team_members(person_id)')
        .eq('id', playerId)
        .maybeSingle();
      if (error) return { data: null, error };
      const member = (data as { team_members: { person_id: number } | null } | null)?.team_members;
      return { data: member?.person_id ?? null, error: null };
    },
    { enabled }
  );
}

// A person's saved characters in both games, for the profile's Characters card.
export function usePersonCharacters(personId: number | null) {
  return useSupabaseQuery<AnySavedCharacter[]>(
    ['person-characters', personId],
    (client) =>
      client
        .from('characters')
        .select(CHARACTER_COLUMNS + ', game, surname, ruleset, level')
        .eq('person_id', personId!) as unknown as PromiseLike<{
        data: AnySavedCharacter[] | null;
        error: { message: string } | null;
      }>,
    { enabled: personId !== null }
  );
}

// The signed-in person's own saved characters, for the signup (#1466): the
// alts the import saved and, since #1620, their roster characters. Someone
// with no person record has none.
export function useMySavedCharacters() {
  return useSupabaseQuery<SavedCharacter[]>(['person-characters', 'mine'], async (client) => {
    const person = await client.rpc('my_person_id');
    if (person.error) return { data: null, error: person.error };
    if (person.data == null) return { data: [], error: null };
    return retailOf(client, [person.data]);
  });
}

// Every alt of the team's raiders, for the officer roster, and which
// memberships are current (the Roster page's name-only rows, #1355).
// Memberships and characters are both readable only by the team's officers.
export function useTeamAlts(teamId: number, enabled: boolean) {
  return useSupabaseQuery<{
    personByMember: Map<number, number>;
    currentMembers: Set<number>;
    rankByMember: Map<number, string>;
    characters: SavedCharacter[];
  }>(
    ['team-alts', teamId],
    async (client) => {
      // Current memberships only: ended ones are kept since #1423 and would
      // otherwise grow this read every season.
      // team-read-guard: one row per current member of the team (80 on the largest)
      const members = await client
        .from('team_members')
        .select('id, person_id, rank')
        .eq('team_id', teamId)
        .is('archived_at', null);
      if (members.error) return { data: null, error: members.error };
      const rows = (members.data ?? []) as { id: number; person_id: number; rank: string }[];
      const personByMember = new Map(rows.map((m) => [m.id, m.person_id]));
      const currentMembers = new Set(rows.map((m) => m.id));
      const rankByMember = new Map(rows.map((m) => [m.id, m.rank]));
      const people = [...new Set(rows.map((m) => m.person_id))];
      if (!people.length)
        return { data: { personByMember, currentMembers, rankByMember, characters: [] }, error: null };
      const characters = await retailOf(client, people);
      if (characters.error) return { data: null, error: characters.error };
      return {
        data: {
          personByMember,
          currentMembers,
          rankByMember,
          characters: (characters.data ?? []) as SavedCharacter[]
        },
        error: null
      };
    },
    { enabled }
  );
}

// The other teams a raider is also on (#486), by name and nothing else. Only a
// team's officers, site admins and guild officers are answered; a raider gets
// nothing back.
export function useAlsoOnTeams(teamId: number, enabled: boolean) {
  return useSupabaseQuery<{ player_id: number; team_name: string }[]>(
    ['also-on-teams', teamId],
    async (client) => {
      const { data, error } = await client.rpc('also_on_teams', { p_team_id: teamId });
      if (error) return { data: null, error };
      return { data: (data ?? []) as { player_id: number; team_name: string }[], error: null };
    },
    { enabled }
  );
}

export type EarlierLoot = {
  pairs: EarlierPair[];
  players: Map<number, EarlierPlayer>;
  loot: (LootRow & { player_id: number | null })[];
};

const NO_EARLIER: EarlierLoot = { pairs: [], players: new Map(), loot: [] };

// This season's loot on the team's earlier characters (Kat, 2026-09-15): old
// mains, and characters on a team the raider left. earlier_characters() answers
// every row for the team's officers and only their own rows for a raider.
export function useEarlierLoot(teamId: number, season: SeasonWindow | null, enabled: boolean) {
  return useSupabaseQuery<EarlierLoot>(
    ['earlier-loot', teamId, season?.code ?? null],
    async (client: Client) => {
      const pairs = await client.rpc('earlier_characters', { p_team_id: teamId });
      if (pairs.error) return { data: null, error: pairs.error };
      const found = (pairs.data ?? []) as EarlierPair[];
      const ids = [...new Set(found.map((p) => p.earlier_player_id))];
      if (!ids.length) return { data: NO_EARLIER, error: null };
      const players = await client.from('players').select('id, name_realm, team_id').in('id', ids);
      if (players.error) return { data: null, error: players.error };
      // Paged, like the roster's own loot read: a season past 1000 rows would
      // otherwise stop counting silently.
      const read = await readAll<EarlierLoot['loot'][number] & { team_id: number | null; response: string | null }>(
        (from, to) => {
          let q = client
            .from('rclc_loot')
            .select(
              'id, player_id, team_id, response, track, season, awarded_at, items(name, wow_item_id, is_ptr, icon)'
            )
            .in('player_id', ids);
          if (season?.code) q = q.eq('season', season.code);
          return q.order('id').range(from, to);
        }
      );
      if (read.error) return { data: null, error: read.error };
      // Each award by the list of the team it was won on.
      const loot = await countedLoot(client, read.data!);
      if (loot.error) return { data: null, error: loot.error };
      return {
        data: {
          pairs: found,
          players: new Map(((players.data ?? []) as EarlierPlayer[]).map((p) => [p.id, p])),
          loot: (loot.data ?? []) as EarlierLoot['loot']
        },
        error: null
      };
    },
    { enabled: enabled && season !== null }
  );
}

// A refusal from an Edge Function, with its status, so the
// picker can offer the way out that fits (sign in again, connect Battle.net).
export class FunctionRefusal extends Error {
  constructor(
    message: string,
    readonly status: number | null
  ) {
    super(message);
    this.name = 'FunctionRefusal';
  }
}

export const refusalStatus = (error: unknown): number | null => {
  const cause = (error as { cause?: unknown } | null)?.cause;
  return cause instanceof FunctionRefusal ? cause.status : null;
};

// supabase-js reports a function's non-2xx answer as a generic error with the
// Response attached; the function's own message is in its body.
export async function refusalOf(error: { message: string; context?: unknown }): Promise<FunctionRefusal> {
  const response = error.context;
  if (!(response instanceof Response)) return new FunctionRefusal(error.message, null);
  let message = error.message;
  try {
    const body = (await response.clone().json()) as { error?: unknown };
    if (typeof body.error === 'string') message = body.error;
  } catch {
    // Not JSON: keep supabase-js's message.
  }
  return new FunctionRefusal(message, response.status);
}

// The raider's characters from Battle.net. Without `save` it only lists (and
// links roster matches); with it, the picked ids are saved as alts. `forever`
// lists WoW: Forever characters too, and `saveForever` keeps the picked ones
// (#2000); a save without it leaves the saved Forever ones as they are.
export function useBattlenetCharacters() {
  const queryClient = useQueryClient();
  return useSupabaseMutation<
    CharactersAnswer,
    { token: string; save?: number[]; allLevels?: boolean; forever?: boolean; saveForever?: number[] }
  >(
    async (client, body) => {
      const { data, error } = await client.functions.invoke('battlenet-characters', { body });
      if (error) {
        // unwrap() keeps it as the thrown error's cause, for refusalStatus().
        return { data: null, error: await refusalOf(error as { message: string; context?: unknown }) };
      }
      const answer = data as {
        characters?: Array<CharactersAnswer['characters'][number] | CharactersAnswer['forever'][number]>;
        roster?: CharactersAnswer['roster'];
      };
      const all = answer.characters ?? [];
      // A roster character just linked changes what the signed-in person can
      // open, so their access and the roster are read again.
      if (answer.roster?.some((r) => r.outcome === 'linked')) {
        await Promise.all(
          [['access'], ['roster'], ['profile-player'], ['person-of-player']].map((queryKey) =>
            queryClient.invalidateQueries({ queryKey })
          )
        );
      }
      return {
        data: {
          characters: all.filter(
            (c): c is CharactersAnswer['characters'][number] => !('game' in c) || c.game !== 'forever'
          ),
          forever: all.filter((c): c is CharactersAnswer['forever'][number] => 'game' in c && c.game === 'forever'),
          roster: answer.roster ?? []
        },
        error: null
      };
    },
    {
      key: ['battlenet-characters'],
      refreshes: [['person-characters'], ['team-alts']]
    }
  );
}
