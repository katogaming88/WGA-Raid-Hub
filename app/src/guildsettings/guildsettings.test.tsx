import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';

// Guild settings and New team (#1644): for a guild officer only.
const TEAMS = [
  { id: 1, name: 'Phoenix', slug: 'phoenix', archived_at: null, unlisted: false },
  { id: 2, name: 'Hellfire Rollers', slug: 'hellfire', archived_at: null, unlisted: false },
  { id: 3, name: 'Sandbox', slug: 'sandbox', archived_at: null, unlisted: true },
  { id: 9, name: 'Old Team', slug: 'old-team', archived_at: '2026-01-01T00:00:00Z', unlisted: false }
];

// `memberOf`: team ids the signed-in person is on.
function signedIn(opts: {
  guildOfficer: boolean;
  siteAdmin?: boolean;
  memberOf?: number[];
  // In place of the default guild grid, for a rank without some of it.
  guildPermissions?: string[];
}): FakeHandlers {
  const base = seededHandlers();
  const teams = [...TEAMS];
  return {
    ...base,
    session: fakeSession({ discord: { id: 'discord-x', name: 'Someone' } }),
    // The BoE channels on the Teams tab (#1087): no Discord server picked yet.
    invoke: () => ({ data: { success: true, posts: [], servers: [] } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'discord-x' };
      if (name === 'my_permissions' && opts.guildPermissions) {
        return { data: { team: [], guild: opts.guildPermissions } };
      }
      if (name === 'team_member_ranks') {
        return {
          data: [
            { team_member_id: 1, display_name: 'Olive', rank: 'owner', signed_in: true, battletag: null },
            // #2082: the picker names people by BattleTag first.
            { team_member_id: 2, display_name: 'Raz', rank: 'officer', signed_in: true, battletag: 'Raz#2210' },
            { team_member_id: 3, display_name: 'Listed', rank: 'raider', signed_in: false, battletag: null }
          ]
        };
      }
      if (name === 'change_team_owner') return { data: null };
      if (name === 'resolve_person') {
        return {
          data: {
            site_admin: opts.siteAdmin ?? false,
            guild_officer: opts.guildOfficer,
            boe_manager: false,
            teams: (opts.memberOf ?? []).map((id) => ({
              team_id: id,
              team_member_id: id,
              role: 'raider',
              characters: []
            }))
          }
        };
      }
      if (name === 'create_team') {
        teams.push({ id: 10, name: String(args['p_name']), slug: 'new-team', archived_at: null, unlisted: false });
        return { data: [{ team_id: 10, team_key: 'new-team' }] };
      }
      const extra = teams.find((t) => t.id >= 3 && t.slug === args['p_team_key']);
      if (name === 'resolve_address' && extra) {
        return {
          data: [
            {
              guild_id: 1,
              guild_key: 'wga',
              team_id: extra.id,
              team_key: extra.slug,
              is_canonical: true,
              player_id: null
            }
          ]
        };
      }
      if (name.startsWith('set_team_') || name === 'update_team') return { data: null };
      return base.rpc!(name, args);
    },
    from(read) {
      if (read.table === 'teams') return { data: [...teams] };
      return base.from!(read);
    }
  };
}

const sidebar = () => screen.getByRole('complementary', { name: 'Site' });

describe('who sees Guild settings and New team', () => {
  it('a guild officer gets the sidebar item, the page and New team in the picker', async () => {
    renderApp('/g/wga', signedIn({ guildOfficer: true }));
    const link = await within(sidebar()).findByRole('link', { name: 'Guild settings' });
    expect(link).toHaveAttribute('href', '/g/wga/settings');
    await userEvent.click(within(sidebar()).getByRole('button', { name: /switch team|Choose a team/ }));
    expect(within(sidebar()).getByRole('button', { name: 'New team' })).toBeInTheDocument();
  });

  it('Staff without the guild officer grant, and raiders, see neither, and the page stays closed', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: false, siteAdmin: true, memberOf: [1] }));
    expect(await screen.findByText('This page is for guild officers.')).toBeInTheDocument();
    expect(within(sidebar()).queryByRole('link', { name: 'Guild settings' })).not.toBeInTheDocument();
    expect(within(sidebar()).queryByRole('button', { name: 'New team' })).not.toBeInTheDocument();
  });

  it('/settings opens the first tab', async () => {
    renderApp('/g/wga/settings', signedIn({ guildOfficer: true }));
    expect(await screen.findByRole('heading', { name: 'Teams' })).toBeInTheDocument();
  });
});

describe('the order of the teams (#2372)', () => {
  it('saves every team in the new order, moves the row, and keeps the focus on it', async () => {
    const handlers = signedIn({ guildOfficer: true });
    let teams = [...TEAMS];
    const sent: unknown[] = [];
    const { rpc, from } = handlers;
    handlers.rpc = (name, args) => {
      if (name !== 'set_guild_team_order') return rpc!(name, args);
      sent.push(args);
      teams = (args['p_team_ids'] as number[]).map((id) => TEAMS.find((t) => t.id === id)!);
      return { data: null };
    };
    handlers.from = (read) => (read.table === 'teams' ? { data: [...teams] } : from!(read));
    renderApp('/g/wga/settings/teams', handlers);

    expect(await screen.findByRole('button', { name: 'Move Phoenix up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Old Team down' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Move Hellfire Rollers up' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Hellfire Rollers up' })).toBeDisabled());
    expect(sent).toEqual([{ p_guild_id: 1, p_team_ids: [2, 1, 3, 9] }]);
    // Up is off at the top, so Down takes the focus.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Hellfire Rollers down' })).toHaveFocus());
  });

  it('has no arrows for a rank that may not rename teams', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: false, guildPermissions: ['create_teams'] }));
    expect(await screen.findByText('/g/wga/t/hellfire')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Move / })).not.toBeInTheDocument();
  });
});

describe('a guild rank on no team (#1771)', () => {
  it('opens the guild pages, so a Team Lead can create the team their rank is for', async () => {
    renderApp(
      '/g/wga/settings/teams',
      signedIn({ guildOfficer: false, guildPermissions: ['create_teams', 'edit_own_bio'] })
    );
    expect(await screen.findByRole('heading', { name: 'Teams' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'New team' })).toBeInTheDocument();
  });

  it('still sends someone with no rank and no team to the front page', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: false, guildPermissions: [] }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Teams' })).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'New team' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/This page is for guild officers/);
  });
});

describe('Change Team Owner', () => {
  it('hands the team to someone on it who has signed in', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await user.click(await screen.findByRole('button', { name: 'Change Team Owner of Phoenix' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Change Team Owner of Phoenix' }));
    expect(await dialog.findByText(/Olive is the Team Owner now, and becomes an Officer/)).toBeInTheDocument();
    const box = dialog.getByRole('combobox', { name: 'New Team Owner' });
    expect(within(box).queryByRole('option', { name: 'Olive' })).not.toBeInTheDocument();
    expect(within(box).getByRole('option', { name: /Listed/ })).toBeDisabled();
    const save = dialog.getByRole('button', { name: 'Change Team Owner' });
    expect(save).toBeDisabled();
    await user.selectOptions(box, 'Raz#2210');
    await user.click(save);
    expect(await screen.findByText("Raz#2210 is now Phoenix's Team Owner.")).toBeInTheDocument();
    expect(client.rpcs).toContainEqual(['change_team_owner', { p_team_id: 1, p_team_member_id: 2 }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('is not offered on an archived team, or to a rank without the permission', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await screen.findByRole('button', { name: 'Change Team Owner of Phoenix' });
    expect(screen.queryByRole('button', { name: 'Change Team Owner of Old Team' })).not.toBeInTheDocument();
  });

  it('is hidden from someone who can manage teams but not change owners', async () => {
    renderApp(
      '/g/wga/settings/teams',
      signedIn({
        guildOfficer: true,
        guildPermissions: ['create_teams', 'rename_archive_teams', 'edit_guild_profile', 'view_every_team']
      })
    );
    await screen.findByRole('button', { name: 'Rename Phoenix' });
    expect(screen.queryByRole('button', { name: /Change Team Owner/ })).not.toBeInTheDocument();
  });
});

describe('the Teams list', () => {
  it('shows every team with its address, the unlisted and the archived marked', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    const sandbox = (await screen.findByText('Sandbox', { selector: '.guildsettings-name' })).closest('li')!;
    expect(within(sandbox).getByText('/g/wga/t/sandbox')).toBeInTheDocument();
    expect(within(sandbox).getByText(/Unlisted/, { selector: 'span.text-muted' })).toBeInTheDocument();
    const old = screen.getByText('Old Team', { selector: '.guildsettings-name' }).closest('li')!;
    expect(within(old).getByText('(archived)')).toBeInTheDocument();
    expect(within(old).getByRole('button', { name: /Bring back/ })).toBeInTheDocument();
  });

  it('unlists a team from its switch', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Unlisted: Phoenix' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['set_team_unlisted', { p_team_id: 1, p_unlisted: true }]));
  });

  it('renames a team, sending its address as it is', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Phoenix' }));
    const dialog = screen.getByRole('dialog');
    const input = within(dialog).getByLabelText('Team name');
    await userEvent.clear(input);
    await userEvent.type(input, 'Phoenix Rising');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['update_team', { p_team_id: 1, p_name: 'Phoenix Rising', p_key: 'phoenix' }])
    );
  });

  it('changes an address, sending the name as it is', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await userEvent.click(await screen.findByRole('button', { name: 'Change address of Phoenix' }));
    const dialog = screen.getByRole('dialog');
    const input = within(dialog).getByLabelText('Address');
    await userEvent.clear(input);
    await userEvent.type(input, 'fire');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['update_team', { p_team_id: 1, p_name: 'Phoenix', p_key: 'fire' }])
    );
  });

  it('archives only once the team name is typed in, and brings one back at once', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await userEvent.click(await screen.findByRole('button', { name: 'Archive Phoenix' }));
    const dialog = screen.getByRole('dialog');
    const archive = within(dialog).getByRole('button', { name: 'Archive team' });
    expect(archive).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Type Phoenix to confirm'), 'phoenix');
    await userEvent.click(archive);
    await waitFor(() => expect(client.rpcs).toContainEqual(['set_team_archived', { p_team_id: 1, p_archived: true }]));

    await userEvent.click(await screen.findByRole('button', { name: 'Bring back Old Team' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['set_team_archived', { p_team_id: 9, p_archived: false }]));
  });
});

describe('New team', () => {
  it('asks only for a name, adds the team and lands on it', async () => {
    const { client } = renderApp('/g/wga', signedIn({ guildOfficer: true }));
    await userEvent.click(await within(sidebar()).findByRole('button', { name: /switch team|Choose a team/ }));
    await userEvent.click(within(sidebar()).getByRole('button', { name: 'New team' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
    await userEvent.type(within(dialog).getByLabelText('Team name'), 'Dungeons');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add team' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['create_team', { p_guild_id: 1, p_name: 'Dungeons' }]));
    expect(await within(sidebar()).findByRole('button', { name: 'Dungeons, switch team' })).toBeInTheDocument();
  });

  it('refuses an empty name without asking the database', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    await userEvent.click(await screen.findByRole('button', { name: 'New team' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add team' }));
    expect(await screen.findByText('Give the team a name of up to 60 characters.')).toBeInTheDocument();
    expect(client.rpcs.some(([name]) => name === 'create_team')).toBe(false);
  });
});

describe('unlisted teams', () => {
  const switcherTeams = async () => {
    await userEvent.click(await within(sidebar()).findByRole('button', { name: /switch team|Choose a team/ }));
    return within(sidebar())
      .getAllByRole('link')
      .map((a) => a.textContent);
  };

  it('are left out of the switcher for someone not on them, a guild officer included', async () => {
    renderApp('/g/wga', signedIn({ guildOfficer: true }));
    const names = await switcherTeams();
    expect(names).toContain('Phoenix');
    expect(names).not.toContain('Sandbox');
  });

  it('are left off Guild home for someone not on them', async () => {
    renderApp('/g/wga', signedIn({ guildOfficer: true }));
    const main = screen.getByRole('main');
    expect(await within(main).findByRole('row', { name: /^Phoenix/ })).toBeInTheDocument();
    expect(within(main).queryByText('Sandbox')).not.toBeInTheDocument();
  });

  it('show in the switcher of their own members', async () => {
    renderApp('/g/wga', signedIn({ guildOfficer: false, memberOf: [3] }));
    await waitFor(async () => expect(await switcherTeams()).toContain('Sandbox'));
  });

  it('still open by their address', async () => {
    renderApp('/g/wga/t/sandbox', signedIn({ guildOfficer: true }));
    expect(await within(sidebar()).findByRole('button', { name: 'Sandbox, switch team' })).toBeInTheDocument();
  });
});

describe('the BoE sales switch (#2021)', () => {
  it('lets a guild officer turn the BoE sales page off', async () => {
    const { client } = renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: true }));
    const box = await screen.findByRole('checkbox', { name: 'The guild uses the BoE sales page' });
    expect(box).toBeChecked();
    await userEvent.click(box);
    await waitFor(() => expect(client.rpcs).toContainEqual(['set_guild_boe_sales', { p_guild_id: 1, p_on: false }]));
  });

  it('is not shown without Edit BoE payout settings', async () => {
    renderApp('/g/wga/settings/teams', signedIn({ guildOfficer: false, guildPermissions: ['create_teams'] }));
    await screen.findByRole('heading', { level: 1, name: 'Teams' });
    expect(screen.queryByRole('checkbox', { name: 'The guild uses the BoE sales page' })).not.toBeInTheDocument();
  });
});

describe('the BoE post channels (#1087)', () => {
  const channel = (id: string, name: string, missing: string[] = []) => ({ id, name, category: 'Guild', missing });
  const WGA = {
    id: '100000000000000001',
    name: 'We Go Again',
    channels: [
      channel('500000000000000001', 'boe-finds'),
      channel('500000000000000002', 'boe-sales'),
      channel('500000000000000003', 'officers', ['Send Messages'])
    ]
  };
  const FINDS = { kind: 'boe_found', server_id: WGA.id, channel_id: '500000000000000001' };
  const open = (answer: unknown, invokes: unknown[] = []) => {
    const base = signedIn({ guildOfficer: true });
    return renderApp('/g/wga/settings/teams', {
      ...base,
      rpc: (name, args) => (name === 'set_guild_discord_post' ? { data: null } : base.rpc!(name, args)),
      invoke(_name, args) {
        invokes.push((args as { body: unknown }).body);
        return { data: answer };
      }
    });
  };
  const finds = () => screen.findByRole('combobox', { name: 'Finds channel' });
  const sales = () => screen.findByRole('combobox', { name: 'Sales channel' });
  const row = (name: string) => within(screen.getByRole('group', { name }));

  it('shows what is saved, and saves a newly picked channel with the server it is in', async () => {
    const { client } = open({ posts: [FINDS], servers: [WGA] });
    expect(await finds()).toHaveDisplayValue('#boe-finds');
    expect(await sales()).toHaveDisplayValue('Off: don’t post');
    await userEvent.selectOptions(await sales(), '#boe-sales');
    await userEvent.click(row('Sales').getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'set_guild_discord_post',
        { p_guild_id: 1, p_kind: 'boe_sold', p_server_id: WGA.id, p_channel_id: '500000000000000002' }
      ])
    );
  });

  it('Off saves no channel', async () => {
    const { client } = open({ posts: [FINDS], servers: [WGA] });
    await userEvent.selectOptions(await finds(), 'Off: don’t post');
    await userEvent.click(row('Finds').getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'set_guild_discord_post',
        { p_guild_id: 1, p_kind: 'boe_found', p_server_id: null, p_channel_id: null }
      ])
    );
  });

  it('sends a test to the picked channel, saved or not', async () => {
    const invokes: unknown[] = [];
    open({ posts: [], servers: [WGA] }, invokes);
    const button = async () => row('Sales').getByRole('button', { name: /Send a test/ });
    await sales();
    expect(await button()).toBeDisabled();
    await userEvent.selectOptions(await sales(), '#boe-sales');
    await userEvent.click(await button());
    await waitFor(() =>
      expect(invokes).toContainEqual({
        guildId: 1,
        action: 'guild_test',
        kind: 'boe_sold',
        channelId: '500000000000000002'
      })
    );
  });

  it('a channel the bot can’t post in says what to fix and can’t be saved', async () => {
    open({ posts: [], servers: [WGA] });
    await userEvent.selectOptions(await finds(), '#officers');
    expect(row('Finds').getByText(/The bot can't post here.*Send Messages on/)).toBeInTheDocument();
    expect(row('Finds').getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('a deleted channel says so, and can be turned off', async () => {
    open({ posts: [{ ...FINDS, channel_id: '500000000000000009' }], servers: [WGA] });
    expect(await finds()).toHaveDisplayValue('A channel that’s gone');
    expect(row('Finds').getByText(/can’t post in this channel any more/)).toBeInTheDocument();
    await userEvent.selectOptions(await finds(), 'Off: don’t post');
    expect(row('Finds').getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('a saved channel can be turned off after the last team leaves its server', async () => {
    const { client } = open({ posts: [FINDS], servers: [] });
    await userEvent.selectOptions(await finds(), 'Off: don’t post');
    await userEvent.click(row('Finds').getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'set_guild_discord_post',
        { p_guild_id: 1, p_kind: 'boe_found', p_server_id: null, p_channel_id: null }
      ])
    );
  });

  it('with no Discord server on any team, says where to pick one', async () => {
    open({ posts: [], servers: [] });
    expect(await screen.findByText(/first pick a server on one of your teams/)).toBeInTheDocument();
  });
});
