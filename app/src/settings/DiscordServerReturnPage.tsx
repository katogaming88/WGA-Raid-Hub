import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useSession } from '../auth/session';
import { useStatus } from '../components/Status';
import { defaultGuildPath } from '../config';
import { errorMessage } from '../lib/errors';
import { forgetPendingServer, pendingServer, returnUrl } from './connectServer';
import { useConnectDiscordServer } from './useDiscordSettings';

// /discord/server (#1728): Discord sends the officer back here after they
// picked a server for the bot. It saves that server as the team's and opens
// the team's Discord settings.
export function DiscordServerReturnPage() {
  const [params] = useSearchParams();
  const { user, signIn } = useSession();
  const { announce } = useStatus();
  const navigate = useNavigate();
  const [pending] = useState(pendingServer);
  const { mutate, error } = useConnectDiscordServer(pending?.teamId ?? 0);
  const code = params.get('code');
  const fits = !!pending && params.get('state') === pending.state;
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !user || !fits || !code) return;
    sent.current = true;
    // Spent: a reload must not send the same code again.
    forgetPendingServer();
    mutate(
      { code, redirectUri: returnUrl() },
      {
        onSuccess: () => {
          announce('success', 'Server saved.');
          void navigate(pending.path, { replace: true });
        }
      }
    );
  }, [user, fits, code, mutate, announce, navigate, pending]);

  const problem = !fits
    ? 'This link doesn’t match a server you were adding in this tab. Open your team’s Discord settings and add the bot again.'
    : !code
      ? 'You didn’t finish adding the bot in Discord, so nothing changed.'
      : error
        ? errorMessage(error)
        : null;

  return (
    <section className="page" aria-labelledby="page-title">
      <h1 id="page-title">Adding your Discord server</h1>
      {!user ? (
        <>
          <p className="text-muted">Sign in to finish adding your server.</p>
          <p>
            <button type="button" className="button button-primary" onClick={() => void signIn('custom:battlenet')}>
              Sign in with Battle.net
            </button>
          </p>
        </>
      ) : problem ? (
        <>
          <p className="form-error" role="alert">
            {problem}
          </p>
          <p>
            <Link className="button button-primary" to={pending?.path ?? defaultGuildPath()}>
              {pending ? 'Back to Discord settings' : 'Continue'}
            </Link>
          </p>
        </>
      ) : (
        <p className="text-muted" role="status">
          Saving your server…
        </p>
      )}
    </section>
  );
}
