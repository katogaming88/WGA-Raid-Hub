import { useParams } from 'react-router';
import { BATTLENET, DISCORD, useSession } from '../auth/session';
import { errorMessage } from '../lib/errors';
import { useAcceptStaffInvite } from './useSiteAdmin';

// /staff-invite/<code> (#1520): the page a Staff invite link opens. Signing in
// proves who they are; accepting only puts them on the Staff page's waiting
// list, with no powers until an Owner or Admin approves.
export function StaffInvitePage() {
  const code = useParams()['code'] ?? '';
  const { user, signIn } = useSession();
  const accept = useAcceptStaffInvite(code);

  return (
    <section className="page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Join the Staff</h1>
      </div>
      {accept.isSuccess ? (
        <p>
          Thanks. You are waiting for an Owner or Admin to approve you as {accept.data === 'admin' ? 'an' : 'a'}{' '}
          {accept.data}. Until they do, you have no Staff powers.
        </p>
      ) : !user ? (
        <>
          <p className="text-muted">Sign in so the Staff team knows who you are, then accept the invite.</p>
          <p>
            <button type="button" className="button button-primary" onClick={() => void signIn(BATTLENET)}>
              Sign in with Battle.net
            </button>{' '}
            <button type="button" className="button" onClick={() => void signIn(DISCORD)}>
              Sign in with Discord
            </button>
          </p>
        </>
      ) : (
        <>
          <p className="text-muted">
            You have been invited to the Staff of WGA Raid Hub. An Owner or Admin approves you after you accept.
          </p>
          <p>
            <button
              type="button"
              className="button button-primary"
              disabled={accept.isPending}
              onClick={() => accept.mutate()}
            >
              {accept.isPending ? 'Accepting…' : 'Accept the invite'}
            </button>
          </p>
          {accept.isError && (
            <p className="form-error" role="alert">
              {errorMessage(accept.error)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
