import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { wishlistSeasonOptions } from './WishlistEditingCard';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';

// Settings > Season > Wishlist editing (#1823).

const PATH = '/g/wga/t/phoenix/officer/settings/season';

const person = (role: 'officer' | 'team_leader') => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role,
      characters: [{ player_id: 1, name_realm: 'Katorri-Stormrage', url_code: null, archived_at: null }]
    }
  ]
});

// Season 2 has its raid; Season 3 is named but its raid isn't added yet (#1928).
const SEASONS = [
  { code: 'MID2', display_name: 'Midnight Season 2', starts_at: '2026-01-01', ends_at: null },
  { code: 'MID3', display_name: 'Midnight Season 3', starts_at: null, ends_at: null }
];

function handlers(
  role: 'officer' | 'team_leader',
  rpcs: [string, Record<string, unknown>][] = [],
  open: string[] = [],
  unlocked = 0,
  view: string | null = null
): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'Katorri#1', discord: { id: 'd', name: 'Katorri' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'd' };
      if (name === 'resolve_person') return { data: person(role) };
      if (name === 'set_team_season') {
        rpcs.push([name, args]);
        return { data: null };
      }
      return base.rpc!(name, args);
    },
    from(read: Read) {
      if (read.table === 'seasons') return { data: SEASONS };
      if (read.table === 'raid_zones') return { data: [{ season: 'MID1' }, { season: 'MID2' }] };
      if (read.table === 'team_settings' && read.columns?.startsWith('view:')) return { data: { view } };
      if (read.table === 'team_seasons')
        return { data: open.map((season_code) => ({ season_code, wishlist_open: true })) };
      if (read.table === 'players' && read.filters.some(([, column]) => column === 'wishlist_allowed'))
        return { data: Array.from({ length: unlocked }, (_, i) => ({ id: i + 1 })) };
      return base.from!(read);
    }
  });
}

describe('Wishlist editing switch', () => {
  it('lets the team leader turn it on, leaving signups alone', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers('team_leader', rpcs));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Raiders can edit' }));
    expect(rpcs).toEqual([['set_team_season', { p_team_id: 1, p_season_code: 'MID2', p_wishlist_open: true }]]);
  });

  it('hides the switch from an officer who cannot lead the team', async () => {
    renderApp(PATH, handlers('officer'));
    expect(await screen.findByText(/Only the team leader can turn wishlist editing on or off\./)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Raiders can edit' })).toBeNull();
  });
});

describe('One season open at a time (#2206)', () => {
  it('says what opening a season closes before it does, then what it did', async () => {
    renderApp(PATH, handlers('team_leader', [], ['MID3'], 2));
    expect(
      await screen.findByText(
        'Midnight Season 3 is open now. Turning this on closes it and ends the individual unlock for 2 raiders.'
      )
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Raiders can edit' }));
    expect(
      await screen.findByText(
        'Midnight Season 2 wishlists are open. Midnight Season 3’s are closed. Ended the individual unlock for 2 raiders.'
      )
    ).toBeInTheDocument();
  });

  it('says nothing extra when no season is open and no one is unlocked', async () => {
    renderApp(PATH, handlers('team_leader'));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Raiders can edit' }));
    expect(screen.queryByText(/Turning this on/)).toBeNull();
    expect(await screen.findByText('Midnight Season 2 wishlists are open.')).toBeInTheDocument();
  });

  it('tells an officer who cannot change it which season is open', async () => {
    renderApp(PATH, handlers('officer', [], ['MID3'], 2));
    expect(await screen.findByText('Midnight Season 3 is open now.')).toBeInTheDocument();
    expect(screen.queryByText(/Turning this on/)).toBeNull();
  });
});

describe('Wishlists open for a season Loot priority does not show (#2204)', () => {
  it('says so on Live season, and that it catches up by itself', async () => {
    renderApp(PATH, handlers('team_leader', [], ['MID3']));
    expect(
      await screen.findByText(
        'Raiders can edit their Midnight Season 3 wishlists. Loot priority shows Midnight Season 2, so it won’t list those picks until Season View is on Midnight Season 3. On Live season that happens by itself when Midnight Season 3 starts.'
      )
    ).toBeInTheDocument();
  });

  it('says a pinned Season View stays until someone changes it', async () => {
    renderApp(PATH, handlers('officer', [], ['MID3'], 0, 'MID2'));
    expect(
      await screen.findByText(/Season View stays on Midnight Season 2 until someone changes it\.$/)
    ).toBeInTheDocument();
  });

  it.each([
    ['both are on the live season', ['MID2'], null],
    ['Season View is on the open season', ['MID3'], 'MID3'],
    ['no season is open', [], 'MID3']
  ])('says nothing when %s', async (_, open, view) => {
    renderApp(PATH, handlers('team_leader', [], open as string[], 0, view as string | null));
    await screen.findByLabelText('Wishlist season');
    expect(screen.queryByText(/Raiders can edit their Midnight/)).toBeNull();
  });
});

describe('Wishlist editing seasons (#1928)', () => {
  it('leaves out a finished season, unless it is open and needs closing (#2206)', () => {
    const season = (code: string, starts_at: string | null, ends_at: string | null) => ({
      code,
      display_name: code,
      starts_at,
      ends_at,
      hasRaid: true
    });
    const list = [
      season('MID1', '2026-01-01', '2026-05-31'),
      season('MID2', '2026-06-01', null),
      season('MID3', null, null)
    ];
    const offered = (open: string[]) => wishlistSeasonOptions(list, open).map((s) => s.code);
    expect(offered([])).toEqual(['MID2', 'MID3']);
    expect(offered(['MID1'])).toEqual(['MID1', 'MID2', 'MID3']);
  });

  it('offers only seasons whose raid has been added', async () => {
    renderApp(PATH, handlers('team_leader'));
    const select = await screen.findByLabelText('Wishlist season');
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Midnight Season 2']);
  });

  it('keeps a season already open without a raid, so it can be closed', async () => {
    const rpcs: [string, Record<string, unknown>][] = [];
    renderApp(PATH, handlers('team_leader', rpcs, ['MID3']));
    const select = await screen.findByLabelText('Wishlist season');
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Midnight Season 2',
      'Midnight Season 3 (no raid yet)'
    ]);
    await userEvent.selectOptions(select, 'MID3');
    expect(screen.getByText(/raid hasn.t been added yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Raiders can edit' }));
    expect(rpcs).toEqual([['set_team_season', { p_team_id: 1, p_season_code: 'MID3', p_wishlist_open: false }]]);
  });
});
