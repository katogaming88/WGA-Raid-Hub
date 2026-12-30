// /sync/link (#1452): an officer approves the Raid Hub Sync on their
// computer. The Sync app opens this page; Approve hands it a one-time code,
// which it trades for its own device key. Nothing secret passes through the
// page: the key is made by the sync Edge Function and goes only to the app.
import { useState } from 'react';
import { useLocation } from 'react-router';
import { BATTLENET, DISCORD, useSession } from '../auth/session';
import { useSupabaseMutation } from '../data/query';
import { handoff, readLinkRequest, returnAddress } from './link';
import './sync.css';

export function SyncLinkPage() {
  const { search } = useLocation();
  const request = readLinkRequest(search);
  const { user, signIn } = useSession();
  const [left, setLeft] = useState<'approved' | 'cancelled' | null>(null);
  const approve = useSupabaseMutation<string, void>(
    (client) =>
      client.rpc('create_sync_link_code', {
        p_challenge: request!.challenge,
        p_device_name: request!.device,
        p_device_system: request!.system
      }),
    {
      key: ['create_sync_link_code'],
      refreshes: [['my_sync_devices']],
      onSuccess: (code) => {
        setLeft('approved');
        handoff.go(returnAddress(request!.port, { code }));
      }
    }
  );

  const heading = <h1>Link the Raid Hub Sync</h1>;

  if (!request) {
    return (
      <section className="sync-card">
        {heading}
        <p>This link is missing something the Sync app should have sent. Start the link again from the Sync app.</p>
      </section>
    );
  }
  if (!user) {
    return (
      <section className="sync-card">
        {heading}
        <p>Sign in to link the Sync app on {request.device} to your Raid Hub account.</p>
        <p>If you used the old Raid Hub, choose Discord. That&rsquo;s the account with your teams on it.</p>
        <p>
          {/* Discord leads here, not Battle.net: at launch an officer's account is their old Discord one (#2370). */}
          <button type="button" className="button button-primary" onClick={() => void signIn(DISCORD)}>
            Sign in with Discord
          </button>{' '}
          <button type="button" className="button" onClick={() => void signIn(BATTLENET)}>
            Sign in with Battle.net
          </button>
        </p>
      </section>
    );
  }
  if (left) {
    return (
      <section className="sync-card">
        {heading}
        <p role="status">
          {left === 'approved'
            ? 'Linked. You can close this tab and go back to the Sync app.'
            : 'Cancelled. Nothing was linked. You can close this tab.'}
        </p>
      </section>
    );
  }

  const cancel = () => {
    setLeft('cancelled');
    handoff.go(returnAddress(request.port, { error: 'cancelled' }));
  };

  return (
    <section className="sync-card">
      {heading}
      <p>The Sync app on this computer will act for your account:</p>
      <ul className="sync-does">
        <li>Write your teams&rsquo; loot priority into the game</li>
        <li>Upload loot after a raid</li>
        <li>Upload the team&rsquo;s weekly data the addon gathers</li>
      </ul>
      <dl className="sync-facts">
        <dt>Device</dt>
        <dd>
          {request.device} ({request.system})
        </dd>
        <dt>Signed in as</dt>
        <dd>{user.name}</dd>
      </dl>
      <p className="text-muted">
        It can do this for teams where you&rsquo;re on the loot council, and it stops for a team as soon as you
        aren&rsquo;t. You can unlink it from your profile at any time.
      </p>
      {approve.isError && (
        <p className="form-error" role="alert">
          {approve.error.message}
        </p>
      )}
      <div className="sync-actions">
        <button type="button" className="button" onClick={cancel} disabled={approve.isPending}>
          Cancel
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => approve.mutate()}
          disabled={approve.isPending}
        >
          Approve
        </button>
      </div>
    </section>
  );
}
