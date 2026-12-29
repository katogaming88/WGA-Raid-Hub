import { Navigate, useParams, useSearchParams } from 'react-router';
import { useAccess, type TeamAccess } from '../auth/access';
import { useSession } from '../auth/session';
import { DataState } from '../components/DataState';
import { useSupabaseQuery } from '../data/query';

// The team an old link is about: the one with a character by that first name,
// else any team they have a character on.
function linkTeam(teams: TeamAccess[], name: string) {
  const fold = (value: string) => value.normalize('NFC').toLowerCase();
  return (
    teams.find((t) => t.characters.some((c) => fold(c.nameRealm.split('-')[0]!) === fold(name))) ??
    teams.find((t) => t.characters.length > 0) ??
    teams[0]
  );
}

// Where an old '#profile/<name>/<tab>' link lands (#1656): the reader's own
// profile on that tab. The profile page sends a tab it does not have to its
// first one. Also '/me', the menu's My profile for someone on no team (#1917),
// and '/my-team/<page>', an old link that named no team (#1105).
export function OldProfileLink() {
  const page = useParams()['*'];
  const [params] = useSearchParams();
  const { user } = useSession();
  const access = useAccess();
  const team = linkTeam(access.data?.teams ?? [], params.get('name') ?? '');
  const address = useSupabaseQuery(
    ['old-profile-team', team?.teamId],
    (client) => client.from('teams').select('id, slug, guilds(url_key)').eq('id', team!.teamId),
    { enabled: team !== undefined }
  );

  let body = <p>{page === undefined ? 'Sign in to see your profile.' : 'Sign in to open this page on your team.'}</p>;
  if (user && !access.isSuccess) {
    body = (
      <DataState query={access} label="your access">
        {() => null}
      </DataState>
    );
  } else if (user) {
    body = !team ? (
      <p>You’re not on a team yet. Open the invite link your officer sent you to join and add your characters.</p>
    ) : (
      <DataState query={address} label="your team">
        {(rows) => {
          const row = rows.find((t) => t.id === team.teamId);
          const to = page ?? `me/${encodeURIComponent(params.get('tab') ?? '')}`;
          return <Navigate to={row ? `/g/${row.guilds.url_key}/t/${row.slug}/${to}` : '/'} replace />;
        }}
      </DataState>
    );
  }
  return (
    <section className="page" aria-labelledby="page-title">
      <h1 id="page-title">{page === undefined ? 'Profile' : 'Your team'}</h1>
      <div className="placeholder">{body}</div>
    </section>
  );
}
