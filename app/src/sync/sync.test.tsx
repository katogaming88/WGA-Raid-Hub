import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers } from '../test/fakeSupabase';
import { handoff, readLinkRequest, returnAddress } from './link';

// The Sync app's link page (#1452): what it reads from the address, where the
// answer goes (only 127.0.0.1), sign-in first, Approve and Cancel.

const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const LINK = `/sync/link?device=KATO&system=Windows&challenge=${CHALLENGE}&port=51234`;

// The link code answer on top of the seeded world's own reads.
const signedIn = (code?: string) => {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Katorri#1', discord: { id: 'd', name: 'Katorri' } }),
    rpc: (name, args) => (name === 'create_sync_link_code' && code ? { data: code } : base.rpc!(name, args))
  });
};

afterEach(() => vi.restoreAllMocks());

describe('readLinkRequest', () => {
  it('reads a whole request', () => {
    expect(readLinkRequest(LINK.slice(LINK.indexOf('?')))).toEqual({
      device: 'KATO',
      system: 'Windows',
      challenge: CHALLENGE,
      port: 51234
    });
  });

  it('refuses a missing device, a short challenge and a port out of range', () => {
    expect(readLinkRequest(`?system=Windows&challenge=${CHALLENGE}&port=51234`)).toBeNull();
    expect(readLinkRequest('?device=KATO&system=Windows&challenge=short&port=51234')).toBeNull();
    expect(readLinkRequest(`?device=KATO&system=Windows&challenge=${CHALLENGE}&port=80`)).toBeNull();
    expect(readLinkRequest(`?device=KATO&system=Windows&challenge=${CHALLENGE}&port=evil.com`)).toBeNull();
    expect(readLinkRequest(`?device=KATO&system=Windows&challenge=${CHALLENGE}&port=1e4`)).toBeNull();
  });

  it('only ever answers to 127.0.0.1', () => {
    expect(returnAddress(51234, { code: 'abc' })).toBe('http://127.0.0.1:51234/callback?code=abc');
    expect(returnAddress(51234, { error: 'cancelled' })).toBe('http://127.0.0.1:51234/callback?error=cancelled');
  });
});

describe('/sync/link', () => {
  it('asks a signed-out visitor to sign in first', async () => {
    renderApp(LINK);
    expect(await screen.findByRole('heading', { name: 'Link the Raid Hub Sync' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Link the Raid Hub Sync' }).closest('section')!;
    expect(within(card).getByRole('button', { name: 'Sign in with Battle.net' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  // Battle.net alone made a new, empty account for an officer who only ever used Discord (#2370).
  it('offers Discord too, and says who should choose it', async () => {
    const { client } = renderApp(LINK);
    const card = (await screen.findByRole('heading', { name: 'Link the Raid Hub Sync' })).closest('section')!;
    expect(within(card).getByText(/If you used the old Raid Hub, choose Discord/)).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Sign in with Discord' }));
    expect(client.authCalls[0]).toEqual(['signInWithOAuth', expect.objectContaining({ provider: 'discord' })]);
  });

  it('says to start again when the request is incomplete', async () => {
    renderApp('/sync/link?device=KATO', signedIn());
    expect(await screen.findByText(/Start the link again from the Sync app/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('shows the device and the account, and Approve hands the code to the Sync app', async () => {
    const go = vi.spyOn(handoff, 'go').mockImplementation(() => {});
    const { client } = renderApp(LINK, signedIn('the-code'));
    expect(await screen.findByText('KATO (Windows)')).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Link the Raid Hub Sync' }).closest('section')!;
    expect(within(card).getByText('Katorri')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText(/Linked\. You can close this tab/)).toBeInTheDocument();
    expect(client.rpcs).toContainEqual([
      'create_sync_link_code',
      { p_challenge: CHALLENGE, p_device_name: 'KATO', p_device_system: 'Windows' }
    ]);
    expect(go).toHaveBeenCalledWith('http://127.0.0.1:51234/callback?code=the-code');
  });

  it('Cancel tells the Sync app and links nothing', async () => {
    const go = vi.spyOn(handoff, 'go').mockImplementation(() => {});
    const { client } = renderApp(LINK, signedIn());
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(/Cancelled\. Nothing was linked/)).toBeInTheDocument();
    expect(go).toHaveBeenCalledWith('http://127.0.0.1:51234/callback?error=cancelled');
    expect(client.rpcs.map(([n]) => n)).not.toContain('create_sync_link_code');
  });
});
