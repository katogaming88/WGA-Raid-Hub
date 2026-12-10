import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';
import { memberDetail, memberName, type GuildMember } from './useMembers';

// The guild's Members tab (#1650). The database functions it calls come in a
// migration of their own, so they are answered here.
const MEMBERS: GuildMember[] = [
  {
    person_id: 1,
    display_name: 'Katorri',
    rank: 'owner',
    is_you: true,
    teams: [{ team_id: 1, name: 'Phoenix', rank: 'owner' }],
    last_sign_in: '2026-11-05T12:00:00Z',
    characters: ['Katorri-Stormrage'],
    battletag: 'Kato#1499',
    discord_name: 'Katorri',
    main: 'Katorri-Stormrage'
  },
  {
    person_id: 2,
    display_name: 'Rex',
    rank: 'admin',
    is_you: false,
    teams: [{ team_id: 2, name: 'Hellfire Rollers', rank: 'raider' }],
    last_sign_in: null,
    characters: ['Rexgar-Stormrage'],
    battletag: null,
    discord_name: 'Rex',
    main: null
  },
  {
    person_id: 3,
    display_name: 'Mira',
    rank: 'member',
    is_you: false,
    teams: [],
    last_sign_in: null,
    characters: [],
    battletag: null,
    discord_name: null,
    main: null
  }
];

// `me`: which of MEMBERS is signed in. An Admin or the Owner is a guild
// officer, so the default grids give them the tab.
function signedIn(opts: { me: 1 | 2 | 3; refuse?: string }): FakeHandlers {
  const base = seededHandlers();
  return {
    ...base,
    session: fakeSession({ discord: { id: 'discord-x', name: 'Someone' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'discord-x' };
      if (name === 'resolve_person') {
        return {
          data: {
            site_admin: false,
            guild_officer: opts.me !== 3,
            boe_manager: false,
            // Someone with no team of their own cannot open the guild's pages at all.
            teams: [{ team_id: 1, team_member_id: 1, role: 'raider', characters: [] }]
          }
        };
      }
      if (name === 'guild_members') {
        return { data: MEMBERS.map((m) => ({ ...m, is_you: m.person_id === opts.me })) };
      }
      if (name === 'guild_recruiter_list') {
        return { data: [{ person_id: 2, display_name: 'Rex', code: 'r8t2r8t2', active: true, in_guild: true }] };
      }
      if (name === 'set_guild_recruiter') return { data: 'abcd1234' };
      if (name === 'set_guild_rank' || name === 'transfer_guild_ownership') {
        return opts.refuse ? { data: null, error: { message: opts.refuse } } : { data: null };
      }
      return base.rpc!(name, args);
    }
  };
}

// Opens a person's window from their name in the directory.
async function openPerson(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
  return screen.getByRole('dialog');
}

describe('the Members tab', () => {
  it('lists everyone under their guild rank, and has its own tab', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 1 }));
    const admins = await screen.findByRole('region', { name: 'Admin' });
    expect(within(admins).getByText('Rex', { selector: '.guildsettings-name' })).toBeInTheDocument();
    expect(within(admins).getByText(/Hellfire Rollers/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('(you)')).toBeInTheDocument();
    // A team rank shows only above Raider.
    expect(screen.getByText('Phoenix (Team Owner)')).toBeInTheDocument();
    const rex = await openPerson('Rex');
    expect(within(rex).getByText('Admin')).toBeInTheDocument();
    expect(within(rex).getByText('Never')).toBeInTheDocument();
  });

  it('is closed to someone with no guild rank', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 3 }));
    expect(await screen.findByText("This page is for the guild's Owner and Admins.")).toBeInTheDocument();
  });

  it('lets the Owner promote and demote', async () => {
    const { client } = renderApp('/g/wga/settings/members', signedIn({ me: 1 }));
    const mira = await openPerson('Mira');
    await userEvent.selectOptions(within(mira).getByLabelText('Guild rank'), 'Team Lead');
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['set_guild_rank', { p_guild_id: 1, p_person_id: 3, p_rank: 'team_lead' }])
    );
  });

  it('switches a recruiter on and off', async () => {
    const { client } = renderApp('/g/wga/settings/members', signedIn({ me: 2 }));
    await screen.findByText(/· Recruiter/);
    const rex = within(await openPerson('Rex')).getByLabelText('Recruiter');
    await waitFor(() => expect(rex).toHaveValue('on'));
    await userEvent.selectOptions(rex, 'Off');
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['set_guild_recruiter', { p_guild_id: 1, p_person_id: 2, p_on: false }])
    );
  });

  it('searches by name or character, and filters by guild rank', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 1 }));
    await screen.findByText('Mira', { selector: '.guildsettings-name' });
    await userEvent.type(screen.getByLabelText('Search'), 'rexgar');
    expect(screen.getByText('Rex', { selector: '.guildsettings-name' })).toBeInTheDocument();
    expect(screen.queryByText('Mira', { selector: '.guildsettings-name' })).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Search'));
    await userEvent.selectOptions(screen.getByLabelText('Guild rank'), 'Member');
    expect(screen.getByText('Mira', { selector: '.guildsettings-name' })).toBeInTheDocument();
    expect(screen.queryByText('Rex', { selector: '.guildsettings-name' })).not.toBeInTheDocument();
  });

  it('names people by BattleTag, with the Discord name and main in their window, and finds them by any of the three', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 1 }));
    const kato = await openPerson('Kato#1499');
    expect(within(kato).getByText('Katorri · Katorri-Stormrage')).toBeInTheDocument();
    await userEvent.click(within(kato).getByRole('button', { name: 'Close' }));
    // No Battle.net: the Discord name, nothing underneath. No login at all: their Name.
    expect(within(await openPerson('Rex')).queryByText(/·/)).toBeNull();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(screen.getByText('Mira', { selector: '.guildsettings-name' })).toBeInTheDocument();
    for (const term of ['kato#', 'katorri', 'katorri-storm']) {
      await userEvent.clear(screen.getByLabelText('Search'));
      await userEvent.type(screen.getByLabelText('Search'), term);
      expect(screen.getByText('Kato#1499', { selector: '.guildsettings-name' })).toBeInTheDocument();
      expect(screen.queryByText('Rex', { selector: '.guildsettings-name' })).not.toBeInTheDocument();
    }
  });

  it('names someone with no BattleTag, Discord name or Name by their main, and never "Unnamed" when there is one', () => {
    const bare = { battletag: null, discord_name: null, display_name: 'Unnamed', main: 'Seedraider-Illidan' };
    expect(memberName(bare)).toBe('Seedraider-Illidan');
    expect(memberDetail(bare)).toBe('');
    expect(memberName({ ...bare, main: null })).toBe('Unnamed');
  });

  it('shows an Admin the list but no way to change ranks', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 2 }));
    await screen.findByText('Mira', { selector: '.guildsettings-name' });
    expect(screen.queryByRole('button', { name: /Hand over/ })).not.toBeInTheDocument();
    const mira = await openPerson('Mira');
    expect(within(mira).getByText('Member')).toBeInTheDocument();
    expect(within(mira).queryByLabelText('Guild rank')).not.toBeInTheDocument();
  });

  it('says why when the database refuses a change', async () => {
    renderApp('/g/wga/settings/members', signedIn({ me: 1, refuse: 'Only the guild Owner can do that.' }));
    const mira = await openPerson('Mira');
    await userEvent.selectOptions(within(mira).getByLabelText('Guild rank'), 'Admin');
    expect(await screen.findAllByText(/Only the guild Owner can do that/)).not.toHaveLength(0);
  });
});

describe('handing over ownership', () => {
  it('picks the new Owner and asks for their name typed in before it sends anything', async () => {
    const { client } = renderApp('/g/wga/settings/members', signedIn({ me: 1 }));
    await userEvent.click(await screen.findByRole('button', { name: 'Hand over ownership…' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Hand over ownership' });
    expect(confirm).toBeDisabled();
    await userEvent.selectOptions(within(dialog).getByLabelText('New Owner'), 'Rex');
    await userEvent.type(within(dialog).getByLabelText('Type Rex to confirm'), 'rex');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['transfer_guild_ownership', { p_guild_id: 1, p_person_id: 2 }])
    );
  });
});
