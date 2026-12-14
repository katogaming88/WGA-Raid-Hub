import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';
import { navGroups } from '../layout/nav';
import { groupByClass } from '../roster/PlayerSettings';
import { eligible } from './OpenRosterJoin';
import { ALL_ON, featureOffFor } from '../settings/features';

// We Go Forever (#2001): a WoW: Forever team with an open roster, no
// attendance and no loot. A Phoenix raider opens its Home and joins.

const FOREVER = {
  id: 6,
  name: 'We Go Forever',
  slug: 'forever',
  archived_at: null,
  unlisted: false,
  game: 'forever',
  ruleset: 'Normal',
  open_roster: true
};

const CHARACTERS = [
  { blizzard_id: 11, name: 'Katorri', surname: 'Lothian', ruleset: 'Normal' },
  { blizzard_id: 12, name: 'Ganker', surname: 'Stabs', ruleset: 'PvP' }
];

function handlers(characters = CHARACTERS, officer = false): FakeHandlers {
  const base = seededHandlers();
  return asMember(
    seededHandlers({
      rpc(name, args) {
        if (name === 'resolve_address' && args['p_team_key'] === 'forever') {
          return {
            data: [
              {
                guild_id: 1,
                guild_key: 'wga',
                team_id: 6,
                team_key: 'forever',
                player_id: null,
                player_code: null,
                is_canonical: true
              }
            ]
          };
        }
        if (name === 'my_person_id') return { data: 77 };
        if (name === 'team_open_roster_join') return { data: 'joined' };
        if (name === 'my_permissions' && officer) {
          return { data: { team: ['promote_assistants', 'edit_roster'], guild: [] } };
        }
        return base.rpc!(name, args);
      },
      from(read: Read) {
        if (read.table === 'teams') {
          const teams = (base.from!(read) as { data: Record<string, unknown>[] }).data;
          return { data: [...teams, FOREVER] };
        }
        if (read.table === 'characters') return { data: characters };
        // Loot and attendance switched off (#2021, was teams.attendance_and_loot).
        if (read.table === 'team_settings' && read.columns === 'features:config->features') {
          return {
            data: read.filters.some(([, , v]) => v === 6) ? { features: { loot: false, attendance: false } } : null
          };
        }
        return base.from!(read);
      }
    })
  );
}

describe('joining an open roster', () => {
  it('offers a guild member their Forever characters on the team ruleset, and joins with one', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/forever', handlers());
    const card = await screen.findByRole('region', { name: 'Join We Go Forever' });
    expect(within(card).getByText(/on a Normal server/)).toBeInTheDocument();

    const join = await within(card).findByRole('button', { name: 'Join as Katorri Lothian' });
    // A PvP character is not offered on a Normal team.
    expect(within(card).queryByRole('button', { name: /Ganker/ })).not.toBeInTheDocument();
    await user.click(join);
    await waitFor(() =>
      expect(client.rpcs).toContainEqual(['team_open_roster_join', { p_team_id: 6, p_blizzard_id: 11 }])
    );
  });

  it('points someone with no Forever character on the ruleset to the import', async () => {
    renderApp('/g/wga/t/forever', handlers([CHARACTERS[1]!]));
    const card = await screen.findByRole('region', { name: 'Join We Go Forever' });
    expect(await within(card).findByText(/no WoW: Forever character on a Normal server/)).toBeInTheDocument();
  });

  it('shows no loot count, loot feed or raid progression on the team Home', async () => {
    renderApp('/g/wga/t/forever', handlers());
    await screen.findByRole('region', { name: 'Join We Go Forever' });
    await screen.findByText('Raiders');
    expect(screen.queryByText('Items this season')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Recent loot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Raid progression' })).not.toBeInTheDocument();
  });

  it('is not offered on a team without an open roster', async () => {
    renderApp('/g/wga/t/phoenix', handlers());
    await screen.findByRole('heading', { level: 1, name: 'Phoenix' });
    expect(screen.queryByRole('region', { name: /^Join / })).not.toBeInTheDocument();
  });
});

describe('a team with attendance and loot switched off (#2001, #2021)', () => {
  it('leaves the invite link, trial and attendance settings out of General settings', async () => {
    renderApp('/g/wga/t/forever/officer/settings', handlers(CHARACTERS, true));
    await screen.findByRole('heading', { name: 'Target Roster Sizes' });
    expect(screen.getByRole('heading', { name: 'RSVP answers' })).toBeInTheDocument();
    for (const name of [
      'Invite link',
      'Trial Promotion Thresholds',
      'Attendance',
      'How much each attendance mark counts'
    ]) {
      expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
    }
  });

  it('leaves loot and attendance out of the sidebar', () => {
    const off = (path: string) => featureOffFor(path, { ...ALL_ON, loot: false, attendance: false }) !== null;
    const groups = navGroups({ team: '/t', guild: '/g' }, { can: () => true, pageOff: off });
    const labels = groups.flatMap((g) => g.items.flatMap((i) => [i.label, ...(i.pages ?? []).map((p) => p.label)]));
    expect(labels).not.toContain('Loot history');
    expect(labels).not.toContain('Loot');
    expect(labels).not.toContain('Manage');
    expect(labels).not.toContain('Scores');
    expect(labels).toContain('Roster');
  });

  it('lists only the nine original classes for a Forever team', () => {
    const specs = [
      { class: 'Warlock', spec: 'Affliction' },
      { class: 'Death Knight', spec: 'Frost' },
      { class: 'Evoker', spec: 'Devastation' }
    ];
    expect(groupByClass(specs, 'forever').map(([c]) => c)).toEqual(['Warlock']);
    expect(groupByClass(specs).map(([c]) => c)).toEqual(['Death Knight', 'Evoker', 'Warlock']);
  });

  it('takes characters on the team ruleset, or any when it has none', () => {
    expect(eligible(CHARACTERS, 'Normal').map((c) => c.name)).toEqual(['Katorri']);
    expect(eligible(CHARACTERS, null)).toHaveLength(2);
  });
});
