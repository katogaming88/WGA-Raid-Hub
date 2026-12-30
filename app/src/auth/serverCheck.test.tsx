import { describe, it, expect, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember, fakeSession, seededHandlers } from '../test/fakeSupabase';
import { setErrorReporter } from '../lib/errors';

afterEach(() => setErrorReporter(null));

const BACK = { authReturn: { intent: 'connect-discord' as const, error: null } };
const WARNING = /isn’t in We Go Again’s Discord/;
type Answer = { data?: unknown; error?: { message: string } };

const back = (path: string, answer: Answer) => {
  const session = fakeSession({ battlenet: 'Katorri#1', discord: { id: 'd', name: 'oldalt123' } });
  return renderApp(path, { ...asMember({ ...seededHandlers(), session }), invoke: () => answer }, BACK);
};
const invoked = (client: ReturnType<typeof back>['client']) => client.authCalls.filter(([name]) => name === 'invoke');
const says = (inServer: boolean | null) => ({ data: { success: true, inServer, guildName: 'We Go Again' } });

describe('the Discord just connected isn’t in the guild’s server (#2358)', () => {
  it('warns, naming the account, until dismissed', async () => {
    const { client } = back('/g/wga/t/phoenix', says(false));
    const text = await screen.findByText(WARNING);
    expect(text).toHaveTextContent('oldalt123');
    expect(invoked(client)).toEqual([
      ['invoke', ['discord-settings', { body: { action: 'my_membership', guildKey: 'wga' } }]]
    ]);
    expect(screen.getByText('Discord connected as oldalt123.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  it('asks about the invite’s guild on an invite link', async () => {
    const { client } = back('/join/phoenix-abc', says(true));
    await waitFor(() =>
      expect(invoked(client)[0]).toEqual([
        'invoke',
        ['discord-settings', { body: { action: 'my_membership', inviteCode: 'phoenix-abc' } }]
      ])
    );
  });

  it.each([
    ['is in the server', says(true)],
    ['can’t be told', says(null)],
    ['check failed', { error: { message: 'down' } }]
  ])('says nothing when it %s', async (_name, answer) => {
    setErrorReporter(() => {});
    const { client } = back('/g/wga/t/phoenix', answer);
    await waitFor(() => expect(invoked(client)).toHaveLength(1));
    await screen.findByText('Discord connected as oldalt123.');
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
  });

  it('doesn’t ask on Create your guild', async () => {
    const { client } = back('/new-guild', says(false));
    await screen.findByText('Discord connected as oldalt123.');
    expect(invoked(client)).toHaveLength(0);
  });
});
