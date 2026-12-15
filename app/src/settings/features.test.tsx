import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember, fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';
import { ALL_ON, asFeatures, featureOffFor } from './features';

// Team feature switches (#2021): what a team switched off in
// team_settings.config.features leaves the menu, Home and profiles, and its
// address says the team doesn't use it.

// Immolation's switches on production: Loot and Scoring on, the rest off.
const IMMOLATION = {
  bis: false,
  loot: true,
  bench: false,
  mplus: false,
  scoring: true,
  fairness: false,
  priority: false,
  requests: false,
  attendance: false
};

const featuresRead = (features: unknown) => (read: Read) =>
  read.table === 'team_settings' && read.columns === 'features:config->features' ? { data: { features } } : undefined;

function member(features: unknown, guild?: Record<string, unknown>): FakeHandlers {
  const base = seededHandlers();
  return asMember(
    seededHandlers({
      from(read) {
        if (guild && read.table === 'guilds') return { data: { id: 1, name: 'We Go Again', url_key: 'wga', ...guild } };
        return featuresRead(features)(read) ?? base.from!(read);
      }
    })
  );
}

const LEADER = {
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role: 'team_leader',
      characters: [{ player_id: 1, name_realm: 'Aur-Illidan', url_code: null, archived_at: null }]
    }
  ]
};

function leader(features: unknown, rpc: (name: string, args: Record<string, unknown>) => unknown): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Aur#1', discord: { id: 'd', name: 'Aur' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'd' };
      if (name === 'resolve_person') return { data: LEADER };
      return (rpc(name, args) as { data?: unknown } | undefined) ?? base.rpc!(name, args);
    },
    from: (read) => featuresRead(features)(read) ?? base.from!(read)
  });
}

describe('the switches', () => {
  it('reads a missing switch as on and keeps only the ones the new app uses', () => {
    expect(asFeatures(null)).toEqual(ALL_ON);
    expect(asFeatures(IMMOLATION)).toEqual({
      loot: true,
      attendance: false,
      bench: false,
      requests: false,
      mplus: false
    });
  });

  it('names the switch a page belongs to', () => {
    const off = asFeatures(IMMOLATION);
    expect(featureOffFor('officer/attendance/scores', off)).toBe('attendance');
    expect(featureOffFor('officer/reports/boss-lineups', off)).toBe('bench');
    expect(featureOffFor('officer/reviews', off)).toBe('requests');
    expect(featureOffFor('calendar/mplus', off)).toBe('mplus');
    expect(featureOffFor('officer/priority', off)).toBeNull();
    expect(featureOffFor('roster', off)).toBeNull();
  });
});

describe('a team with parts switched off', () => {
  it('says a page it switched off is not used, opened by its address', async () => {
    renderApp('/g/wga/t/phoenix/calendar/mplus', member(IMMOLATION));
    expect(await screen.findByRole('heading', { level: 1, name: 'Not in use' })).toBeInTheDocument();
    expect(screen.getByText('Phoenix doesn’t use this part of the site. It can be turned back on in Settings.'));
    expect(screen.getByRole('link', { name: 'Go to Phoenix' })).toHaveAttribute('href', '/g/wga/t/phoenix');
  });

  it('leaves Loot history in the sidebar with Loot on, and takes it out with Loot off', async () => {
    renderApp('/g/wga/t/phoenix', member({ loot: false }));
    await screen.findByRole('heading', { level: 1, name: 'Phoenix' });
    const nav = screen.getByRole('navigation', { name: /main/i });
    await waitFor(() => expect(within(nav).queryByRole('link', { name: 'Loot history' })).not.toBeInTheDocument());
    expect(within(nav).getByRole('link', { name: 'Roster' })).toBeInTheDocument();
    expect(screen.queryByText('Items this season')).not.toBeInTheDocument();
  });

  it('shows no M+ groups tab on the Calendar with M+ off', async () => {
    renderApp('/g/wga/t/phoenix/calendar', member(IMMOLATION));
    await screen.findByRole('heading', { level: 1, name: 'Calendar' });
    await waitFor(() => expect(screen.queryByRole('link', { name: 'M+ groups' })).not.toBeInTheDocument());
  });
});

describe('Settings > General: Features', () => {
  it('saves the switches with the current site’s own keys kept', async () => {
    const calls: Record<string, unknown>[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      leader(IMMOLATION, (name, args) => {
        if (name !== 'set_team_setting') return undefined;
        calls.push(args);
        return { data: {} };
      })
    );
    const card = (await screen.findByRole('heading', { name: 'Features' })).closest('.set-row') as HTMLElement;
    expect(within(card).getByRole('checkbox', { name: /^Loot/ })).toBeChecked();
    expect(within(card).getByRole('checkbox', { name: /^Bench and lineups/ })).not.toBeChecked();
    expect(within(card).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(within(card).getByRole('checkbox', { name: /^Bench and lineups/ }));
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({
      p_team_id: 1,
      p_updates: { features: { ...IMMOLATION, bench: true } }
    });
  });

  it('is read-only for an officer who is not the leader', async () => {
    const base = seededHandlers();
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      seededHandlers({
        session: fakeSession({ battlenet: 'Aur#1', discord: { id: 'd', name: 'Aur' } }),
        rpc(name, args) {
          if (name === 'current_discord_id') return { data: 'd' };
          if (name === 'resolve_person') {
            return { data: { ...LEADER, teams: [{ ...LEADER.teams[0]!, role: 'officer' }] } };
          }
          return base.rpc!(name, args);
        },
        from: (read) => featuresRead(IMMOLATION)(read) ?? base.from!(read)
      })
    );
    const card = (await screen.findByRole('heading', { name: 'Features' })).closest('.set-row') as HTMLElement;
    expect(within(card).getByText(/Only the team leader can change these/)).toBeInTheDocument();
    expect(within(card).getByRole('checkbox', { name: /^Loot/ })).toBeDisabled();
    expect(within(card).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});

describe('the guild’s BoE sales switch', () => {
  it('takes BoE sales out of the sidebar and closes its address', async () => {
    renderApp('/g/wga/boe', member(null, { boe_sales: false }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Not in use' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'BoE sales' })).not.toBeInTheDocument();
  });
});
