import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';
import { discordTrip } from './connectServer';
import type { Activity, DiscordRead, DiscordSettings } from './discord';

// Settings › Discord (#994): an officer picks the server, each kind of post's
// channel and ping, and the signup sheets from lists read from Discord.

const PATH = '/g/wga/t/phoenix/officer/settings/discord';
const SERVER_ID = '100000000000000001';

const person = (role: 'officer' | 'raider') => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role,
      characters: [{ player_id: 1, name_realm: 'Katorrí-Stormrage', url_code: null, archived_at: null }]
    }
  ]
});

const SAVED: DiscordSettings = {
  server_id: SERVER_ID,
  after_raid: 'finish',
  quiet_hours: null,
  posts: [
    { kind: 'officer_requests', channel_id: '201', ping_role_id: '301', last_posted_at: null },
    { kind: 'mplus_requests', channel_id: null, ping_role_id: null, last_posted_at: null },
    { kind: 'rsvp_changes', channel_id: '202', ping_role_id: null, last_posted_at: null }
  ],
  sheets: [
    {
      id: 9,
      channel_id: '203',
      raid_days: [4, 0],
      keep_raids_posted: null,
      hours_before: 48,
      ping_role_id: null,
      last_posted_at: null
    }
  ]
};

const READ: DiscordRead = {
  hasDiscord: true,
  servers: [{ id: SERVER_ID, name: 'We Go Again', teams: ['Immolation', 'Wrathless'] }],
  server: {
    id: SERVER_ID,
    name: 'We Go Again',
    botIn: true,
    categories: [],
    channels: [
      { id: '201', name: 'phoenix-officers', category: 'OFFICERS', missing: [] },
      { id: '202', name: 'phoenix-attendance', category: 'OFFICERS', missing: ['View Channel'] },
      { id: '203', name: 'thursday-raids', category: 'RAIDS', missing: [] },
      { id: '204', name: 'tuesday-raids', category: 'RAIDS', missing: [] }
    ],
    roles: [
      { id: '301', name: 'Phoenix Officer' },
      { id: '302', name: 'Phoenix Raider' }
    ]
  }
};

function handlers({
  role = 'officer',
  saved = SAVED,
  read = READ,
  activity = { total: 0, last_posted_at: null, rows: [] },
  rpcs = [],
  invokes = []
}: {
  role?: 'officer' | 'raider';
  saved?: DiscordSettings;
  read?: DiscordRead;
  activity?: Activity;
  rpcs?: [string, Record<string, unknown>][];
  invokes?: unknown[];
} = {}): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Katorri#1', discord: { id: 'd', name: 'Katorri' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'd' };
      if (name === 'resolve_person') return { data: person(role) };
      if (name === 'team_discord_settings') return { data: saved };
      if (name === 'team_discord_activity') return { data: activity };
      if (
        name.startsWith('set_team_discord') ||
        name.includes('signup_sheet') ||
        name === 'set_team_weekly_lineup_post' ||
        name === 'set_team_rsvp_post' ||
        name === 'set_team_sims_reminder'
      ) {
        rpcs.push([name, args]);
        return { data: null };
      }
      return base.rpc!(name, args);
    },
    invoke(name, args) {
      if (name !== 'discord-settings') return undefined as never;
      const body = (args as { body: { action: string } }).body;
      invokes.push(body);
      if (body.action === 'connect') return { data: { success: true, serverId: '100000000000000002' } };
      return { data: body.action === 'load' ? read : { success: true } };
    }
  });
}

describe('Settings › Discord (#994)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('shows the server, each kind of post, the sheets and quiet hours, by name', async () => {
    renderApp(PATH, handlers());
    expect(await screen.findByRole('heading', { name: 'Discord settings' })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /Officer requests.*#phoenix-officers, pings @Phoenix Officer/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/the bot is in the server/)).toBeInTheDocument();
    expect(screen.getByText(/Discord lists the bot as offline/)).toBeInTheDocument();
    expect(screen.queryByText(/Raid night posts start working/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /M\+ requests.*Off/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /RSVP changes.*The bot can't post in #phoenix-attendance/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Thursdays and Sundays.*48 hours before each raid.*#thursday-raids/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Quiet hours' })).toBeInTheDocument();
  });

  it('turns a kind of post on from the lists, saving ids, never typed', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: /M\+ requests/ }));
    const dialog = await screen.findByRole('dialog', { name: 'M+ requests' });
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Channel'), '#phoenix-officers');
    await userEvent.selectOptions(within(dialog).getByLabelText('Ping'), '@Phoenix Raider');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual([
      'set_team_discord_post',
      { p_team_id: 1, p_kind: 'mplus_requests', p_channel_id: '201', p_ping_role_id: '302' }
    ]);
  });

  it('turns the weekly lineup on with its channel, day, time and time zone (#1709)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: /Weekly lineup.*Off/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Weekly lineup' });
    await userEvent.selectOptions(within(dialog).getByLabelText('Channel'), '#tuesday-raids');
    await userEvent.selectOptions(within(dialog).getByLabelText('Day'), 'Thursday');
    const time = within(dialog).getByLabelText('Time');
    await userEvent.clear(time);
    await userEvent.type(time, '19:30');
    await userEvent.selectOptions(within(dialog).getByLabelText('Time zone'), 'Central time');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual([
      'set_team_weekly_lineup_post',
      {
        p_team_id: 1,
        p_channel_id: '204',
        p_ping_role_id: null,
        p_weekday: 4,
        p_time: '19:30',
        p_timezone: 'America/Chicago'
      }
    ]);
  });

  it('shows when the weekly lineup posts on its row', async () => {
    renderApp(
      PATH,
      handlers({
        saved: {
          ...SAVED,
          posts: [
            ...SAVED.posts,
            {
              kind: 'weekly_lineup',
              channel_id: '204',
              ping_role_id: null,
              last_posted_at: null,
              post_weekday: 3,
              post_time: '18:00:00',
              post_timezone: 'America/New_York'
            }
          ]
        }
      })
    );
    expect(
      await screen.findByRole('button', { name: /Weekly lineup.*Wednesdays at 6:00 PM Eastern time/ })
    ).toBeInTheDocument();
  });

  it('saves when RSVP changes post: once a day, or hours before each raid (#1710)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: /RSVP changes/ }));
    const dialog = await screen.findByRole('dialog', { name: 'RSVP changes' });
    await userEvent.selectOptions(within(dialog).getByLabelText('Channel'), '#phoenix-officers');
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Before each raid' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual([
      'set_team_rsvp_post',
      expect.objectContaining({ p_channel_id: '201', p_when: 'before_raid', p_hours: 3 })
    ]);
  });

  it('turning RSVP changes off with the time box cleared sends no time (#1710)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: /RSVP changes/ }));
    const dialog = await screen.findByRole('dialog', { name: 'RSVP changes' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Once a day' }));
    await userEvent.clear(within(dialog).getByLabelText('Time'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn off' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual(['set_team_rsvp_post', expect.objectContaining({ p_channel_id: null, p_time: null })]);
  });

  it('saves as it happens with no timing, and shows a saved timing on the row (#1710)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(
      PATH,
      handlers({
        rpcs,
        saved: {
          ...SAVED,
          posts: SAVED.posts.map((p) =>
            p.kind === 'rsvp_changes' ? { ...p, rsvp_when: 'before_raid', rsvp_hours: 3 } : p
          )
        }
      })
    );
    const row = await screen.findByRole('button', { name: /RSVP changes.*3 hours before each raid/ });
    await userEvent.click(row);
    const dialog = await screen.findByRole('dialog', { name: 'RSVP changes' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'As it happens' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual(['set_team_rsvp_post', expect.objectContaining({ p_when: null })]);
  });

  it("says what to fix in Discord for a channel the bot can't post in, and sends no test there", async () => {
    renderApp(PATH, handlers());
    await userEvent.click(await screen.findByRole('button', { name: /RSVP changes/ }));
    const dialog = await screen.findByRole('dialog', { name: 'RSVP changes' });
    expect(within(dialog).getByText(/add the WGA Raid Hub role with View Channel on/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Send test message' })).toBeDisabled();
  });

  it('turns a kind of post off', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: /Officer requests/ }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Turn off' }));
    await expect
      .poll(() => rpcs[0]?.[1])
      .toEqual({
        p_team_id: 1,
        p_kind: 'officer_requests',
        p_channel_id: null,
        p_ping_role_id: null
      });
  });

  it('flags a ping role deleted in Discord instead of keeping it quietly', async () => {
    const saved = {
      ...SAVED,
      posts: SAVED.posts.map((p) => (p.kind === 'officer_requests' ? { ...p, ping_role_id: '399' } : p))
    };
    renderApp(PATH, handlers({ saved }));
    expect(
      await screen.findByRole('button', { name: /Officer requests.*its ping role no longer exists/ })
    ).toBeInTheDocument();
  });

  it('sends a test message from a dialog', async () => {
    const invokes: unknown[] = [];
    renderApp(PATH, handlers({ invokes }));
    await userEvent.click(await screen.findByRole('button', { name: /Officer requests/ }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Send test message' }));
    expect(await screen.findByText('Test message sent. Check #phoenix-officers.')).toBeInTheDocument();
    expect(invokes).toContainEqual({ teamId: 1, action: 'test', channelId: '201', kind: 'officer_requests' });
  });

  it("adds a sheet: another sheet's days are taken, and it saves the days picked", async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add a raid night post' }));
    const dialog = await screen.findByRole('dialog', { name: 'Raid night post' });
    expect(within(dialog).getByRole('checkbox', { name: 'Thu' })).toBeDisabled();
    expect(within(dialog).getByText(/Thursday and Sunday are on #thursday-raids\./)).toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Channel'), '#tuesday-raids');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Tue' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]).toEqual([
      'save_team_discord_signup_sheet',
      {
        p_team_id: 1,
        p_sheet_id: null,
        p_channel_id: '204',
        p_raid_days: [2],
        p_keep_raids_posted: 2,
        p_hours_before: null,
        p_ping_role_id: null
      }
    ]);
  });

  it('picks what the bot does with a raid’s posts once it has passed (#1825), Mark it as finished by default', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    const choice = await screen.findByRole('combobox', { name: 'Once a raid has passed' });
    expect(choice).toHaveValue('finish');
    await userEvent.selectOptions(choice, 'delete');
    await expect.poll(() => rpcs[0]).toEqual(['set_team_discord_after_raid', { p_team_id: 1, p_after_raid: 'delete' }]);
  });

  it('turns quiet hours on', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers({ rpcs }));
    const card = (await screen.findByRole('heading', { name: 'Quiet hours' })).closest('section')!;
    await userEvent.click(within(card).getByRole('checkbox', { name: 'On' }));
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await expect
      .poll(() => rpcs[0])
      .toEqual([
        'set_team_discord_quiet_hours',
        { p_team_id: 1, p_start: '00:00', p_end: '08:00', p_timezone: 'America/New_York' }
      ]);
  });

  it('a team with no server yet uses the one another team in the guild has, in one click (#1728)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(
      PATH,
      handlers({ rpcs, saved: { ...SAVED, server_id: null, posts: [], sheets: [] }, read: { ...READ, server: null } })
    );
    expect(await screen.findByRole('heading', { name: 'Pick your team’s server' })).toBeInTheDocument();
    expect(screen.getByText('Immolation and Wrathless post here')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use this: We Go Again' }));
    await expect.poll(() => rpcs[0]).toEqual(['set_team_discord_server', { p_team_id: 1, p_server_id: SERVER_ID }]);
  });

  it('sends the guild’s first team to Discord’s picker, and back to its settings with the server saved (#1728)', async () => {
    const go = vi.spyOn(discordTrip, 'go').mockImplementation(() => {});
    const { view } = renderApp(
      PATH,
      handlers({ saved: { ...SAVED, server_id: null }, read: { hasDiscord: true, servers: [], server: null } })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Add the bot to your server' }));
    const url = new URL(go.mock.calls[0]![0]);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('bot applications.commands identify');
    expect(url.searchParams.get('redirect_uri')).toBe(`${window.location.origin}/discord/server`);
    expect(url.searchParams.has('guild_id')).toBe(false);
    view.unmount();

    const rpcs: [string, Record<string, unknown>][] = [];
    const invokes: unknown[] = [];
    renderApp(`/discord/server?code=c1&state=${url.searchParams.get('state')}`, handlers({ rpcs, invokes }));
    expect(await screen.findByRole('heading', { name: 'Discord settings' })).toBeInTheDocument();
    expect(invokes[0]).toEqual({
      teamId: 1,
      action: 'connect',
      code: 'c1',
      redirectUri: `${window.location.origin}/discord/server`
    });
    expect(rpcs).toEqual([['set_team_discord_server', { p_team_id: 1, p_server_id: '100000000000000002' }]]);
  });

  it('a return that doesn’t match this tab’s trip sends nothing (#1728)', async () => {
    sessionStorage.setItem('wga-pending-discord-server', JSON.stringify({ state: 's1', teamId: 1, path: PATH }));
    const invokes: unknown[] = [];
    renderApp('/discord/server?code=c1&state=other', handlers({ invokes }));
    expect(await screen.findByText(/doesn’t match/)).toBeInTheDocument();
    expect(invokes).toEqual([]);
  });

  it('backing out in Discord changes nothing and leads back (#1728)', async () => {
    sessionStorage.setItem('wga-pending-discord-server', JSON.stringify({ state: 's1', teamId: 1, path: PATH }));
    const invokes: unknown[] = [];
    renderApp('/discord/server?error=access_denied&state=s1', handlers({ invokes }));
    expect(await screen.findByText(/nothing changed/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Discord settings' })).toHaveAttribute('href', PATH);
    expect(invokes).toEqual([]);
  });

  it('Change server warns, and offers the guild’s other servers or the picker (#1728)', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    const other = { id: '100000000000000003', name: 'Raid Planning', teams: [] };
    renderApp(PATH, handlers({ rpcs, read: { ...READ, servers: [...READ.servers, other] } }));
    await userEvent.click(await screen.findByRole('button', { name: 'Change server' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change server' });
    expect(within(dialog).getByText(/turns off every kind of post/)).toBeInTheDocument();
    expect(within(dialog).queryByText('We Go Again')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Another team in your guild posts here')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add the bot to it' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this: Raid Planning' }));
    await expect.poll(() => rpcs[0]).toEqual(['set_team_discord_server', { p_team_id: 1, p_server_id: other.id }]);
  });

  it('puts the bot back in the server it left, and only that one (#1728)', async () => {
    const go = vi.spyOn(discordTrip, 'go').mockImplementation(() => {});
    renderApp(PATH, handlers({ read: { ...READ, server: { ...READ.server!, name: null, botIn: false } } }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add the bot back' }));
    const url = new URL(go.mock.calls[0]![0]);
    expect(url.searchParams.get('guild_id')).toBe(SERVER_ID);
    expect(url.searchParams.get('disable_guild_select')).toBe('true');
  });

  it('asks for Discord first on an account without it', async () => {
    renderApp(
      PATH,
      handlers({ saved: { ...SAVED, server_id: null }, read: { hasDiscord: false, servers: [], server: null } })
    );
    expect(await screen.findByRole('button', { name: 'Connect Discord' })).toBeInTheDocument();
  });

  it('a raider gets the closed page, and Discord is never asked', async () => {
    const invokes: unknown[] = [];
    renderApp(PATH, handlers({ role: 'raider', invokes }));
    expect(await screen.findByText(/This page is for officers/)).toBeInTheDocument();
    expect(invokes).toEqual([]);
  });

  it('is in the Settings menu', async () => {
    renderApp(PATH, handlers());
    expect(await screen.findByRole('link', { name: 'Discord' })).toHaveAttribute('href', PATH);
  });

  it('lists what the bot posted, newest first, with a failed post in red and why (#1711)', async () => {
    const activity: Activity = {
      total: 2,
      last_posted_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      rows: [
        {
          id: 2,
          kind: 'rsvp_changes',
          action: 'rsvp',
          status: 'failed',
          attempts: 5,
          at: new Date().toISOString(),
          error: "Channel not found, or the bot can't see it",
          channel_id: '202'
        },
        {
          id: 1,
          kind: 'officer_requests',
          action: 'signup',
          status: 'posted',
          attempts: 1,
          at: new Date(Date.now() - 2 * 3600_000).toISOString(),
          error: null,
          channel_id: '201'
        }
      ]
    };
    renderApp(PATH, handlers({ activity }));
    const card = (await screen.findByRole('heading', { name: 'Latest posts' })).closest('section')!;
    expect(await within(card).findByText(/2 posts in the log/)).toBeInTheDocument();
    expect(within(card).getByText(/Last post: 2h ago/)).toBeInTheDocument();
    const [first, second] = within(card).getAllByRole('listitem');
    expect(first).toHaveTextContent('RSVP change, #phoenix-attendance');
    expect(within(first!).getByText(/failed: Channel not found/)).toHaveClass('discord-problem');
    expect(second).toHaveTextContent('Season signup, #phoenix-officers');
  });

  it('names main change, leave and signups closed posts (#2137, #1613)', async () => {
    const rows: Activity['rows'] = (['mainswap', 'leave', 'signupsClosed'] as const).map((action, id) => ({
      id,
      kind: 'officer_requests',
      action,
      status: 'posted',
      attempts: 1,
      at: new Date().toISOString(),
      error: null,
      channel_id: '201'
    }));
    renderApp(PATH, handlers({ activity: { total: 3, last_posted_at: null, rows } }));
    const card = (await screen.findByRole('heading', { name: 'Latest posts' })).closest('section')!;
    const [first, second, third] = await within(card).findAllByRole('listitem');
    expect(first).toHaveTextContent('Main change request, #phoenix-officers');
    expect(second).toHaveTextContent('Leave notice, #phoenix-officers');
    expect(third).toHaveTextContent('Signups closed, #phoenix-officers');
  });
});

// The sims reminder (#1891): its card on Settings > Loot > Sims, and its row here.
describe('Sims reminder', () => {
  const SIMS = '/g/wga/t/phoenix/officer/settings/loot/sims';
  const ON: DiscordSettings = {
    ...SAVED,
    posts: [
      ...SAVED.posts,
      {
        kind: 'sims_reminder',
        channel_id: '203',
        ping_role_id: null,
        last_posted_at: null,
        post_weekdays: [1, 2],
        post_time: '18:00:00',
        post_timezone: 'America/New_York'
      }
    ]
  };
  const card = async () => within(await screen.findByRole('region', { name: 'Discord reminder' }));

  it('is turned on with a channel, several days and a time, by an officer who can’t change the sim settings', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(SIMS, handlers({ rpcs }));
    const c = await card();
    const on = await c.findByRole('checkbox', { name: 'Post a reminder in Discord' });
    expect(on).not.toBeChecked();
    expect(c.getByRole('button', { name: 'Save reminder' })).toBeDisabled();
    await userEvent.click(on);
    expect(c.getByText('Pick a channel.')).toBeInTheDocument();
    await userEvent.selectOptions(c.getByLabelText('Channel'), '#tuesday-raids');
    expect(c.getByText('Pick at least one day.')).toBeInTheDocument();
    expect(c.getByRole('button', { name: 'Save reminder' })).toBeDisabled();
    await userEvent.click(c.getByRole('checkbox', { name: 'Tue' }));
    await userEvent.click(c.getByRole('checkbox', { name: 'Mon' }));
    await userEvent.click(c.getByRole('button', { name: 'Save reminder' }));
    await expect
      .poll(() => rpcs)
      .toEqual([
        [
          'set_team_sims_reminder',
          {
            p_team_id: 1,
            p_channel_id: '204',
            p_weekdays: [1, 2],
            p_time: '18:00',
            p_timezone: 'America/New_York'
          }
        ]
      ]);
  });

  it('shows what is saved, and turns it off', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(SIMS, handlers({ rpcs, saved: ON }));
    const c = await card();
    expect(await c.findByLabelText('Channel')).toHaveValue('203');
    expect(c.getByRole('checkbox', { name: 'Mon' })).toBeChecked();
    expect(c.getByRole('checkbox', { name: 'Wed' })).not.toBeChecked();
    await userEvent.click(c.getByRole('checkbox', { name: 'Post a reminder in Discord' }));
    await userEvent.click(c.getByRole('button', { name: 'Save reminder' }));
    await expect.poll(() => rpcs.length).toBe(1);
    expect(rpcs[0]![1]).toMatchObject({ p_channel_id: null });
  });

  it('points to Discord settings when the team has no server', async () => {
    renderApp(SIMS, handlers({ saved: { ...SAVED, server_id: null, posts: [], sheets: [] } }));
    const c = await card();
    expect(await c.findByRole('link', { name: 'Discord settings' })).toHaveAttribute('href', PATH);
  });

  it('is listed on Discord settings with its days, and opens the Sims page', async () => {
    renderApp(PATH, handlers({ saved: ON }));
    await userEvent.click(
      await screen.findByRole('button', {
        name: /Sims reminder.*#thursday-raids.*Mondays and Tuesdays at 6:00 PM Eastern time/
      })
    );
    expect(await screen.findByRole('heading', { name: 'Loot settings' })).toBeInTheDocument();
  });
});
