import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';
import type { ViserioSettings } from './useViserioSettings';

// Settings › Viserio (#1514): an officer saves the team's key, sees who each
// Member is in Viserio, and picks a match by hand.

const PATH = '/g/wga/t/phoenix/officer/settings/viserio';

const CONNECTED: ViserioSettings = {
  connected: true,
  key_hint: 'a1b2',
  group_name: 'We Go Again',
  added_at: '2026-12-10T12:00:00Z',
  last_sent_at: null,
  last_error: "API sharing is off for the team's Viserio group. Turn it on in Viserio.",
  last_error_at: null,
  lineup_setups: 'night',
  waiting: 2,
  members: [
    {
      team_member_id: 1,
      name: 'Katorri',
      viserio_member_id: 'v1',
      viserio_name: 'Katorri',
      matched_by: 'character'
    },
    { team_member_id: 2, name: 'Aeglos', viserio_member_id: null, viserio_name: null, matched_by: null },
    { team_member_id: 3, name: 'Newbie', viserio_member_id: 'v3', viserio_name: 'Newbie', matched_by: 'added' }
  ]
};

const OFFICER = {
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role: 'officer',
      characters: [{ player_id: 1, name_realm: 'Katorrí-Stormrage', url_code: null, archived_at: null }]
    }
  ]
};

function handlers({
  saved = CONNECTED,
  invokes = [],
  rpcs = []
}: {
  saved?: ViserioSettings;
  invokes?: Record<string, unknown>[];
  rpcs?: Array<[string, unknown]>;
} = {}): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Katorri#1', discord: { id: 'd', name: 'Katorri' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'd' };
      if (name === 'resolve_person') return { data: OFFICER };
      if (name === 'team_viserio_settings') return { data: saved };
      if (name === 'set_viserio_lineup_setups') {
        rpcs.push([name, args]);
        return { data: null };
      }
      return base.rpc!(name, args);
    },
    invoke(name, args) {
      if (name !== 'viserio') return base.invoke!(name, args);
      const body = (args as { body: Record<string, unknown> }).body;
      invokes.push(body);
      if (body.action === 'roster') {
        return {
          data: {
            success: true,
            members: [
              { memberId: 'v1', displayName: 'Katorri', characters: ['katorri-stormrage'] },
              { memberId: 'v2', displayName: 'Aeg', characters: ['aeglos-area52'] }
            ]
          }
        };
      }
      if (body.action === 'connect') return { data: { success: true, groupName: 'We Go Again', error: null } };
      return { data: { success: true, error: null } };
    }
  });
}

describe('Settings › Viserio (#1514)', () => {
  it('asks for a key when the team has none, and saves it', async () => {
    const invokes: Record<string, unknown>[] = [];
    renderApp(PATH, handlers({ saved: { connected: false }, invokes }));
    expect(await screen.findByRole('heading', { name: 'Add your Viserio key' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Viserio API key'), 'secret-key-1234');
    await userEvent.click(screen.getByRole('button', { name: 'Save key' }));
    expect(invokes).toContainEqual({ teamId: 1, action: 'connect', apiKey: 'secret-key-1234' });
    expect((await screen.findAllByText('Saved. Connected to We Go Again.')).length).toBeGreaterThan(0);
  });

  it('shows the group, the key’s last four, what is waiting, the problem, and each Member’s match', async () => {
    renderApp(PATH, handlers());
    expect(await screen.findByText('Ends in a1b2')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Connection' })).toBeInTheDocument();
    expect(screen.getByText('2 Members to send in the next minute')).toBeInTheDocument();
    expect(screen.getByText(/API sharing is off/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Katorri.*Same character/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Aeglos.*Not matched yet/ })).toBeInTheDocument();
  });

  it('picks a Member’s Viserio member from Viserio’s roster', async () => {
    const invokes: Record<string, unknown>[] = [];
    renderApp(PATH, handlers({ invokes }));
    await userEvent.click(await screen.findByRole('button', { name: /Aeglos/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Aeglos in Viserio' });
    await userEvent.selectOptions(await within(dialog).findByLabelText('Viserio member'), 'v2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(invokes).toContainEqual({ teamId: 1, action: 'match', teamMemberId: 2, viserioMemberId: 'v2' });
  });

  it('says the copy added from here goes when someone else is picked, and only then (#2125)', async () => {
    renderApp(PATH, handlers());
    await userEvent.click(await screen.findByRole('button', { name: /Newbie.*Added from here/ }));
    const added = await screen.findByRole('dialog', { name: 'Newbie in Viserio' });
    expect(await within(added).findByText(/that copy is removed from Viserio/)).toBeInTheDocument();
    await userEvent.click(within(added).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: /Katorri.*Same character/ }));
    const matched = await screen.findByRole('dialog', { name: 'Katorri in Viserio' });
    await within(matched).findByLabelText('Viserio member');
    expect(within(matched).queryByText(/that copy is removed/)).not.toBeInTheDocument();
  });

  it('saves where Send to Viserio puts lineups as soon as it is picked', async () => {
    const rpcs: Array<[string, unknown]> = [];
    renderApp(PATH, handlers({ rpcs }));
    const night = await screen.findByRole('radio', { name: /One setup per raid night/ });
    expect(night).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /One setup per difficulty/ }));
    expect(rpcs).toContainEqual(['set_viserio_lineup_setups', { p_team_id: 1, p_setups: 'difficulty' }]);
  });

  it('removes the key after asking', async () => {
    const invokes: Record<string, unknown>[] = [];
    renderApp(PATH, handlers({ invokes }));
    await userEvent.click(await screen.findByRole('button', { name: 'Remove key' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove key' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove key' }));
    expect(invokes).toContainEqual({ teamId: 1, action: 'disconnect' });
  });
});
