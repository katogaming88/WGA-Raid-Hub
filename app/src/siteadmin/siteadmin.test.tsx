import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';

// A table read the test answers itself, or undefined to fall through to the seeded world.
type ExtraFrom = (read: Read) => ReturnType<NonNullable<FakeHandlers['from']>> | undefined;
import { likePattern } from './useSiteAdmin';

// Site admin (#1364): Staff only, the last item in the sidebar's Site group.
const KAT = {
  kind: 'staff',
  id: 1,
  person_id: 10,
  rank: 'owner',
  display_name: 'Kat',
  discord_id: '111',
  expires_at: null
};
const REX = {
  kind: 'staff',
  id: 2,
  person_id: 20,
  rank: 'admin',
  display_name: 'Rex',
  discord_id: '222',
  expires_at: null
};
const WAITING = {
  kind: 'waiting',
  id: 7,
  person_id: 30,
  rank: 'moderator',
  display_name: 'Mo',
  discord_id: '333',
  expires_at: null
};

function signedIn(
  siteAdmin: boolean,
  opts: { admins?: unknown[]; rank?: string; settings?: Record<string, unknown>; extraFrom?: ExtraFrom } = {}
): FakeHandlers {
  const base = seededHandlers();
  return {
    ...base,
    session: fakeSession({ discord: { id: 'discord-x', name: 'Someone' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'discord-x' };
      if (name === 'resolve_person')
        return { data: { site_admin: siteAdmin, guild_officer: false, boe_manager: false, teams: [] } };
      if (name === 'staff_list') return { data: opts.admins ?? [KAT, REX] };
      if (name === 'staff_rank') return { data: opts.rank ?? 'owner' };
      if (name === 'staff_make_invite') return { data: 'abc123' };
      if (name.startsWith('admin_')) return { data: null };
      return base.rpc!(name, args);
    },
    from(read) {
      if (read.table === 'site_settings') {
        return {
          data: { maintenance_mode: false, maintenance_message: null, guild_creation_open: false, ...opts.settings }
        };
      }
      return opts.extraFrom?.(read) ?? base.from!(read);
    }
  };
}

const sidebar = () => screen.getByRole('complementary', { name: 'Site' });

describe('the menu item', () => {
  it('is the last item in the Site group, for Staff', async () => {
    renderApp('/g/wga', signedIn(true));
    const link = await within(sidebar()).findByRole('link', { name: 'Site admin' });
    expect(link).toHaveAttribute('href', '/site-admin');
    const site = within(sidebar()).getByRole('heading', { name: 'Site' }).parentElement!;
    const labels = within(site)
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(labels).toEqual([`News v${__APP_VERSION__}`, 'About', 'Help', 'Site admin']);
  });

  it('is not shown to anyone else, and the page stays closed', async () => {
    renderApp('/g/wga/site-admin', signedIn(false));
    expect(await screen.findByText('This page is for Staff.')).toBeInTheDocument();
    expect(within(sidebar()).queryByRole('link', { name: 'Site admin' })).not.toBeInTheDocument();
  });
});

describe('Staff', () => {
  it('lists them with their rank, has no way to add one by Discord ID, and removes one after asking', async () => {
    const { client } = renderApp('/g/wga/site-admin', signedIn(true));
    expect(await screen.findByText('Rex')).toBeInTheDocument();
    expect(screen.getByText('Site Owner')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Discord ID/)).not.toBeInTheDocument();
    // The Owner is never removed here.
    expect(screen.queryByRole('button', { name: 'Remove Kat' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Remove Rex' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['staff_remove', { p_person_id: 20 }]));
  });

  it('makes a link for a rank and shows it once', async () => {
    const { client } = renderApp('/g/wga/site-admin', signedIn(true));
    await userEvent.selectOptions(await screen.findByLabelText('Rank'), 'support');
    await userEvent.click(screen.getByRole('button', { name: 'Make a link' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['staff_make_invite', { p_rank: 'support' }]));
    expect(((await screen.findByLabelText('Link (shown once)')) as HTMLInputElement).value).toContain(
      '/staff-invite/abc123'
    );
  });

  it('offers an Admin link only to the Owner', async () => {
    renderApp('/g/wga/site-admin', signedIn(true, { rank: 'admin' }));
    const rank = await screen.findByLabelText('Rank');
    await waitFor(() => expect(within(rank).queryByRole('option', { name: 'Admin' })).not.toBeInTheDocument());
  });

  it('approves or turns down someone waiting', async () => {
    const { client } = renderApp('/g/wga/site-admin', signedIn(true, { admins: [KAT, WAITING] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Approve Mo' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['staff_approve', { p_invite_id: 7 }]));
    await userEvent.click(screen.getByRole('button', { name: 'Turn down Mo' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['staff_turn_down', { p_invite_id: 7 }]));
  });
});

describe('the Staff invite page', () => {
  it('asks a signed-out visitor to sign in, then a signed-in one to accept, and says they wait', async () => {
    const { client } = renderApp('/staff-invite/abc123', signedIn(false));
    await userEvent.click(await screen.findByRole('button', { name: 'Accept the invite' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['staff_accept_invite', { p_code: 'abc123' }]));
    expect(await screen.findByText(/waiting for an Owner or Admin/)).toBeInTheDocument();
  });
});

describe('site switches', () => {
  it('asks before turning maintenance mode on, and sends the message', async () => {
    const { client } = renderApp('/g/wga/site-admin', signedIn(true));
    await userEvent.type(await screen.findByLabelText('Message visitors see'), 'Back at 9');
    await userEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(client.rpcs.some(([name]) => name === 'admin_set_maintenance_mode')).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Turn on' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['admin_set_maintenance_mode', { p_enabled: true, p_message: 'Back at 9' }])
    );
  });

  it('turns it off without asking when it is on', async () => {
    const { client } = renderApp(
      '/g/wga/site-admin',
      signedIn(true, { settings: { maintenance_mode: true, maintenance_message: 'Down' } })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Turn off' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['admin_set_maintenance_mode', { p_enabled: false, p_message: 'Down' }])
    );
  });

  it('shows guild sign-up as shut, with no control to open it yet', async () => {
    renderApp('/g/wga/site-admin', signedIn(true));
    expect(await screen.findByText('Shut')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sign.?up/i })).not.toBeInTheDocument();
  });
});

describe('look someone up', () => {
  const guild = { name: 'We Go Again', url_key: 'wga' };
  const extraFrom: ExtraFrom = (read) => {
    if (read.table === 'players')
      return {
        data: [
          {
            id: 7,
            name_realm: 'Kae-Tichondrius',
            url_code: 'k7',
            archived_at: null,
            teams: { name: 'Phoenix', slug: 'phoenix', archived_at: null, guilds: guild },
            team_members: { role: 'officer', discord_id: '444444444444444444', archived_at: null }
          }
        ]
      };
    if (read.table === 'teams' && read.filters.some(([op]) => op === 'ilike')) return { data: [] };
    if (read.table === 'guilds' && read.filters.some(([op]) => op === 'ilike')) return { data: [] };
    return undefined;
  };

  it('finds a character by part of its name, with its team, rank and Discord ID', async () => {
    const { client } = renderApp('/g/wga/site-admin', signedIn(true, { extraFrom }));
    await userEvent.type(await screen.findByLabelText('Name to look up'), 'kae');
    await userEvent.click(screen.getByRole('button', { name: 'Look up' }));
    const link = await screen.findByRole('link', { name: 'Kae-Tichondrius' });
    expect(link).toHaveAttribute('href', '/g/wga/t/phoenix/p/k7');
    expect(screen.getByText('Phoenix (We Go Again) · Officer · Discord ID 444444444444444444')).toBeInTheDocument();
    expect(client.reads.find((r) => r.table === 'players')?.filters).toContainEqual(['ilike', 'name_realm', '%kae%']);
  });

  it('turns the team plan on for a team it finds (#1935)', async () => {
    const teams: ExtraFrom = (read) =>
      read.table === 'teams' && read.filters.some(([op]) => op === 'ilike')
        ? { data: [{ id: 1, name: 'Phoenix', slug: 'phoenix', archived_at: null, team_plan: false, guilds: guild }] }
        : read.table === 'players' && read.filters.some(([op]) => op === 'ilike')
          ? { data: [] }
          : extraFrom(read);
    const { client } = renderApp('/g/wga/site-admin', signedIn(true, { extraFrom: teams }));
    await userEvent.type(await screen.findByLabelText('Name to look up'), 'phoe');
    await userEvent.click(screen.getByRole('button', { name: 'Look up' }));
    const box = await screen.findByRole('checkbox', { name: 'Team plan' });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    await waitFor(() => expect(client.rpcs).toContainEqual(['admin_set_team_plan', { p_team_id: 1, p_on: true }]));
  });

  it('matches a typed % or _ as itself', () => {
    expect(likePattern(' 50%_off ')).toBe('%50\\%\\_off%');
  });
});
