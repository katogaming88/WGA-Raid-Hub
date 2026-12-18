import { useAccess } from '../auth/access';
import { useSession } from '../auth/session';
import { useOpenAltsPicker } from '../characters/AltsPicker';
import { useTeam } from '../data/address';
import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { DataState } from '../components/DataState';
import { SettingsGroup } from '../settings/SettingRows';
import '../settings/settings.css';
import './join.css';

// A WoW: Forever character the signed-in person saved, with the Battle.net id
// the join names it by (#2001).
export type ForeverPick = { blizzard_id: number; name: string; surname: string; ruleset: string | null };

export function useMyForeverCharacters(enabled: boolean) {
  return useSupabaseQuery<ForeverPick[]>(
    ['person-characters', 'mine', 'forever'],
    async (client) => {
      const person = await client.rpc('my_person_id');
      if (person.error) return { data: null, error: person.error };
      if (person.data == null) return { data: [], error: null };
      return client
        .from('characters')
        .select('blizzard_id, name, surname, ruleset')
        .eq('game', 'forever')
        .eq('person_id', person.data)
        .order('name') as unknown as PromiseLike<{ data: ForeverPick[] | null; error: { message: string } | null }>;
    },
    { enabled }
  );
}

// The ones that may join a team on this ruleset; a team with none takes any.
export const eligible = (picks: ForeverPick[], ruleset: string | null) =>
  picks.filter((c) => ruleset === null || c.ruleset === ruleset);

// Joining an open roster (#2001): anyone in the guild adds themselves, no officer.
export function OpenRosterJoin() {
  const team = useTeam();
  const { user } = useSession();
  const access = useAccess();
  const onTeam = (access.data?.teams ?? []).some((t) => t.teamId === team.id);
  const show = team.openRoster && user !== null && access.isSuccess && !onTeam;
  const characters = useMyForeverCharacters(show);
  const openPicker = useOpenAltsPicker();
  const join = useSupabaseMutation<string, number>(
    (client, blizzardId) =>
      client.rpc('team_open_roster_join', { p_team_id: team.id, p_blizzard_id: blizzardId }) as unknown as PromiseLike<{
        data: string | null;
        error: { message: string } | null;
      }>,
    { key: ['open-roster-join', team.id], refreshes: [['access'], ['roster'], ['names'], ['guild-teams']] }
  );

  if (!show) return null;
  const servers = team.ruleset ? `on a ${team.ruleset} server` : '';

  return (
    <SettingsGroup title={`Join ${team.name}`}>
      <div className="open-roster-join">
        <p className="text-muted">
          Anyone in the guild can join. Pick one of your WoW: Forever characters{servers ? ` ${servers}` : ''}.
        </p>
        <DataState query={characters} label="your WoW: Forever characters">
          {(picks) => {
            const can = eligible(picks, team.ruleset);
            if (!can.length) {
              return (
                <p>
                  You have no WoW: Forever character{servers ? ` ${servers}` : ''} saved yet.{' '}
                  {openPicker && (
                    <button type="button" className="button" onClick={openPicker}>
                      Import your characters
                    </button>
                  )}
                </p>
              );
            }
            return (
              <ul className="open-roster-picks">
                {can.map((c) => (
                  <li key={c.blizzard_id}>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={join.isPending}
                      onClick={() => join.mutate(c.blizzard_id)}
                    >
                      Join as {c.name} {c.surname}
                    </button>
                  </li>
                ))}
              </ul>
            );
          }}
        </DataState>
        {join.isError && (
          <p className="form-error" role="alert">
            That did not work: {join.error.message}
          </p>
        )}
      </div>
    </SettingsGroup>
  );
}
