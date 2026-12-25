import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';

// Officer Settings (#1357, #1103 row 1, #1735): General, Season and Danger
// zone, ported from js/tabs/tab-season.js's Season Settings tab.

const OFFICER_PERSON = {
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role: 'officer',
      characters: [{ player_id: 1, name_realm: 'Aur-Illidan', url_code: null, archived_at: null }]
    }
  ]
};

function officerHandlers(
  overrides: {
    from?: (read: Read) => unknown;
    rpc?: (name: string, args: Record<string, unknown>) => unknown;
    invoke?: (name: string, args: unknown) => unknown;
    person?: typeof OFFICER_PERSON;
  } = {}
): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Aur#1', discord: { id: 'd', name: 'Aur' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'd' };
      if (name === 'resolve_person') return { data: overrides.person ?? OFFICER_PERSON };
      const custom = overrides.rpc?.(name, args);
      if (custom !== undefined) return custom as { data?: unknown };
      if (name === 'team_discord_settings') return { data: { server_id: null, posts: [], sheets: [] } };
      return base.rpc!(name, args);
    },
    from(read) {
      const custom = overrides.from?.(read);
      if (custom !== undefined) return custom as { data?: unknown };
      return base.from!(read);
    },
    invoke(name, args) {
      const custom = overrides.invoke?.(name, args);
      return (custom as { data?: unknown }) ?? { data: { success: true } };
    }
  });
}

// -- General --------------------------------------------------------------

describe('General settings', () => {
  const GENERAL_ROW = {
    seasonView: null,
    trialWeeks: 6,
    trialAttend: 80,
    targetTankCount: 2,
    targetHealCount: 5,
    warcraftLogsUrl: 'https://www.warcraftlogs.com/guild/id/12345'
  };

  it('shows every card with its saved value', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        from: (read) =>
          read.table === 'team_settings'
            ? { data: GENERAL_ROW }
            : read.table === 'raid_zones'
              ? { data: [] }
              : undefined
      })
    );
    await screen.findByRole('heading', { name: 'Trial promotion' });
    expect((screen.getByLabelText('Weeks on roster') as HTMLInputElement).value).toBe('6');
    // Season View moved to Settings > Season (#1735).
    expect(screen.queryByRole('heading', { name: 'Season View' })).not.toBeInTheDocument();
    // The invite link is on General; the ranks and their grid have their own tabs (#1824).
    expect(await screen.findByRole('heading', { level: 3, name: 'Invite link' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ranks' })).not.toBeInTheDocument();
    const tabs = within(screen.getByRole('navigation', { name: 'General settings' }));
    expect(tabs.getAllByRole('link').map((a) => a.textContent)).toEqual(['General', 'Ranks', 'Rank Permissions']);
    expect(tabs.getByRole('link', { name: 'General' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByDisplayValue('https://www.warcraftlogs.com/guild/id/12345')).toBeInTheDocument();
    // The signup sheet moved to Settings › Discord (#994).
    expect(screen.queryByRole('heading', { name: 'Discord Signup Sheet' })).not.toBeInTheDocument();
  });

  it('saves Trial promotion, clamped into range', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        from: (read) =>
          read.table === 'team_settings'
            ? { data: GENERAL_ROW }
            : read.table === 'raid_zones'
              ? { data: [] }
              : undefined,
        rpc: (name, args) => {
          if (name === 'set_team_setting') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    await screen.findByRole('heading', { name: 'Trial promotion' });
    const weeksInput = screen.getByLabelText('Weeks on roster');
    await userEvent.clear(weeksInput);
    await userEvent.type(weeksInput, '999');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Trial promotion' })).getByRole('button', { name: 'Save' })
    );
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_team_id: 1,
      p_updates: { trialWeeks: 52, trialAttend: 80 },
      p_skip_audit: true
    });
  });

  it('saves a Viserio link on its own, and only one on Viserio’s site', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        from: (read) =>
          read.table === 'team_settings'
            ? { data: GENERAL_ROW }
            : read.table === 'raid_zones'
              ? { data: [] }
              : undefined,
        rpc: (name, args) => {
          if (name === 'set_team_setting') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    await screen.findByRole('heading', { name: 'Trial promotion' });
    const input = screen.getByRole('textbox', { name: 'Viserio link' });
    await userEvent.type(input, 'https://example.com/x');
    // Save shows only once something changed.
    const save = within(screen.getByRole('group', { name: 'Viserio link' })).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    expect(input).toHaveAccessibleDescription(/wowutils\.com/);
    await userEvent.clear(input);
    await userEvent.type(input, 'https://wowutils.com/team');
    await userEvent.click(save);
    await expect.poll(() => calls.length).toBe(1);
    // Not inside externalLinks, where it would replace the Warcraft Logs link.
    expect(calls[0]).toMatchObject({ p_updates: { viserioUrl: 'https://wowutils.com/team' } });
  });
});

describe('Roster audit rules (#1638)', () => {
  const generalWith = (config: Record<string, unknown>) =>
    officerHandlers({
      from: (read) =>
        read.table === 'team_settings' ? { data: config } : read.table === 'raid_zones' ? { data: [] } : undefined,
      rpc: (name, args) => {
        if (name === 'set_team_audit_rules') {
          calls.push(args);
          return { data: {} };
        }
        return undefined;
      }
    });
  let calls: unknown[] = [];

  it('a team that never saved is Lenient with no vault rule', async () => {
    calls = [];
    renderApp('/g/wga/t/phoenix/officer/settings', generalWith({}));
    await screen.findByRole('heading', { name: 'Gear checks' });
    expect(screen.getByRole('radio', { name: /Lenient/ })).toBeChecked();
    for (const row of ['Raid', 'Dungeons', 'World']) {
      expect(screen.getByRole('combobox', { name: row })).toHaveValue('0');
    }
  });

  it('shows the saved rules and saves a change', async () => {
    calls = [];
    renderApp('/g/wga/t/phoenix/officer/settings', generalWith({ enchantCheck: 'casual', vaultRule: { dungeon: 1 } }));
    await screen.findByRole('heading', { name: 'Gear checks' });
    expect(screen.getByRole('radio', { name: /Casual/ })).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Dungeons' })).toHaveValue('1');
    await userEvent.click(screen.getByRole('radio', { name: /Strict/ }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Raid' }), '2');
    // Each row saves itself and sends the other's saved value, not its draft.
    const row = (name: string) => within(screen.getByRole('group', { name }));
    await userEvent.click(row('Enchant and gem check').getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_enchant_check: 'strict', p_vault_rule: { raid: 0, dungeon: 1, world: 0 } });
    await userEvent.click(row('Vault rule').getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[1]).toMatchObject({ p_team_id: 1, p_vault_rule: { raid: 2, dungeon: 1, world: 0 } });
  });

  it('every row back at No minimum saves no rule', async () => {
    calls = [];
    renderApp('/g/wga/t/phoenix/officer/settings', generalWith({ vaultRule: { world: 3 } }));
    await screen.findByRole('heading', { name: 'Gear checks' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'World' }), '0');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Vault rule' })).getByRole('button', { name: 'Save' })
    );
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_enchant_check: 'lenient', p_vault_rule: null });
  });
});

describe('General settings for roster editing only (#1735)', () => {
  it('shows just the Invite link section', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        rpc: (name) => (name === 'my_permissions' ? { data: { team: ['edit_roster'], guild: [] } } : undefined)
      })
    );
    expect(await screen.findByRole('heading', { level: 3, name: 'Invite link' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Trial promotion' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ranks' })).not.toBeInTheDocument();
    // An Assistant who can only edit the roster sees General and nothing else (#1824).
    const tabs = within(screen.getByRole('navigation', { name: 'General settings' }));
    expect(tabs.getAllByRole('link').map((a) => a.textContent)).toEqual(['General']);
  });
});

describe('General settings tabs (#1824)', () => {
  const promotes = (name: string) =>
    name === 'my_permissions' ? { data: { team: ['promote_assistants'], guild: [] } } : undefined;

  it('opens Ranks and Rank Permissions at their own addresses', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/ranks', officerHandlers({ rpc: promotes }));
    expect(await screen.findByRole('region', { name: 'Ranks' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Rank permissions' })).not.toBeInTheDocument();
    // The sidebar's General item stands for all three tabs.
    expect(
      screen.getAllByRole('link', { name: 'General' }).some((a) => a.getAttribute('aria-current') === 'page')
    ).toBe(true);
    await userEvent.click(screen.getByRole('link', { name: 'Rank Permissions' }));
    expect(await screen.findByRole('region', { name: 'Rank permissions' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ranks' })).not.toBeInTheDocument();
  });

  it('closes the Ranks address to someone who cannot promote assistants', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/ranks',
      officerHandlers({
        rpc: (name) => (name === 'my_permissions' ? { data: { team: ['edit_roster'], guild: [] } } : undefined)
      })
    );
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/Who holds which rank/)).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Search' })).not.toBeInTheDocument();
  });
});

// -- Season -----------------------------------------------------------------

describe('Season settings', () => {
  const HISTORY = [
    {
      code: 'MID1',
      name: 'Midnight Season 1',
      start: '2026-01-01',
      end: '2026-03-31',
      raids: [
        { name: 'Old Raid', wclZoneId: 40, isMiniRaid: false, bosses: [{ name: 'A', mythicDate: '2026-03-01' }] }
      ],
      roster: [
        {
          nameRealm: 'Aur-Illidan',
          role: 'Tank',
          isTrial: false,
          isBench: false,
          joinDate: '2025-01-01',
          attendance: '90.0%'
        }
      ]
    }
  ];

  it('holds Season View above the history (#1735)', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/season',
      officerHandlers({
        from: (read) =>
          read.table === 'team_settings'
            ? { data: { seasonView: 'MID2', trialWeeks: 4, trialAttend: 75 } }
            : read.table === 'raid_zones'
              ? { data: [{ season: 'MID1' }, { season: 'MID2' }] }
              : undefined
      })
    );
    expect(await screen.findByRole('heading', { name: 'Season View' })).toBeInTheDocument();
    expect(((await screen.findByLabelText('Season view')) as HTMLSelectElement).value).toBe('MID2');
    expect(screen.getByRole('heading', { name: 'Season history' })).toBeInTheDocument();
  });

  it('shows the newest entry with its WCL Performance Baseline row', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/season',
      officerHandlers({
        from: (read) => {
          if (read.table === 'team_settings') return { data: { history: HISTORY } };
          if (read.table === 'player_wcl_season_perf') return { count: 2 };
          if (read.table === 'seasons') return { data: [] };
          return undefined;
        }
      })
    );
    await screen.findByRole('heading', { level: 2, name: 'Season history' });
    expect(await screen.findByText('Midnight Season 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fetch performance' })).toBeInTheDocument();
    expect(await screen.findByText('Already fetched (2 players).')).toBeInTheDocument();
  });

  it('shows the roster snapshot behind a toggle', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/season',
      officerHandlers({
        from: (read) => {
          if (read.table === 'team_settings') return { data: { history: HISTORY } };
          if (read.table === 'player_wcl_season_perf') return { count: 0 };
          if (read.table === 'seasons') return { data: [] };
          return undefined;
        }
      })
    );
    await screen.findByRole('heading', { level: 2, name: 'Season history' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'View roster' }));
    expect(screen.getByRole('cell', { name: 'Aur-Illidan' })).toBeInTheDocument();
  });

  it('says so when nothing has been closed yet', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/season',
      officerHandlers({ from: (read) => (read.table === 'team_settings' ? { data: {} } : undefined) })
    );
    expect(await screen.findByText('No season closed for this team yet.')).toBeInTheDocument();
  });
});

describe('Audit log', () => {
  const ROWS = [
    {
      id: 1,
      actor_id: 'actor-1',
      action: 'Trial Thresholds Set',
      target_type: null,
      target_id: null,
      detail: '6 wk / 80%',
      created_at: '2026-09-01T12:00:00Z'
    },
    {
      id: 2,
      actor_id: 'actor-2',
      action: 'Roster Targets Set',
      target_type: 'players',
      target_id: 5,
      detail: { targetTankCount: 2, targetHealCount: 5 },
      created_at: '2026-09-02T12:00:00Z'
    }
  ];

  function auditHandlers() {
    return officerHandlers({
      from: (read) => {
        if (read.table === 'audit_log') return { data: ROWS };
        if (read.table === 'players') return { data: [{ id: 5, name_realm: 'Torbjorn-Illidan' }] };
        return undefined;
      },
      rpc: (name, args) => {
        if (name === 'resolve_actor_name') {
          return { data: args['p_actor_id'] === 'actor-1' ? 'Aur' : 'Kat' };
        }
        return undefined;
      }
    });
  }

  // Each change is a list item under its day.
  const lines = () => screen.findAllByRole('listitem').then((all) => all.filter((li) => li.closest('.audit-day')));

  it('shows every change in plain words, newest first, with names and detail resolved', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/audit-log', auditHandlers());
    await screen.findByText('2 changes.');
    const rows = await lines();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/Kat.*Torbjorn-Illidan.*Target Tank Count: 2, Target Heal Count: 5/);
    expect(rows[1]).toHaveTextContent(/Aur.*6 wk \/ 80%/);
  });

  it("shows Automatic as who made a scheduled job's change (#1608)", async () => {
    const automatic = {
      id: 3,
      actor_id: null,
      automatic: true,
      action: 'Signups Closed',
      target_type: 'team_seasons',
      target_id: 9,
      detail: { season: 'MID3' },
      created_at: '2026-09-03T12:00:00Z'
    };
    renderApp(
      '/g/wga/t/phoenix/officer/settings/audit-log',
      officerHandlers({ from: (read) => (read.table === 'audit_log' ? { data: [automatic] } : undefined) })
    );
    await screen.findByText('1 change.');
    expect((await lines())[0]).toHaveTextContent('Automatic');
  });

  it('filters by search, across officer, change and raider, and by officer', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/audit-log', auditHandlers());
    await screen.findByText('2 changes.');
    await userEvent.type(screen.getByRole('searchbox'), 'torbjorn');
    expect(await lines()).toHaveLength(1);
    expect((await lines())[0]).toHaveTextContent('Kat');
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Officer' }), 'Aur');
    expect(await lines()).toHaveLength(1);
    expect((await lines())[0]).toHaveTextContent('6 wk / 80%');
  });

  it('says so when a search matches nothing', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/audit-log', auditHandlers());
    await screen.findByText('2 changes.');
    await userEvent.type(screen.getByRole('searchbox'), 'nothing matches this');
    expect(await screen.findByText('No changes match.')).toBeInTheDocument();
  });

  it('pages a long log 50 at a time, resetting to page 1 on a new search', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({
      id: i + 1,
      actor_id: 'actor-1',
      action: `Action ${i + 1}`,
      target_type: null,
      target_id: null,
      detail: null,
      created_at: `2026-09-01T${String(i % 24).padStart(2, '0')}:00:00Z`
    }));
    renderApp(
      '/g/wga/t/phoenix/officer/settings/audit-log',
      officerHandlers({
        from: (read) => (read.table === 'audit_log' ? { data: rows } : undefined),
        rpc: (name) => (name === 'resolve_actor_name' ? { data: 'Aur' } : undefined)
      })
    );
    await screen.findByText('60 changes.');
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(await lines()).toHaveLength(50);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await userEvent.type(screen.getByRole('searchbox'), 'Action'); // still matches all 60
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
  });

  it('folds the same change made again and again into one line that opens', async () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({
      id: i + 1,
      actor_id: 'actor-1',
      action: 'Trial Thresholds Set',
      target_type: null,
      target_id: null,
      detail: `${i} wk`,
      created_at: `2026-09-01T12:0${i}:00Z`
    }));
    renderApp(
      '/g/wga/t/phoenix/officer/settings/audit-log',
      officerHandlers({
        from: (read) => (read.table === 'audit_log' ? { data: rows } : undefined),
        rpc: (name) => (name === 'resolve_actor_name' ? { data: 'Aur' } : undefined)
      })
    );
    await screen.findByText('4 changes.');
    expect(screen.queryByText(/3 wk/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all 4' }));
    expect(screen.getByText(/3 wk/)).toBeInTheDocument();
    expect(screen.getByText(/0 wk/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.queryByText(/3 wk/)).not.toBeInTheDocument();
  });

  it('says so when the log is empty', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/audit-log',
      officerHandlers({ from: (read) => (read.table === 'audit_log' ? { data: [] } : undefined) })
    );
    expect(await screen.findByText('Nothing has been changed yet.')).toBeInTheDocument();
  });
});

// -- Danger zone --------------------------------------------------------------

describe('Danger zone', () => {
  const SEASONS = [
    { code: 'MID1', display_name: 'Midnight Season 1', starts_at: '2026-01-01', ends_at: '2026-03-31' },
    { code: 'MID2', display_name: 'Midnight Season 2', starts_at: '2026-04-01', ends_at: null }
  ];

  it('is labeled Archive season, not Close Season', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/danger',
      officerHandlers({
        from: (read) => {
          if (read.table === 'seasons') return { data: SEASONS };
          if (read.table === 'team_settings') return { data: {} };
          if (read.table === 'players') return { data: [] };
          if (read.table === 'attendance') return { data: [] };
          return undefined;
        }
      })
    );
    await screen.findByRole('button', { name: 'Archive season' });
    expect(screen.getByRole('button', { name: 'Archive season' })).toBeInTheDocument();
    expect(screen.queryByText(/Close Season/)).not.toBeInTheDocument();
  });

  it('archives the closable tier: reads the team’s first raid night, then closes the books', async () => {
    const calls: [string, unknown][] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/danger',
      officerHandlers({
        from: (read) => {
          if (read.table === 'seasons') return { data: SEASONS };
          if (read.table === 'team_settings') return { data: {} };
          if (read.table === 'players') {
            return {
              data: [
                {
                  id: 1,
                  name_realm: 'Aur-Illidan',
                  nickname: null,
                  is_trial: false,
                  is_bench: false,
                  tier_pieces_equipped: null,
                  join_date: '2025-01-01',
                  classes_specs: { class: 'Warrior', spec: 'Protection', role: 'Tank' }
                }
              ]
            };
          }
          if (read.table === 'attendance') {
            return {
              data: [
                {
                  id: 1,
                  player_id: 1,
                  raid_date: '2026-01-05',
                  status: 'Present',
                  report_excluded: false,
                  report_title: null,
                  source: null
                }
              ]
            };
          }
          return undefined;
        },
        rpc: (name, args) => {
          calls.push([name, args]);
          if (name === 'team_season_start') return { data: '2026-01-01' };
          if (name === 'close_season') return { data: { seasonHistory: [{ code: 'MID1' }] } };
          return undefined;
        }
      })
    );
    await screen.findByRole('button', { name: 'Archive season' });
    await userEvent.click(screen.getByRole('button', { name: 'Archive season' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, Archive' }));
    await expect.poll(() => calls.filter(([n]) => n === 'close_season').length).toBe(1);
    const [, closeArgs] = calls.find(([n]) => n === 'close_season')!;
    expect(closeArgs).toMatchObject({ p_team_id: 1, p_season: 'MID1' });
    expect(await screen.findByRole('status')).toHaveTextContent('Season archived.');
  });

  it('disables the control once every tier that has ended is closed', async () => {
    renderApp(
      '/g/wga/t/phoenix/officer/settings/danger',
      officerHandlers({
        from: (read) => {
          if (read.table === 'seasons') return { data: SEASONS };
          if (read.table === 'team_settings') return { data: { history: [{ code: 'MID1' }] } };
          if (read.table === 'players') return { data: [] };
          if (read.table === 'attendance') return { data: [] };
          return undefined;
        }
      })
    );
    await screen.findByRole('heading', { level: 2, name: 'Archive season' });
    expect(screen.getByRole('button', { name: 'Archive season' })).toBeDisabled();
    expect(screen.getByText('Every season that has ended is closed for this team.')).toBeInTheDocument();
  });
});

// -- Loot (#1560) ------------------------------------------------------------

describe('Loot settings', () => {
  const LEADER_PERSON = {
    ...OFFICER_PERSON,
    teams: [{ ...OFFICER_PERSON.teams[0]!, role: 'team_leader' }]
  };
  const lootRow = (lootSystem: string | null) => (read: Read) =>
    read.table === 'team_settings' ? { data: { lootSystem } } : undefined;

  it('shows a team with no choice yet on the Priority system, with its numbers', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/loot', officerHandlers({ from: lootRow(null) }));
    expect(await screen.findByRole('radio', { name: /Priority system/ })).toBeChecked();
    expect(await screen.findByRole('heading', { name: 'How priority is worked out' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Mythic list, has the Champion copy' })).toHaveValue(0.95);
    expect(screen.getByRole('spinbutton', { name: 'Mythic list, has the Champion copy' })).toBeDisabled();
    expect(screen.getByText(/Changing these numbers needs the Team plan/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Council with sims/ })).toBeDisabled();
  });

  it('is read-only for an officer', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/loot', officerHandlers({ from: lootRow('council') }));
    expect(await screen.findByRole('radio', { name: /Loot council/ })).toBeChecked();
    expect(screen.getByText('Only the team leader can change this.')).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(within(screen.getByRole('radiogroup')).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Loot council' })).toBeInTheDocument();
  });

  it('lets the team leader switch the system and save it', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/loot',
      officerHandlers({
        person: LEADER_PERSON,
        from: lootRow('priority'),
        rpc: (name, args) => {
          if (name === 'set_team_setting') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    const group = within(await screen.findByRole('region', { name: 'Loot system' }));
    // Nothing to save until another system is picked.
    expect(group.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /^Wishlist/ }));
    expect(screen.getByRole('heading', { name: 'Wishlist' })).toBeInTheDocument();
    await userEvent.click(group.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_team_id: 1, p_updates: { lootSystem: 'wishlist' }, p_skip_audit: true });
  });

  it('lets the team leader pick Council with sims and shows its card (#2242)', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/loot',
      officerHandlers({
        person: LEADER_PERSON,
        from: lootRow('priority'),
        rpc: (name, args) => {
          if (name === 'set_team_setting') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    const group = within(await screen.findByRole('region', { name: 'Loot system' }));
    await userEvent.click(screen.getByRole('radio', { name: /Council with sims/ }));
    expect(screen.getByRole('heading', { name: 'Council with sims' })).toBeInTheDocument();
    await userEvent.click(group.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_updates: { lootSystem: 'sims' } });
  });

  it('starts every team on today’s access, read-only for an officer', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings/loot', officerHandlers({ from: lootRow(null) }));
    const history = within(await screen.findByRole('group', { name: 'Who can open loot history' }));
    expect(history.getByRole('radio', { name: /Everyone on the team/ })).toBeChecked();
    expect(history.getByRole('radio', { name: /Officers only/ })).toBeDisabled();
    const imports = within(screen.getByRole('group', { name: 'Who can import RCLootCouncil exports' }));
    expect(imports.getByRole('radio', { name: /^Officers/ })).toBeChecked();
    expect(screen.getByText('Only the team leader can change who has access.')).toBeInTheDocument();
  });

  it('lets the team leader keep loot history to officers and import to themselves (#1560)', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/loot',
      officerHandlers({
        person: LEADER_PERSON,
        from: lootRow('priority'),
        rpc: (name, args) => {
          if (name === 'set_team_setting') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Officers only/ }));
    await userEvent.click(screen.getByRole('radio', { name: /Team leader only/ }));
    const card = screen.getByRole('region', { name: 'Access' });
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_team_id: 1,
      p_updates: { lootHistoryAccess: 'officers', lootImportAccess: 'leader' }
    });
  });
});

// Settings > Loot > Sims (#1888 part 1): the team's sim settings, one Save.
describe('Sim settings', () => {
  const LEADER_PERSON = {
    ...OFFICER_PERSON,
    teams: [{ ...OFFICER_PERSON.teams[0]!, role: 'team_leader' }]
  };
  const SIMS = '/g/wga/t/phoenix/officer/settings/loot/sims';
  const simsRow =
    (config: Record<string, unknown> = {}) =>
    (read: Read) =>
      read.table === 'team_settings' ? { data: { config } } : undefined;
  const asLeader = (calls: unknown[], config: Record<string, unknown> = {}) =>
    officerHandlers({
      person: LEADER_PERSON,
      from: simsRow(config),
      rpc: (name, args) => {
        if (name === 'set_team_setting') {
          calls.push(args);
          return { data: {} };
        }
        return undefined;
      }
    });

  it('starts on the defaults, read-only for an officer', async () => {
    renderApp(SIMS, officerHandlers({ from: simsRow() }));
    const days = await screen.findByRole('spinbutton', { name: 'A sim goes out of date after' });
    expect(days).toHaveValue(14);
    expect(days).toBeDisabled();
    expect(screen.getByText('Only the team leader can change these.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Heroic' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Normal' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Percent' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'As it is' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Setup 1 name' })).toHaveValue('Single target');
    expect(screen.getByRole('checkbox', { name: /Raid buffs on/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /High precision/ })).not.toBeChecked();
    // The Loot and Sims tabs.
    expect(screen.getByRole('link', { name: 'Sims' })).toHaveAttribute('aria-current', 'page');
  });

  it('lets the team leader change them and saves every key at once', async () => {
    const calls: unknown[] = [];
    renderApp(SIMS, asLeader(calls));
    const days = await screen.findByRole('spinbutton', { name: 'A sim goes out of date after' });
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await userEvent.clear(days);
    await userEvent.type(days, '0');
    expect(screen.getByText('Enter a whole number of days, from 1 to 365.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await userEvent.clear(days);
    await userEvent.type(days, '5');
    await userEvent.click(screen.getByRole('radio', { name: 'Raw numbers' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Fully upgraded' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mythic' }), 'As it drops');
    await userEvent.click(screen.getByRole('checkbox', { name: /High precision/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a setup' }));
    expect(screen.getByText('Give every setup a name.')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox', { name: 'Setup 2 name' }), 'Several targets');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_team_id: 1,
      p_updates: {
        simStaleDays: 5,
        simGainMode: 'raw',
        simEquipped: 'upgraded',
        simUpgrade: { mythic: 'drop', heroic: 'max' },
        simChecks: { highPrecision: true, buffs: true },
        simSetups: [
          { name: 'Single target', fightStyle: 'Patchwerk', targets: 1, minutes: 5, weight: 1 },
          { name: 'Several targets', fightStyle: 'Patchwerk', targets: 3, minutes: 5, weight: 1 }
        ]
      }
    });
  });

  it('shows each setup’s share of the weight, and refuses two setups alike', async () => {
    renderApp(
      SIMS,
      asLeader([], {
        simSetups: [
          { id: 'a', name: 'Single target', fightStyle: 'Patchwerk', targets: 1, minutes: 5, weight: 70 },
          { id: 'b', name: 'Several targets', fightStyle: 'Patchwerk', targets: 3, minutes: 5, weight: 30 }
        ]
      })
    );
    expect(await screen.findByText('70%')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    const targets = screen.getByRole('spinbutton', { name: 'Several targets targets' });
    await userEvent.clear(targets);
    await userEvent.type(targets, '1');
    expect(screen.getByText('Two setups have the same fight, targets and length.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  // #1888 part 2: the rest of Out of date.
  it('saves a set day each week, the gear rise, hiding and one at any difficulty', async () => {
    const calls: unknown[] = [];
    renderApp(SIMS, asLeader(calls));
    await userEvent.click(await screen.findByRole('radio', { name: 'On a set day each week' }));
    expect(screen.queryByRole('spinbutton', { name: 'A sim goes out of date after' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Every week on' }), 'Thursday');
    expect(screen.getByText(/goes out of date each Thursday/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Or when gear goes up' })).toHaveValue('3');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Or when gear goes up' }), 'Never');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Then' }), 'Hide it');
    await userEvent.click(screen.getByRole('checkbox', { name: /Need one per difficulty/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_updates: {
        simStaleMode: 'weekday',
        simStaleWeekday: 4,
        simGearRise: null,
        simStaleThen: 'hide',
        simNeedEach: false
      }
    });
  });

  it('lets the team leader set how many days a sim stays up to date (#1443)', async () => {
    const calls: unknown[] = [];
    renderApp(SIMS, asLeader(calls, { simStaleDays: 10 }));
    const days = await screen.findByRole('spinbutton', { name: 'A sim goes out of date after' });
    expect(days).toHaveValue(10);
    await userEvent.clear(days);
    await userEvent.type(days, '5');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_team_id: 1, p_updates: { simStaleDays: 5 } });
  });
});

describe('What gets counted as loot received (#1561)', () => {
  const LOOT = ['Upgrade', 'Upgrade', 'OS/M+', 'Disenchant', 'Mythic+'].map((response, id) => ({ id, response }));
  const handlers = (lootResponses: unknown, calls: unknown[] = []) =>
    officerHandlers({
      from: (read) =>
        read.table === 'team_settings'
          ? { data: { lootSystem: null, lootResponses } }
          : read.table === 'rclc_loot'
            ? { data: LOOT }
            : undefined,
      rpc: (name, args) => {
        if (name === 'set_loot_responses') {
          calls.push(args);
          return { data: {} };
        }
        return undefined;
      }
    });

  it('starts a team with no list from its imports, counted as today, and an officer saves it', async () => {
    const calls: unknown[] = [];
    renderApp('/g/wga/t/phoenix/officer/settings/loot', handlers(null, calls));
    await screen.findByRole('heading', { name: 'What gets counted as loot received' });
    expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Upgrade counts as' })).toHaveValue('main');
    expect(screen.getByRole('combobox', { name: 'OS/M+ counts as' })).toHaveValue('off');
    expect(screen.getByText('used 2 times')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Disenchant/ })).not.toBeInTheDocument();

    const card = screen.getByRole('region', { name: 'What gets counted as loot received' });
    await userEvent.selectOptions(within(card).getByRole('combobox', { name: 'Mythic+ counts as' }), 'off');
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_team_id: 1,
      p_responses: {
        buttons: [
          { text: 'Upgrade', countsAs: 'main' },
          { text: 'Mythic+', countsAs: 'off' },
          { text: 'OS/M+', countsAs: 'off' }
        ],
        groups: []
      }
    });
  });

  it('offers used responses the list leaves out, as Hidden, and a removed row comes back to add', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/loot',
      handlers({ buttons: [{ text: 'Upgrade', countsAs: 'main' }], groups: [] }, calls)
    );
    expect(
      await screen.findByText(
        "2 responses from your imports aren't on your list. They count as Hidden: not counted and not shown to raiders."
      )
    ).toBeInTheDocument();
    const add = screen.getByRole('button', { name: 'Add a response from your imports' });
    await userEvent.click(add);
    await userEvent.click(screen.getByRole('menuitem', { name: /^OS\/M\+ \(used/ }));
    expect(screen.getByRole('combobox', { name: 'OS/M+ counts as' })).toHaveValue('off');

    await userEvent.click(screen.getByRole('button', { name: 'Remove Upgrade' }));
    await userEvent.click(add);
    expect(screen.getByRole('menuitem', { name: 'Upgrade (used 2 times)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ p_responses: { buttons: [{ text: 'OS/M+', countsAs: 'off' }], groups: [] } });
  });

  it('adds a button group with its own buttons, and reorders and removes buttons', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings/loot',
      handlers(
        {
          buttons: [
            { text: 'Upgrade', countsAs: 'main' },
            { text: 'OS/M+', countsAs: 'off' }
          ],
          groups: []
        },
        calls
      )
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Move OS/M+ up' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Upgrade' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Add a button group' }), 'Armor Token');
    await userEvent.click(screen.getByRole('button', { name: 'Add group' }));
    await userEvent.click(screen.getByRole('button', { name: /Add a button to Armor Token/ }));
    const group = screen.getByRole('region', { name: 'Button group: Armor Token' });
    await userEvent.type(within(group).getByRole('textbox', { name: 'Button 1 text' }), '2/4 Set');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toMatchObject({
      p_responses: {
        buttons: [{ text: 'OS/M+', countsAs: 'off' }],
        groups: [{ name: 'Armor Token', buttons: [{ text: '2/4 Set', countsAs: 'main' }] }]
      }
    });
  });
});

describe('Attendance: a Tentative no-show (#1846)', () => {
  it('shows the saved choice and saves a new one, Needs a look as null', async () => {
    const calls: unknown[] = [];
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        from: (read) =>
          read.table === 'team_settings'
            ? { data: { attendanceTentative: 'No Show' } }
            : read.table === 'raid_zones'
              ? { data: [] }
              : undefined,
        rpc: (name, args) => {
          if (name === 'set_team_attendance_tentative') {
            calls.push(args);
            return { data: {} };
          }
          return undefined;
        }
      })
    );
    const select = (await screen.findByRole('combobox', {
      name: "Said Tentative, then wasn't in the log"
    })) as HTMLSelectElement;
    expect(select.value).toBe('No Show');
    await userEvent.selectOptions(select, 'Needs a look (an officer picks)');
    await userEvent.click(within(select.closest('.set-row') as HTMLElement).getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls).toEqual([{ p_team_id: 1, p_status: null }]);
  });
});

describe('RSVP answers a team offers (#1932)', () => {
  const handlers = (rsvpOff: string[], calls: unknown[]) =>
    officerHandlers({
      from: (read) =>
        read.table === 'team_settings' ? { data: { rsvpOff } } : read.table === 'raid_zones' ? { data: [] } : undefined,
      rpc: (name, args) => {
        if (name === 'set_team_rsvp_off') {
          calls.push(args);
          return { data: {} };
        }
        return undefined;
      }
    });

  it('ticks every answer for a team that turned none off, and saves an unticked one', async () => {
    const calls: unknown[] = [];
    const { client } = renderApp('/g/wga/t/phoenix/officer/settings', handlers([], calls));
    const tentative = await screen.findByRole('checkbox', { name: 'Tentative' });
    expect(tentative).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Late' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Absent' })).not.toBeInTheDocument();
    const card = tentative.closest('.set-row') as HTMLElement;
    expect(within(card).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.click(tentative);
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await expect.poll(() => calls).toEqual([{ p_team_id: 1, p_off: ['Tentative'] }]);
    // The bot is asked to bring the team's posted sheets up to date.
    await expect
      .poll(() => client.authCalls.filter(([kind]) => kind === 'invoke'))
      .toEqual([
        [
          'invoke',
          ['discord-bot-webhook', { body: { action: 'signupSheetsRefresh', team: 'phoenix', teamId: 1, payload: {} } }]
        ]
      ]);
  });

  it('shows a turned-off answer unticked and drops the Tentative no-show choice with it', async () => {
    renderApp('/g/wga/t/phoenix/officer/settings', handlers(['Tentative'], []));
    expect(await screen.findByRole('checkbox', { name: 'Tentative' })).not.toBeChecked();
    expect(screen.queryByLabelText("Said Tentative, then wasn't in the log")).not.toBeInTheDocument();
  });
});

describe('Attendance: how each mark counts (#1525)', () => {
  it("shows the team's shares, labels Tentative's choices with them, and saves a change with its mode", async () => {
    const calls: unknown[] = [];
    const set = (from: string, excused: number) =>
      [
        ['Present', 1],
        ['Bench', 1],
        ['Extended Leave', 1],
        ['Excused', excused],
        ['Late (with notice)', 0.9],
        ['Late (no notice)', 0.5],
        ['No Show', 0]
      ].map(([status, share]) => ({ effective_from: from, status, share }));
    renderApp(
      '/g/wga/t/phoenix/officer/settings',
      officerHandlers({
        from: (read) =>
          read.table === 'team_attendance_shares'
            ? { data: [...set('2026-11-01', 0.6), ...set('2000-01-01', 0.8)] }
            : read.table === 'team_settings'
              ? { data: { mode: 'from_change' } }
              : read.table === 'raid_zones'
                ? { data: [] }
                : undefined,
        rpc: (name, args) => {
          if (name === 'set_team_attendance_shares') {
            calls.push(args);
            return { data: null };
          }
          return undefined;
        }
      })
    );
    const excused = (await screen.findByLabelText('Excused')) as HTMLInputElement;
    expect(excused.value).toBe('60');
    expect(screen.getByRole('radio', { name: /From the change on/ })).toBeChecked();
    const tentative = screen.getByRole('combobox', {
      name: "Said Tentative, then wasn't in the log"
    }) as HTMLSelectElement;
    expect([...tentative.options].map((o) => o.textContent)).toContain('Excused (60%)');

    await userEvent.clear(excused);
    await userEvent.type(excused, '100');
    await userEvent.click(screen.getByRole('radio', { name: /Recount the season/ }));
    const card = excused.closest('.set-row') as HTMLElement;
    await userEvent.click(within(card).getByRole('button', { name: 'Save' }));
    await expect
      .poll(() => calls)
      .toEqual([
        {
          p_team_id: 1,
          p_mode: 'recount',
          p_shares: {
            Present: 1,
            Bench: 1,
            'Extended Leave': 1,
            'Late (with notice)': 0.9,
            Excused: 1,
            'Late (no notice)': 0.5,
            'No Show': 0
          }
        }
      ]);
  });
});
