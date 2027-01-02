import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';
import { setErrorReporter } from '../lib/errors';
import { can, toAccess, NO_ACCESS, type Access } from './access';
import { isAlreadyLinked, loadInitialSession, readAuthError, userFromSession, withoutAuthError } from './session';
import type { Session } from '@supabase/supabase-js';

afterEach(() => setErrorReporter(null));

const OFFICER = fakeSession({ battlenet: 'Kato#1499', discord: { id: 'discord-officer-1', name: 'Phoenix Officer' } });

// The seeded world, signed in as someone resolve_person() describes.
function signedIn(session: unknown, person: unknown, extra: FakeHandlers = {}): FakeHandlers {
  const base = seededHandlers();
  return {
    ...base,
    session,
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: person ? 'discord-x' : null };
      if (name === 'resolve_person') return { data: person };
      return base.rpc!(name, args);
    },
    ...extra
  };
}

type PersonCharacter = { player_id: number; name_realm: string; url_code: string; archived_at: string | null };

const person = (
  role: string,
  characters: PersonCharacter[] = [
    { player_id: 1, name_realm: 'Seedofficer-Illidan', url_code: 'abc', archived_at: null }
  ]
) => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [{ team_id: 1, team_member_id: 1, role, characters }]
});

const sidebar = () => screen.getByRole('complementary', { name: 'Site' });

describe('signed out', () => {
  it('offers Battle.net first and Discord second, and Battle.net starts an OAuth sign-in back to this page', async () => {
    const { client } = renderApp('/news');
    await screen.findByRole('heading', { level: 1, name: 'News' });
    await userEvent.click(within(sidebar()).getByRole('button', { name: 'Sign in with Battle.net' }));
    expect(within(sidebar()).getByRole('button', { name: 'Sign in with Discord' })).toBeInTheDocument();
    expect(client.authCalls[0]).toEqual([
      'signInWithOAuth',
      { provider: 'custom:battlenet', options: { redirectTo: 'http://localhost:3000/' } }
    ]);
  });
});

describe('Discord’s own screen on sign-in (#2357)', () => {
  afterEach(() => localStorage.clear());
  const discordPrompt = async () => {
    const { client } = renderApp('/news');
    await screen.findByRole('heading', { level: 1, name: 'News' });
    await userEvent.click(within(sidebar()).getByRole('button', { name: 'Sign in with Discord' }));
    return client.authCalls[0]?.[1];
  };
  const prompt = (value: string) => ({ options: { queryParams: { prompt: value } } });

  it('is skipped on an ordinary sign-in', async () => {
    expect(await discordPrompt()).toMatchObject(prompt('none'));
  });

  it('shows after signing out, until someone is signed in again', async () => {
    const { view } = renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')));
    await userEvent.click(await within(sidebar()).findByRole('button', { name: 'Sign out' }));
    await within(sidebar()).findByRole('button', { name: 'Sign in with Discord' });
    view.unmount();
    expect(await discordPrompt()).toMatchObject(prompt('consent'));
    cleanup();
    const client = { auth: { getSession: async () => ({ data: { session: OFFICER }, error: null }) } };
    await loadInitialSession(client as never, { pathname: '/', search: '', hash: '' } as Location);
    expect(await discordPrompt()).toMatchObject(prompt('none'));
  });
});

describe('signed in', () => {
  it('shows who is signed in with their role and main on this team', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')));
    expect(await within(sidebar()).findByText('Officer · Seedofficer')).toBeInTheDocument();
    expect(within(sidebar()).getByText('Phoenix Officer')).toBeInTheDocument();
  });

  it('loads roles through resolve_person() with the id current_discord_id() answers', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')));
    await within(sidebar()).findByText('Officer · Seedofficer');
    expect(client.rpcs).toContainEqual(['resolve_person', { p_discord_id: 'discord-x' }]);
  });

  it('opens officer pages and the Officer group for an officer of this team', async () => {
    renderApp('/g/wga/t/phoenix/officer/reports/performance', signedIn(OFFICER, person('officer')));
    expect(await screen.findByRole('heading', { level: 1, name: 'Performance trends' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Officer' })).toBeInTheDocument();
  });

  it('shows the officer menu as groups, one open at a time (#869)', async () => {
    renderApp('/g/wga/t/phoenix/officer/priority', signedIn(OFFICER, person('officer')));
    const loot = await screen.findByRole('button', { name: 'Loot' });
    expect(loot).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Reassign' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(loot).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: 'Danger zone' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Reassign' })).not.toBeInTheDocument();
  });

  it('closes an open officer group on leaving for a page outside it', async () => {
    // A page with no Help guide of its own, so the Help link goes to the Help page.
    renderApp('/g/wga/t/phoenix/officer/reports/performance', signedIn(OFFICER, person('officer')));
    const settings = await screen.findByRole('button', { name: 'Settings' });
    await userEvent.click(settings);
    expect(settings).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(within(sidebar()).getByRole('link', { name: 'Help' }));
    await screen.findByRole('heading', { level: 1, name: 'Help' });
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Loot' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('gives a guild Admin on another team Attendance, read-only (#1703)', async () => {
    const base = signedIn(OFFICER, person('raider'));
    const admin: FakeHandlers = {
      ...base,
      rpc: (name, args) =>
        name === 'my_permissions' ? { data: { team: [], guild: ['view_every_team'] } } : base.rpc!(name, args)
    };
    renderApp('/g/wga/t/phoenix/officer/attendance', admin);
    await screen.findByRole('heading', { level: 1, name: 'Manage attendance' });
    expect(screen.getByRole('link', { name: 'Attendance' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Refresh from WCL' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Commit Attendance Scores' })).not.toBeInTheDocument();
  });

  it('keeps officer pages closed to a raider, naming the team', async () => {
    renderApp('/g/wga/t/phoenix/officer/priority', signedIn(OFFICER, person('raider')));
    expect(await screen.findByText('This page is for officers of Phoenix.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Officer' })).not.toBeInTheDocument();
  });

  it('shows each rank only the officer pages its permissions allow (#1649)', async () => {
    const menu = () => screen.getAllByRole('button').map((b) => b.textContent);
    // An Officer holds every team permission: all four groups.
    const officer = renderApp('/g/wga/t/phoenix/roster', signedIn(OFFICER, person('officer')));
    await screen.findByRole('heading', { name: 'Officer' });
    expect(menu()).toEqual(expect.arrayContaining(['Loot', 'Reports', 'Settings']));
    expect(screen.getByRole('link', { name: 'Attendance' })).toBeVisible();
    officer.view.unmount();

    // An Assistant has the roster, calendar, attendance and report tools and no
    // loot import.
    const assistant = renderApp('/g/wga/t/phoenix/officer/reports/performance', signedIn(OFFICER, person('assistant')));
    await screen.findByRole('heading', { name: 'Officer' });
    expect(menu()).toEqual(expect.arrayContaining(['Reports']));
    expect(screen.getByRole('link', { name: 'Attendance' })).toBeVisible();
    // Settings keeps only General, for its Invite link (edit_roster, #1735), none of the team's own settings.
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('link', { name: 'General' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Season' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Danger zone' })).not.toBeInTheDocument();
    // Loot keeps Priority and Reviews (view_loot) but not Import or Reassign.
    await userEvent.click(screen.getByRole('button', { name: 'Loot' }));
    expect(screen.getByRole('link', { name: 'Priority' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Import' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reassign' })).not.toBeInTheDocument();
    assistant.view.unmount();

    // The Import page itself is closed to the Assistant.
    const closed = renderApp('/g/wga/t/phoenix/officer/import', signedIn(OFFICER, person('assistant')));
    expect(await screen.findByText('This page is for officers of Phoenix.')).toBeInTheDocument();
    closed.view.unmount();

    // A Raider has none of it.
    renderApp('/g/wga/t/phoenix/roster', signedIn(OFFICER, person('raider')));
    await screen.findByRole('heading', { level: 1, name: 'Roster' });
    expect(screen.queryByRole('heading', { name: 'Officer' })).not.toBeInTheDocument();
  });

  it('does not carry an officer role on one team to another team', async () => {
    renderApp('/g/wga/t/hellfire/officer/priority', signedIn(OFFICER, person('officer')));
    expect(await screen.findByText('This page is for officers of Hellfire Rollers.')).toBeInTheDocument();
  });

  it('shows the access error in the sidebar with a retry, rather than hiding it', async () => {
    setErrorReporter(() => {});
    renderApp(
      '/g/wga/t/phoenix',
      signedIn(OFFICER, person('officer'), {
        rpc: (name) => (name === 'current_discord_id' ? { error: { message: 'boom' } } : { data: [] })
      })
    );
    expect(await within(sidebar()).findByText('Could not load your access')).toBeInTheDocument();
    expect(within(sidebar()).getByRole('button', { name: 'Retry loading access' })).toBeInTheDocument();
  });

  it('signs out', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')));
    await userEvent.click(await within(sidebar()).findByRole('button', { name: 'Sign out' }));
    expect(client.authCalls).toContainEqual(['signOut', undefined]);
    expect(await within(sidebar()).findByRole('button', { name: 'Sign in with Battle.net' })).toBeInTheDocument();
  });
});

describe('keeping both logins on one account', () => {
  const BATTLENET_ONLY = fakeSession({ battlenet: 'Aeglos#1234' });
  const DISCORD_ONLY = fakeSession({ discord: { id: 'd', name: 'Aeglos' } });

  it('asks a Battle.net-only account to connect Discord', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(BATTLENET_ONLY, null));
    await userEvent.click(await screen.findByRole('button', { name: 'Connect Discord' }));
    expect(client.authCalls[0]).toEqual([
      'linkIdentity',
      // Discord's screen always shows, so they see which account it is (#2357).
      { provider: 'discord', options: { redirectTo: 'http://localhost:3000/', queryParams: { prompt: 'consent' } } }
    ]);
  });

  it('says which Discord account was connected', async () => {
    const both = fakeSession({ battlenet: 'Aeglos#1234', discord: { id: 'd', name: 'Aeglos' } });
    both.user.identities[1]!.identity_data.full_name = 'oldalt123';
    renderApp('/g/wga/t/phoenix', signedIn(both, person('raider')), {
      authReturn: { intent: 'connect-discord', error: null }
    });
    expect(await screen.findByText('Discord connected as Aeglos (oldalt123).')).toBeInTheDocument();
  });

  it('warns that the browser’s Discord account is the one used', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(BATTLENET_ONLY, null));
    expect(await screen.findByText(/signed in to in this browser/)).toBeInTheDocument();
    expect(screen.getByText(/press “Not you\?” to switch/)).toBeInTheDocument();
  });

  it('asks a Discord-only account to connect Battle.net', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(DISCORD_ONLY, person('raider')));
    await userEvent.click(await screen.findByRole('button', { name: 'Connect Battle.net' }));
    expect(client.authCalls[0]?.[1]).toMatchObject({ provider: 'custom:battlenet' });
  });

  it('asks nothing of an account with both', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')));
    await within(sidebar()).findByText('Officer · Seedofficer');
    expect(screen.queryByRole('button', { name: /^Connect/ })).not.toBeInTheDocument();
  });

  it('switches an empty Battle.net account to Discord: removes it, signs out locally, signs in with Discord', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(BATTLENET_ONLY, null));
    const trigger = await screen.findByRole('button', { name: 'Already use WGA Raid Hub with Discord?' });
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Use your Discord account' });
    expect(within(dialog).getByRole('button', { name: 'Switch to my Discord account' })).toHaveFocus();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Switch to my Discord account' }));
    await waitFor(() =>
      expect(client.authCalls.map(([name]) => name)).toEqual(['invoke', 'signOut', 'signInWithOAuth'])
    );
    expect(client.authCalls[0]).toEqual(['invoke', ['discard-empty-account', { method: 'POST' }]]);
    expect(client.authCalls[1]).toEqual(['signOut', { scope: 'local' }]);
    expect(client.authCalls[2]?.[1]).toMatchObject({
      provider: 'discord',
      options: { queryParams: { prompt: 'consent' } }
    });
  });

  it('keeps the account and says why when the switch is refused', async () => {
    setErrorReporter(() => {});
    const { client } = renderApp(
      '/g/wga/t/phoenix',
      signedIn(BATTLENET_ONLY, null, {
        invoke: () => ({ error: { message: 'This account has data attached, so it was kept' } })
      })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Already use WGA Raid Hub with Discord?' }));
    await userEvent.click(screen.getByRole('button', { name: 'Switch to my Discord account' }));
    expect(
      await screen.findByText(/Could not switch to your Discord account: This account has data attached/)
    ).toBeInTheDocument();
    expect(client.authCalls.map(([name]) => name)).toEqual(['invoke']);
  });

  it('offers the switch when connecting Discord was refused because that Discord has an account', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(BATTLENET_ONLY, null), {
      authReturn: { intent: 'connect-discord', error: 'Identity is already linked to another user' }
    });
    expect(await screen.findByRole('dialog', { name: 'Use your Discord account' })).toBeInTheDocument();
  });

  it('finishes a switch by connecting Battle.net to the Discord account it landed on', async () => {
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(DISCORD_ONLY, person('raider')), {
      authReturn: { intent: 'switch-to-discord', error: null }
    });
    expect(await screen.findByText('Signed in with Discord. Connecting Battle.net…')).toBeInTheDocument();
    await waitFor(() => expect(client.authCalls[0]?.[1]).toMatchObject({ provider: 'custom:battlenet' }));
  });

  it('confirms a connection when the person comes back with it', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(OFFICER, person('officer')), {
      authReturn: { intent: 'connect-battlenet', error: null }
    });
    const message = await screen.findByText('Battle.net connected.');
    expect(message.closest('[role="status"]')).not.toBeNull();
  });

  it('explains a Battle.net login that belongs to another account, and keeps the message until dismissed', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(DISCORD_ONLY, person('raider')), {
      authReturn: { intent: 'connect-battlenet', error: 'Identity is already linked to another user' }
    });
    const message = await screen.findByText(/already connected to a different login/);
    const box = message.closest('.status-message') as HTMLElement;
    await userEvent.click(within(box).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/already connected to a different login/)).not.toBeInTheDocument();
  });
});

describe('the switch dialog', () => {
  it('keeps Tab inside, closes on Escape, and returns focus to what opened it', async () => {
    renderApp('/g/wga/t/phoenix', signedIn(fakeSession({ battlenet: 'Aeglos#1234' }), null));
    const trigger = await screen.findByRole('button', { name: 'Already use WGA Raid Hub with Discord?' });
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    for (let i = 0; i < 5; i++) {
      await userEvent.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await userEvent.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('session and access helpers', () => {
  it('reads both logins and the BattleTag off a session', () => {
    const user = userFromSession(OFFICER as unknown as Session);
    expect(user).toMatchObject({
      battleTag: 'Kato#1499',
      hasBattlenet: true,
      hasDiscord: true,
      name: 'Phoenix Officer'
    });
    expect(userFromSession(fakeSession({ battlenet: 'Aeglos#1234' }) as unknown as Session)?.name).toBe('Aeglos');
  });

  it('reads a refused link from the hash or the query', () => {
    expect(readAuthError({ hash: '#error_description=Identity+is+already+linked+to+another+user', search: '' })).toBe(
      'Identity is already linked to another user'
    );
    expect(readAuthError({ hash: '', search: '?error_description=nope' })).toBe('nope');
    expect(readAuthError({ hash: '#access_token=x', search: '' })).toBeNull();
    expect(isAlreadyLinked('Identity is already linked to another user')).toBe(true);
  });

  it('does not report an already-linked refusal as an error (#1748)', async () => {
    const reported: unknown[] = [];
    setErrorReporter((e) => reported.push(e));
    const client = { auth: { getSession: async () => ({ data: { session: null }, error: null }) } };
    const load = (search: string) =>
      loadInitialSession(client as never, { pathname: '/', search, hash: '' } as Location);
    await load('?error_description=Identity+is+already+linked+to+another+user');
    expect(reported).toHaveLength(0);
    await load('?error_description=nope');
    expect(reported).toHaveLength(1);
  });

  it('does not report a cancelled sign-in, and says so plainly', async () => {
    const reported: unknown[] = [];
    setErrorReporter((e) => reported.push(e));
    const error = 'The resource owner or authorization server denied the request';
    const client = { auth: { getSession: async () => ({ data: { session: null }, error: null }) } };
    const search = `?${new URLSearchParams({ error: 'access_denied', error_description: error })}`;
    await loadInitialSession(client as never, { pathname: '/me', search, hash: '' } as Location);
    expect(reported).toHaveLength(0);

    renderApp('/me', seededHandlers(), { authReturn: { intent: 'sign-in', error } });
    expect(await screen.findByText('Sign-in was cancelled. You can try again whenever you like.')).toBeInTheDocument();
    expect(screen.queryByText(/resource owner/)).not.toBeInTheDocument();
  });

  it('strips a refused sign-in from the address, so the next return address does not carry it back', () => {
    expect(
      withoutAuthError({
        pathname: '/g/wga/t/phoenix',
        search:
          '?tab=x&error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked',
        hash: ''
      })
    ).toBe('/g/wga/t/phoenix?tab=x');
    expect(withoutAuthError({ pathname: '/', search: '', hash: '#error=access_denied&error_description=Nope' })).toBe(
      '/'
    );
    expect(withoutAuthError({ pathname: '/roster', search: '?tab=x', hash: '#top' })).toBe('/roster?tab=x#top');
  });

  it('leaves no stale error for the switch to carry back from Discord', async () => {
    window.history.replaceState(
      null,
      '',
      '/g/wga/t/phoenix?error_description=Identity+is+already+linked+to+another+user'
    );
    const { client } = renderApp('/g/wga/t/phoenix', signedIn(fakeSession({ battlenet: 'Aeglos#1234' }), null));
    await userEvent.click(await screen.findByRole('button', { name: 'Already use WGA Raid Hub with Discord?' }));
    await userEvent.click(screen.getByRole('button', { name: 'Switch to my Discord account' }));
    await waitFor(() => expect(client.authCalls[2]?.[0]).toBe('signInWithOAuth'));
    expect(client.authCalls[2]?.[1]).toMatchObject({
      options: { redirectTo: 'http://localhost:3000/g/wga/t/phoenix' }
    });
    window.history.replaceState(null, '', '/');
  });

  it('drops archived characters, which keep their link but are not claims', () => {
    const access = toAccess(
      person('raider', [
        { player_id: 1, name_realm: 'Live-Illidan', url_code: 'a', archived_at: null },
        { player_id: 2, name_realm: 'Gone-Illidan', url_code: 'b', archived_at: '2026-01-01' }
      ]),
      false
    );
    expect(access.teams[0]?.characters.map((c) => c.nameRealm)).toEqual(['Live-Illidan']);
  });

  it('drops a team whose membership is archived, and its officer tools with it', () => {
    const base = person('officer');
    const team = base.teams[0]!;
    const access = toAccess(
      {
        ...base,
        teams: [
          { ...team, archived_at: '2026-10-02T12:00:00Z' },
          { ...team, team_id: 2, team_member_id: 2, archived_at: null },
          // An answer from before the flag existed reads as current.
          { ...team, team_id: 3, team_member_id: 3 }
        ]
      },
      false
    );
    expect(access.teams.map((t) => t.teamId)).toEqual([2, 3]);
  });

  it('answers each ability from the permissions on the open team and guild', () => {
    const on = (patch: Partial<Access>): Access => ({ ...NO_ACCESS, ...patch });
    const grid = (team: string[], guild: string[] = []) => ({ team: new Set(team), guild: new Set(guild) });
    const officer = grid(['edit_roster', 'manage_loot', 'view_loot', 'view_reports', 'promote_assistants']);
    const assistant = grid(['edit_roster', 'attendance', 'view_reports']);
    const raider = grid(['own_character', 'edit_own_wishlist']);

    // An Officer, an Assistant and a Raider on the same team.
    expect(can(NO_ACCESS, 'manageLoot', officer)).toBe(true);
    expect(can(NO_ACCESS, 'manageLoot', assistant)).toBe(false);
    expect(can(NO_ACCESS, 'editRoster', assistant)).toBe(true);
    expect(can(NO_ACCESS, 'viewReports', assistant)).toBe(true);
    expect(can(NO_ACCESS, 'viewOfficerTools', assistant)).toBe(true);
    expect(can(NO_ACCESS, 'manageTeam', assistant)).toBe(false);
    expect(can(NO_ACCESS, 'viewOfficerTools', raider)).toBe(false);
    expect(can(NO_ACCESS, 'editRoster', raider)).toBe(false);
    // The guild grid answers guild abilities; a team rank does not.
    expect(can(NO_ACCESS, 'manageTeams', grid([], ['create_teams']))).toBe(true);
    expect(can(NO_ACCESS, 'manageTeams', officer)).toBe(false);
    expect(can(NO_ACCESS, 'manageBoe', grid([], ['pay_any_boe']))).toBe(true);
    expect(can(NO_ACCESS, 'editGuildOfficers', grid([], ['edit_own_bio']))).toBe(true);
    // Owner-only settings and Staff.
    const owner = on({ teams: [{ teamId: 1, teamMemberId: 1, role: 'team_leader', characters: [] }] });
    expect(can(owner, 'leadTeam', raider, 1)).toBe(true);
    expect(can(owner, 'leadTeam', raider, 2)).toBe(false);
    expect(can(on({ siteAdmin: true }), 'manageLoot', raider)).toBe(true);
    expect(can(on({ siteAdmin: true }), 'manageTeams', raider)).toBe(false);
    expect(can(null, 'adminSite', null)).toBe(false);
    expect(can(NO_ACCESS, 'viewOfficerTools', null)).toBe(false);
  });
});
