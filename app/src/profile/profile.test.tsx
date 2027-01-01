import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, filterValue, seededHandlers, type Read } from '../test/fakeSupabase';
import { attendance, characterLinks, equippedGear, formatJoinDate, seasonLoot, timeAgoLabel } from './profile';
import { latestSelfReceivedUpdate, lootPriority } from './lootPriority';
import { wishlistSummary } from './wishlist';
import { simsLine } from '../sims/SimsCard';
import raidbotsReport from '../sims/fixtures/raidbots-droptimizer.json';

const SEASON = { name: 'Midnight Season 2', code: 'MID2', start: '2026-08-01', end: '2026-12-31' };

// The tier went live a fortnight before this team first raided it, so a
// night in that gap counts for nobody.
const TIER_START = '2026-07-18';

describe('attendance', () => {
  const rows = [
    { raid_date: '2026-07-20', status: 'No Show', report_excluded: false },
    { raid_date: '2026-08-05', status: 'Excused', report_excluded: false },
    { raid_date: '2026-08-12', status: 'Present', report_excluded: false },
    { raid_date: '2026-08-14', status: 'Late (no notice)', report_excluded: false },
    { raid_date: '2026-08-15', status: 'No Show', report_excluded: true },
    { raid_date: '2026-08-19', status: 'No Show', report_excluded: false },
    { raid_date: '2026-08-21', status: 'Present', report_excluded: false },
    { raid_date: '2026-08-26', status: 'Not on Roster', report_excluded: false },
    { raid_date: '2026-08-28', status: null, report_excluded: false }
  ];

  it('weights the nights from the join date and flags the season’s missed and late nights', () => {
    expect(attendance(rows, SEASON, '2026-08-10')).toEqual({
      pct: 62.5,
      flagged: [
        { date: '2026-08-19', status: 'No Show' },
        { date: '2026-08-14', status: 'Late (no notice)' },
        { date: '2026-08-05', status: 'Excused' }
      ]
    });
  });

  it('gives full credit before a first counted night', () => {
    expect(attendance([], SEASON, null).pct).toBe(100);
  });
});

describe('seasonLoot', () => {
  const award = (id: number, track: string, season: string, at: string) => ({
    id,
    track,
    season,
    awarded_at: at,
    items: { name: `Item ${id}` }
  });

  it('keeps the current season, newest first, with the last day’s awards together', () => {
    const loot = seasonLoot(
      [
        award(1, 'Myth', 'MID1', '2026-05-01T18:00:00Z'),
        award(2, 'Hero', 'MID2', '2026-08-20T18:00:00Z'),
        award(3, 'Myth', 'MID2', '2026-08-28T02:00:00Z'),
        award(4, 'Champion', 'MID2', '2026-08-27T23:30:00Z')
      ],
      SEASON
    );
    expect(loot.awards.map((a) => [a.name, a.difficulty, a.date])).toEqual([
      ['Item 3', 'Mythic', 'Aug 27, 2026'],
      ['Item 4', 'Normal', 'Aug 27, 2026'],
      ['Item 2', 'Heroic', 'Aug 20, 2026']
    ]);
    // 02:00 UTC on the 28th is raid night the 27th on Eastern time.
    expect(loot.last?.awards.map((a) => a.name)).toEqual(['Item 3', 'Item 4']);
  });
});

describe('header helpers', () => {
  it('builds character links from the realm as the sites spell it', () => {
    expect(characterLinks("Torbjorn-Kel'Thuzad")?.raiderIo).toBe('https://raider.io/characters/us/kelthuzad/Torbjorn');
    expect(characterLinks('Angryamazon-Area 52')?.armory).toBe(
      'https://worldofwarcraft.com/en-us/character/us/area-52/Angryamazon'
    );
  });

  it('writes the join date the way the current site does', () => {
    expect(formatJoinDate('2026-08-10')).toBe('Aug 10, 2026');
  });

  it("labels a signal's age, blank when it has never fired (#1311)", () => {
    expect(timeAgoLabel(null)).toBe('');
    expect(timeAgoLabel(new Date().toISOString())).toBe('just now');
    expect(timeAgoLabel(new Date(Date.now() - 3 * 86400000).toISOString())).toBe('3d ago');
  });

  it('takes the latest of approved self-received rows, ignoring never-touched ones', () => {
    expect(
      latestSelfReceivedUpdate([
        { track: 'Hero', source: 'x', slot: null, updated_at: '2026-09-01T00:00:00Z', items: null },
        { track: 'Myth', source: 'y', slot: null, updated_at: '2026-09-10T00:00:00Z', items: null },
        { track: 'Myth', source: 'z', slot: null, updated_at: null, items: null }
      ])
    ).toBe('2026-09-10T00:00:00Z');
    expect(latestSelfReceivedUpdate([])).toBeNull();
  });

  it('lists equipped gear in gear-panel order, naming unknown items by id', () => {
    const gear = equippedGear(
      [
        { equipment_slot: 'TRINKET_1', wow_item_id: 2, item_level: 318, track: 'Hero' },
        { equipment_slot: 'HEAD', wow_item_id: 1, item_level: 321, track: 'Myth' },
        { equipment_slot: 'NECK', wow_item_id: 9, item_level: 300, track: null }
      ],
      new Map([
        [1, { name: 'Helm', icon: 'inv_helm', is_ptr: false }],
        [2, { name: 'Trinket', icon: null, is_ptr: true }]
      ])
    );
    // The link Wowhead's tooltip reads, as on the BiS list (#1769).
    expect(gear.map((g) => g.link)).toEqual([
      { wowId: 1, ptr: false, icon: 'inv_helm' },
      { wowId: 9, ptr: false, icon: null },
      { wowId: 2, ptr: true, icon: null }
    ]);
    expect(gear.map((g) => [g.slot, g.item])).toEqual([
      ['Head', 'Helm'],
      ['Neck', 'Item #9'],
      ['Trinket 1', 'Trinket']
    ]);
  });
});

// The profile page against a fake database, signed in as `person`.
const TORBJORN = {
  id: 11,
  name_realm: 'Torbjorn-Illidan',
  nickname: 'Raz',
  url_code: 'tb000011',
  is_trial: false,
  is_bench: false,
  is_backup_tank: true,
  is_backup_healer: false,
  m_plus_excluded: false,
  m_plus_note: null,
  join_date: '2026-08-10',
  tier_pieces_equipped: 4,
  classes_specs: { class: 'Death Knight', spec: 'Frost', role: 'Melee' }
};

const person = (role: string, playerId: number | null) => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role,
      characters: playerId
        ? [{ player_id: playerId, name_realm: 'X-Illidan', url_code: 'tb000011', archived_at: null }]
        : []
    }
  ]
});

// The season window (#1269): the tier from the seasons table, its start
// overridden by the team's own first raid night, which team_season_start()
// answers. A null night is a team with no raid night in the tier yet,
// which reads the tier's own start.
function profileHandlers(
  who: ReturnType<typeof person> | null,
  tables: Record<string, (read: Read) => unknown> = {},
  firstNight: string | null = SEASON.start
) {
  const base = seededHandlers();
  return seededHandlers({
    ...(who ? { session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }) } : {}),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: who ? 'discord-x' : null };
      if (name === 'resolve_person') return { data: who };
      if (name === 'team_season_start') return { data: firstNight };
      return base.rpc!(name, args);
    },
    from(read) {
      if (read.table in tables) return tables[read.table]!(read) as never;
      if (read.table === 'players' && read.single) return { data: TORBJORN };
      if (read.table === 'seasons') {
        return {
          data: [{ code: SEASON.code, display_name: SEASON.name, starts_at: TIER_START, ends_at: SEASON.end }]
        };
      }
      if (read.table === 'mplus_exclusion_requests') return { data: { officer_notes: 'Sockets missing' } };
      return base.from!(read);
    }
  });
}

// #2206: one raider's unlock is for the live season, while the team has none open.
describe('a raider an officer unlocked', () => {
  const page = (view: string | null, open: string[]) =>
    renderApp(
      '/g/wga/t/phoenix/me/wishlist',
      profileHandlers(person('raider', 11), {
        players: (read) => ({ data: read.single ? { ...TORBJORN, wishlist_allowed: true } : [] }),
        team_settings: () => ({ data: { view } }),
        item_preferences: () => ({ data: [] }),
        tier_token_map: () => ({ data: [] }),
        raid_zones: () => ({ data: [{ wcl_zone_id: 99, season: SEASON.code }] }),
        items: () => ({
          data: [
            {
              id: 10,
              name: 'Helm of the Abyss',
              slot: 'Head',
              wcl_zone_id: 99,
              is_placeholder: false,
              armor_type: null,
              main_stats: null,
              weapon_subtype: null,
              source: null,
              wow_item_id: 268252,
              is_ptr: false,
              icon: null
            }
          ]
        }),
        team_seasons: () => ({ data: open.map((season_code) => ({ season_code, wishlist_open: true })) }),
        seasons: () => ({
          data: [
            { code: SEASON.code, display_name: SEASON.name, starts_at: TIER_START, ends_at: null },
            { code: 'MID3', display_name: 'Midnight Season 3', starts_at: null, ends_at: null }
          ]
        })
      })
    );
  const CLOSED = /Wishlist editing is closed/;

  it('edits the live season while no season is open', async () => {
    page(null, []);
    expect(await screen.findByRole('button', { name: /^BiS/ })).toBeInTheDocument();
    expect(screen.queryByText(CLOSED)).toBeNull();
  });

  // Season View is the officers' (#2204): it moves neither the unlock nor the
  // season the team opened.
  it('stays on the live season, editable, with Season View on another', async () => {
    page('MID3', []);
    expect(await screen.findByRole('button', { name: /^BiS/ })).toBeInTheDocument();
    expect(document.querySelector('.wishlist-season-name')).toHaveTextContent(`Wishlist for ${SEASON.name}`);
  });

  it('is on the season the team opened, with Season View on the live one', async () => {
    page(null, ['MID3']);
    await waitFor(() =>
      expect(document.querySelector('.wishlist-season-name')).toHaveTextContent('Wishlist for Midnight Season 3')
    );
    expect(screen.queryByText(CLOSED)).toBeNull();
  });

  it('cannot edit the live season while only a finished one is open', async () => {
    page(null, ['MID1']);
    expect(await screen.findByText(CLOSED)).toBeInTheDocument();
    expect(document.querySelector('.wishlist-season-name')).toHaveTextContent(`Wishlist for ${SEASON.name}`);
  });
});

describe('the sims line (#2225)', () => {
  it.each([
    [0, 0, 'none saved yet'],
    [1, 0, '1 saved, up to date'],
    [1, 1, '1 saved, out of date'],
    [2, 1, '2 saved, 1 out of date'],
    [2, 2, '2 saved, both out of date'],
    [3, 3, '3 saved, all out of date']
  ])('%i saved with %i old reads as one line', (total, old, words) => {
    const { container } = render(<>{simsLine(total, old)}</>);
    expect(container).toHaveTextContent(words);
  });
});

describe('Profile page', () => {
  // The summary stat, not the card heading of the same name.
  const attendanceStat = () => screen.getAllByText('Attendance').find((el) => el.tagName === 'DT')!.parentElement!;

  // #1269 -- the season counts from the team's own first raid night, which
  // the database answers, so a night in the gap between the tier going live
  // and this team first raiding it counts against nobody. Torbjorn joined on
  // 2026-08-10, after the tier went live and before this team's first night,
  // which is what makes the two windows differ for him.
  const LATE_NIGHTS = [
    { raid_date: '2026-08-12', status: 'No Show', report_excluded: false },
    { raid_date: '2026-08-19', status: 'Present', report_excluded: false }
  ];

  it('counts attendance from the team’s first raid night, not the tier’s start', async () => {
    const { client } = renderApp(
      '/g/wga/t/phoenix/me',
      profileHandlers(person('raider', 11), { attendance: () => ({ data: LATE_NIGHTS }) }, '2026-08-18')
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Raz' })).toBeInTheDocument();
    await waitFor(() => expect(attendanceStat()).toHaveTextContent('100.0%'));
    expect(client.rpcs).toContainEqual(['team_season_start', { p_team_id: 1 }]);
    expect(client.reads.some((r) => r.table === 'team_settings' && /seasonStart/.test(r.columns ?? ''))).toBe(false);
  });

  // A team with no raid night in the tier yet reads the tier's own start,
  // which is the fallback the database applies.
  it('falls back to the tier’s start for a team with no raid night yet', async () => {
    renderApp(
      '/g/wga/t/phoenix/me',
      profileHandlers(person('raider', 11), { attendance: () => ({ data: LATE_NIGHTS }) }, null)
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Raz' })).toBeInTheDocument();
    await waitFor(() => expect(attendanceStat()).toHaveTextContent('50.0%'));
  });

  it('shows My profile for the raider’s own character', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11)));
    expect(await screen.findByRole('heading', { level: 1, name: 'Raz' })).toBeInTheDocument();
    expect(screen.getByText('Frost Death Knight')).toBeInTheDocument();
    expect(screen.getByText('Backup Tank')).toBeInTheDocument();
    expect(screen.getByText('Joined Aug 10, 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Raider\.IO/ })).toHaveAttribute(
      'href',
      'https://raider.io/characters/us/illidan/Torbjorn'
    );
    const read = client.reads.find((r) => r.table === 'players' && r.single)!;
    expect(read.filters).toContainEqual(['eq', 'id', 11]);
    // A raider reads their own M+ requests (20260914201423), and only theirs.
    const mplus = await waitFor(() => client.reads.find((r) => r.table === 'mplus_exclusion_requests')!);
    expect(mplus.filters).toContainEqual(['eq', 'player_id', 11]);
  });

  // What gets counted as loot received (#1561): each award by its team's list.
  const lootWith = (lootResponses: unknown) =>
    profileHandlers(person('raider', 11), {
      rclc_loot: () => ({
        data: ['Upgrade', 'OS/M+', 'Disenchant', 'Xmog', null].map((response, i) => ({
          id: i + 1,
          team_id: 1,
          response,
          track: 'Hero',
          season: 'MID2',
          awarded_at: `2026-08-${10 + i}T18:00:00Z`,
          items: { name: `Item ${response ?? 'older import'}` }
        }))
      }),
      team_settings: () => ({ data: lootResponses ? [{ team_id: 1, lootResponses }] : [] })
    });

  it('with no list saved, counts loot the way it does today', async () => {
    renderApp('/g/wga/t/phoenix/me/loot', lootWith(null));
    expect(await screen.findByRole('rowheader', { name: 'Item OS/M+' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Item Disenchant' })).not.toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Item Xmog' })).not.toBeInTheDocument();
    expect(document.querySelector('.loot-count')).toHaveTextContent('3');
    expect(screen.queryByText('Off spec')).not.toBeInTheDocument();
  });

  it('follows the saved list: Off spec listed but not counted, unlisted responses hidden', async () => {
    renderApp(
      '/g/wga/t/phoenix/me/loot',
      lootWith({
        buttons: [
          { text: 'upgrade', countsAs: 'main' },
          { text: 'OS/M+', countsAs: 'off' }
        ],
        groups: []
      })
    );
    const offSpec = await screen.findByRole('rowheader', { name: /^Item OS\/M\+/ });
    expect(offSpec).toHaveTextContent('Off spec');
    expect(screen.getByRole('rowheader', { name: 'Item Upgrade' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Item older import' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Item Xmog' })).not.toBeInTheDocument();
    expect(document.querySelector('.loot-count')).toHaveTextContent('2');
  });

  it('on a Loot council team, has no Wishlist tab or wishlist cards, and says the council decides (#1563)', async () => {
    renderApp(
      '/g/wga/t/phoenix/me',
      profileHandlers(person('raider', 11), {
        team_settings: (read) => ({ data: read.columns?.includes('lootResponses') ? [] : { lootSystem: 'council' } })
      })
    );
    expect(
      await screen.findByText('Loot on this team is decided by the loot council, from the rolls in game.')
    ).toBeInTheDocument();
    const tabs = screen.getByRole('tablist', { name: 'Profile sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent)
    ).toEqual(['Overview', 'Loot', 'Sims']);
    expect(screen.queryByRole('heading', { name: /Loot priority/ })).not.toBeInTheDocument();
  });

  it('on a Loot council team, has no Sims tab for an officer whose rank can’t see loot (#1699)', async () => {
    const base = profileHandlers(person('officer', null), {
      team_settings: (read) => ({ data: read.columns?.includes('lootResponses') ? [] : { lootSystem: 'council' } })
    });
    renderApp('/g/wga/t/phoenix/p/tb000011/sims', {
      ...base,
      rpc: (name, args) =>
        name === 'my_permissions'
          ? { data: { team: ['attendance'], guild: [] } }
          : (base.rpc?.(name, args) ?? { data: [] })
    });
    const tabs = await screen.findByRole('tablist', { name: 'Profile sections' });
    await screen.findByText('Loot on this team is decided by the loot council, from the rolls in game.');
    expect(within(tabs).queryByRole('tab', { name: 'Sims' })).not.toBeInTheDocument();
    expect(screen.queryByText('No sims yet.')).not.toBeInTheDocument();
  });

  it('shows the place the database counts, without reading the order itself (#1699)', async () => {
    const base = profileHandlers(person('raider', 11));
    const { client } = renderApp('/g/wga/t/phoenix/me', {
      ...profileHandlers(person('raider', 11), {
        team_settings: (read) => ({ data: read.columns?.includes('lootResponses') ? [] : { lootSystem: 'priority' } }),
        raid_zones: () => ({ data: [{ wcl_zone_id: 99, season: SEASON.code }] }),
        items: () => ({
          data: [
            {
              id: 10,
              name: 'Helm of the Abyss',
              slot: 'Head',
              wcl_zone_id: 99,
              is_placeholder: false,
              source: 'raid',
              item_seasons: []
            }
          ]
        }),
        item_preferences: () => ({ data: [{ item_id: 10, status: 'bis', slot: null, season: SEASON.code }] }),
        tier_token_map: () => ({ data: [] }),
        self_received_requests: () => ({ data: [] }),
        priority_order: () => ({ error: { message: 'permission denied for table priority_order' } })
      }),
      rpc: (name, args) =>
        name === 'player_priority_places'
          ? { data: [{ item_id: 10, track: 'Hero', place: 2, total: 5 }] }
          : base.rpc!(name, args)
    });
    const table = await screen.findByRole('table', { name: 'Loot priority for each BiS pick' });
    expect(within(table).getByRole('row', { name: /Head Helm of the Abyss.*#2 of 5/ })).toBeInTheDocument();
    expect(client.rpcs).toContainEqual(['player_priority_places', { p_player_id: 11, p_season: SEASON.code }]);
  });

  it('on a Wishlist team, lists BiS and Sidegrade marks without a place in line (#1564)', async () => {
    const asked: string[] = [];
    const base = profileHandlers(person('raider', 11));
    const raidItem = (id: number, name: string, slot: string) => ({
      id,
      name,
      slot,
      wcl_zone_id: 99,
      is_placeholder: false,
      source: 'raid',
      item_seasons: []
    });
    const pick = (item_id: number, status: string) => ({ item_id, status, slot: null, season: SEASON.code });
    renderApp('/g/wga/t/phoenix/me', {
      ...profileHandlers(person('raider', 11), {
        team_settings: (read) => ({ data: read.columns?.includes('lootResponses') ? [] : { lootSystem: 'wishlist' } }),
        raid_zones: () => ({ data: [{ wcl_zone_id: 99, season: SEASON.code }] }),
        items: () => ({ data: [raidItem(10, 'Helm of the Abyss', 'Head'), raidItem(12, 'Abyss Cloak', 'Back')] }),
        item_preferences: () => ({ data: [pick(12, 'ok'), pick(10, 'bis')] }),
        tier_token_map: () => ({ data: [] }),
        self_received_requests: () => ({ data: [] })
      }),
      rpc: (name, args) => {
        if (name === 'player_priority_places') asked.push(name);
        return base.rpc!(name, args);
      }
    });
    const table = await screen.findByRole('table', { name: 'BiS picks' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent)
        .slice(0, 3)
    ).toEqual(['Slot', 'Item', 'Status']);
    expect(within(table).getByRole('row', { name: /Head Helm of the Abyss Wanted/ })).toBeInTheDocument();
    expect(within(table).queryByText('Abyss Cloak')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Sidegrade (1)'));
    const side = screen.getByRole('table', { name: 'Sidegrade picks' });
    expect(within(side).getByRole('row', { name: /Back Abyss Cloak Wanted/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Loot priority/ })).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it('says so when the signed-in person has no character on the team', async () => {
    renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', null)));
    expect(await screen.findByText('You don’t have a character on Phoenix yet.')).toBeInTheDocument();
  });

  it('says an officer removed their claim, with a link to the Roster (#2346)', async () => {
    renderApp(
      '/g/wga/t/phoenix/me',
      profileHandlers(person('raider', null), {
        names: () => ({
          data: [{ id: 2, label: 'Ashblade', team_member_id: null, role: null, claim_removed_member_id: 1 }]
        })
      })
    );
    const notice = await screen.findByText(/An officer removed your claim on Ashblade/);
    expect(within(notice).getByRole('link', { name: 'Roster' })).toHaveAttribute('href', '/g/wga/t/phoenix/roster');
  });

  describe('with a membership and no roster character (#1464)', () => {
    const SAVED = {
      id: 5,
      person_id: 7,
      name: 'Grihz',
      realm: 'Illidan',
      class_name: 'Warlock',
      spec_name: 'Demonology',
      item_level: 280
    };
    const handlers = (invoke?: (name: string, args: unknown) => { data: unknown }) => {
      const base = profileHandlers(person('raider', null), {
        names: () => ({ data: [{ id: 2, label: 'Kat', team_member_id: 1, role: null }] }),
        characters: () => ({ data: [SAVED] }),
        classes_specs: () => ({
          data: [
            { id: 1, class: 'Warlock', spec: 'Affliction', role: 'Ranged' },
            { id: 2, class: 'Warlock', spec: 'Demonology', role: 'Ranged' }
          ]
        })
      });
      return {
        ...base,
        ...(invoke ? { invoke } : {}),
        rpc: (name: string, args: Record<string, unknown>) =>
          name === 'my_person_id' ? { data: 7 } : name === 'add_own_character' ? { data: 99 } : base.rpc!(name, args)
      };
    };

    it('shows their Name and each saved character with a way onto the roster', async () => {
      renderApp('/g/wga/t/phoenix/me', handlers());
      expect(await screen.findByRole('heading', { name: 'Kat' })).toBeInTheDocument();
      expect(await screen.findByText('Grihz')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Import characters' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add character to roster' })).toBeInTheDocument();
    });

    it('adds the character with the chosen spec, and the database tells the officers', async () => {
      const user = userEvent.setup();
      const invoke = vi.fn(() => ({ data: { success: true } }));
      const { client } = renderApp('/g/wga/t/phoenix/me', handlers(invoke));
      await user.click(await screen.findByRole('button', { name: 'Add character to roster' }));
      const dialog = await screen.findByRole('dialog');
      await user.selectOptions(await within(dialog).findByLabelText('Which spec will you raid?'), 'Affliction');
      await user.click(within(dialog).getByRole('button', { name: 'Add to roster' }));
      await waitFor(() =>
        expect(client.rpcs).toContainEqual([
          'add_own_character',
          { p_team_id: 1, p_character_id: 5, p_class_spec_id: 1 }
        ])
      );
      // add_own_character() queues the notice itself (#962).
      expect(invoke).not.toHaveBeenCalledWith('discord-bot-webhook', expect.anything());
    });

    it('shows the database’s refusal in the dialog and leaves the officers alone', async () => {
      const user = userEvent.setup();
      const invoke = vi.fn(() => ({ data: { success: true } }));
      const h = handlers(invoke);
      renderApp('/g/wga/t/phoenix/me', {
        ...h,
        rpc: (name: string, args: Record<string, unknown>) =>
          name === 'add_own_character' ? { error: { message: 'Ask for a main swap instead' } } : h.rpc(name, args)
      });
      await user.click(await screen.findByRole('button', { name: 'Add character to roster' }));
      await user.click(await screen.findByRole('button', { name: 'Add to roster' }));
      expect(await screen.findByText(/Ask for a main swap instead/)).toBeInTheDocument();
      expect(invoke).not.toHaveBeenCalled();
    });
  });

  it('keeps a raider out of someone else’s profile', async () => {
    renderApp('/g/wga/t/phoenix/p/someoneelse', profileHandlers(person('raider', 11)));
    expect(
      await screen.findByText('You can only open your own profile. Officers can open anyone’s.')
    ).toBeInTheDocument();
  });

  it('opens anyone’s profile for an officer, with a refused M+ request', async () => {
    renderApp('/g/wga/t/phoenix/p/tb000011', profileHandlers(person('officer', null)));
    expect(await screen.findByRole('heading', { level: 1, name: 'Raz' })).toBeInTheDocument();
    const mplus = screen.getByRole('heading', { name: 'M+ exclusion' }).closest('section')!;
    expect(await within(mplus).findByText('Rejected')).toBeInTheDocument();
    expect(within(mplus).getByText('Sockets missing')).toBeInTheDocument();
  });

  it('tells an officer which other team a raider is also on', async () => {
    const handlers = profileHandlers(person('officer', null));
    renderApp('/g/wga/t/phoenix/p/tb000011', {
      ...handlers,
      rpc: (name, args) =>
        name === 'also_on_teams'
          ? {
              data: [
                { player_id: 11, team_name: 'Hellfire Rollers' },
                { player_id: 99, team_name: 'Wrathless' }
              ]
            }
          : handlers.rpc!(name, args)
    });
    expect(await screen.findByText('Also on Hellfire Rollers')).toBeInTheDocument();
    expect(screen.queryByText('Also on Wrathless')).not.toBeInTheDocument();
  });

  it('asks for the other teams once per team, not once per raider', async () => {
    const rpc = vi.fn(profileHandlers(person('officer', null)).rpc!);
    const { router } = renderApp('/g/wga/t/phoenix/p/tb000011', { ...profileHandlers(person('officer', null)), rpc });
    await screen.findByRole('heading', { level: 1, name: 'Raz' });
    await router.navigate('/g/wga/t/phoenix/p/tb000012');
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/wga/t/phoenix/p/tb000012'));
    await screen.findByRole('heading', { level: 1, name: 'Raz' });
    expect(rpc.mock.calls.filter(([name]) => name === 'also_on_teams')).toHaveLength(1);
  });

  it('never asks for the other teams on a raider’s own profile', async () => {
    const rpc = vi.fn(profileHandlers(person('raider', 11)).rpc!);
    renderApp('/g/wga/t/phoenix/me', { ...profileHandlers(person('raider', 11)), rpc });
    await screen.findByRole('heading', { level: 1, name: 'Raz' });
    expect(rpc).not.toHaveBeenCalledWith('also_on_teams', expect.anything());
  });

  // Linked devices (#1452): only on your own profile, only once one is linked.
  it('lists your linked Sync apps and unlinks one', async () => {
    const base = profileHandlers(person('raider', 11));
    let linked = true;
    const rpc = vi.fn((name: string, args: Record<string, unknown>) => {
      if (name === 'my_sync_devices') {
        return {
          data: linked
            ? [{ id: 5, name: 'KATO', system: 'Windows', linked_at: '2026-12-01T20:00:00Z', last_used_at: null }]
            : []
        };
      }
      if (name === 'unlink_sync_device') {
        linked = false;
        return { data: null };
      }
      return base.rpc!(name, args);
    });
    renderApp('/g/wga/t/phoenix/me', { ...base, rpc });
    const card = (await screen.findByRole('heading', { name: 'Linked devices' })).closest('section')!;
    expect(within(card).getByText(/not used yet/)).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Unlink KATO' }));
    expect(rpc).toHaveBeenCalledWith('unlink_sync_device', { p_device_id: 5 });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Linked devices' })).not.toBeInTheDocument());
  });

  it('lists your linked Sync apps when you have no character on the team', async () => {
    const base = profileHandlers(person('raider', null));
    const rpc = vi.fn((name: string, args: Record<string, unknown>) =>
      name === 'my_sync_devices'
        ? { data: [{ id: 5, name: 'KATO', system: 'Windows', linked_at: '2026-12-01T20:00:00Z', last_used_at: null }] }
        : base.rpc!(name, args)
    );
    renderApp('/g/wga/t/phoenix/me', { ...base, rpc });
    expect(await screen.findByRole('heading', { name: 'Linked devices' })).toBeInTheDocument();
  });

  it('shows no Linked devices card when none is linked', async () => {
    renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11)));
    await screen.findByRole('heading', { level: 1, name: 'Raz' });
    expect(screen.queryByRole('heading', { name: 'Linked devices' })).not.toBeInTheDocument();
  });

  it('links a received item to Wowhead, which gives it its tooltip', async () => {
    const award = {
      id: 1,
      team_id: 1,
      response: 'BiS',
      track: 'Mythic',
      season: null,
      awarded_at: '2026-12-08T01:00:00Z',
      items: { name: 'Ashwarden Greatshield', wow_item_id: 250001 }
    };
    renderApp(
      '/g/wga/t/phoenix/me/loot',
      profileHandlers(person('raider', 11), { rclc_loot: () => ({ data: [award] }), seasons: () => ({ data: [] }) })
    );
    expect(await screen.findByRole('link', { name: /^Ashwarden Greatshield/ })).toHaveAttribute(
      'href',
      'https://www.wowhead.com/item=250001'
    );
  });

  it('shows a failed read in its own card with a way to retry', async () => {
    renderApp(
      '/g/wga/t/phoenix/me/loot',
      profileHandlers(person('raider', 11), { rclc_loot: () => ({ error: { message: 'loot read failed' } }) })
    );
    const loot = (await screen.findByRole('heading', { name: 'Items received' })).closest('section')!;
    const alert = await within(loot).findByRole('alert');
    expect(alert).toHaveTextContent('loot read failed');
    // Found rather than got: the button waits for the earlier characters' read
    // (#942 step 5b), which loads beside the loot.
    expect(await within(alert).findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('Profile tabs', () => {
  it('give each section its own address and keep My profile current in the menu', async () => {
    const { router } = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11)));
    const overview = await screen.findByRole('tab', { name: 'Overview' });
    expect(overview).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Overview');
    expect(screen.getByRole('heading', { name: 'Equipped gear' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Loot' }));
    expect(router.state.location.pathname).toBe('/g/wga/t/phoenix/me/loot');
    expect(await screen.findByRole('heading', { name: 'Items received' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Loot priority' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My profile' })).toHaveAttribute('aria-current', 'page');
  });

  it('move with the arrow keys', async () => {
    const { router } = renderApp('/g/wga/t/phoenix/me/loot', profileHandlers(person('raider', 11)));
    const loot = await screen.findByRole('tab', { name: 'Loot' });
    loot.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(router.state.location.pathname).toBe('/g/wga/t/phoenix/me/wishlist');
    expect(screen.getByRole('tab', { name: 'Wishlist' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(router.state.location.pathname).toBe('/g/wga/t/phoenix/me');
  });

  it('open an officer view at the tab in its address, and send an unknown tab to the Overview', async () => {
    const { router } = renderApp('/g/wga/t/phoenix/p/tb000011/wishlist', profileHandlers(person('officer', null)));
    expect(await screen.findByRole('tab', { name: 'Wishlist' })).toHaveAttribute('aria-selected', 'true');
    await router.navigate('/g/wga/t/phoenix/p/tb000011/nope');
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/wga/t/phoenix/p/tb000011'));
    expect(await screen.findByRole('tab', { name: 'Overview', selected: true })).toBeInTheDocument();
  });
});

describe('Roster names', () => {
  const rosterTables = {
    players: (read: Read) =>
      read.single
        ? { data: TORBJORN }
        : {
            data: [
              { ...TORBJORN, url_code: 'tb000011' },
              { ...TORBJORN, id: 12, name_realm: 'Dodgey-Illidan', nickname: null, url_code: 'dg000012' }
            ]
          }
  };

  it('link to a raider’s own profile only', async () => {
    renderApp('/g/wga/t/phoenix/roster', profileHandlers(person('raider', 11), rosterTables));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    expect(await within(table).findByRole('link', { name: 'Raz' })).toHaveAttribute(
      'href',
      '/g/wga/t/phoenix/p/tb000011'
    );
    expect(within(table).queryByRole('link', { name: 'Dodgey' })).not.toBeInTheDocument();
  });

  it('link to every profile for an officer', async () => {
    renderApp('/g/wga/t/phoenix/roster', profileHandlers(person('officer', null), rosterTables));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    expect(await within(table).findByRole('link', { name: 'Dodgey' })).toHaveAttribute(
      'href',
      '/g/wga/t/phoenix/p/dg000012'
    );
  });

  it('shows an officer who is on leave, beside the raider (#1860)', async () => {
    const tables = {
      players: (read: Read) =>
        read.single
          ? { data: TORBJORN }
          : {
              data: [
                { ...TORBJORN, team_member_id: 7 },
                { ...TORBJORN, id: 12, name_realm: 'Dodgey-Illidan', nickname: null, team_member_id: 8 }
              ]
            },
      team_leave: () => ({
        data: [
          { team_member_id: 7, starts_on: '2026-01-01', ends_on: '2099-12-20', reason: 'Surgery' },
          { team_member_id: 8, starts_on: '2026-01-01', ends_on: '2026-01-05', reason: 'Moving' }
        ]
      })
    };
    renderApp('/g/wga/t/phoenix/roster', profileHandlers(person('officer', null), tables));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    const raz = (await within(table).findByRole('link', { name: 'Raz' })).closest('tr')!;
    expect(await within(raz).findByText('Extended Leave until Dec 20')).toBeInTheDocument();
    // Leave that already ended shows nothing.
    const dodgey = within(table).getByRole('link', { name: 'Dodgey' }).closest('tr')!;
    expect(within(dodgey).queryByText(/Extended Leave/)).not.toBeInTheDocument();
  });
});

describe('lootPriority', () => {
  const season = SEASON;
  const catalog = [
    { id: 1, name: 'Venomforged Idol', slot: 'Hands', wcl_zone_id: 53, is_placeholder: false },
    { id: 2, name: 'Band of the Hollow Choir', slot: 'Finger', wcl_zone_id: 53, is_placeholder: false },
    { id: 3, name: 'Crafted', slot: 'Placeholder', wcl_zone_id: null, is_placeholder: true },
    { id: 4, name: 'Old Tier Cloak', slot: 'Back', wcl_zone_id: 46, is_placeholder: false },
    { id: 5, name: 'Caustic Sash', slot: 'Waist', wcl_zone_id: 53, is_placeholder: false }
  ];
  const zones = [
    { wcl_zone_id: 53, season: 'MID2' },
    { wcl_zone_id: 46, season: 'MID1' }
  ];
  const pick = (item_id: number, slot: string, status = 'bis') => ({ item_id, status, slot, season: SEASON.code });
  const base = {
    catalog,
    zones,
    season,
    places: [
      { item_id: 1, track: 'Hero', place: 2, total: 2 },
      { item_id: 1, track: 'Myth', place: 1, total: 1 }
    ],
    tierTokens: [{ token_item_id: 1, resolved: { name: 'Grave-Knight Deathgrips' } }],
    loot: [{ track: 'Hero', awarded_at: '2026-08-20T18:00:00Z', items: { name: 'Caustic Sash' } }],
    selfReceived: [
      {
        track: 'Myth',
        source: 'Great Vault',
        slot: null,
        updated_at: '2026-09-01T00:00:00Z',
        items: { name: 'Caustic Sash' }
      },
      {
        track: 'Hero',
        source: 'Crafted',
        slot: 'Wrist',
        updated_at: '2026-09-10T00:00:00Z',
        items: { name: 'Crafted' }
      }
    ]
  };

  it('links each item to Wowhead: PTR items to the PTR site, a tier token to its class piece, a stand-in nowhere', () => {
    const rows = lootPriority({
      ...base,
      catalog: [
        { ...catalog[0]!, wow_item_id: 250001, icon: 'inv_gloves' },
        { ...catalog[1]!, wow_item_id: 250002, is_ptr: true, icon: null },
        { ...catalog[2]!, wow_item_id: null },
        catalog[3]!,
        catalog[4]!
      ],
      tierTokens: [
        { token_item_id: 1, resolved: { name: 'Grave-Knight Deathgrips', wow_item_id: 260001, icon: 'inv_dk_gloves' } }
      ],
      wishlist: [pick(1, 'Hands'), pick(2, 'Finger 1'), pick(3, 'Wrist'), pick(5, 'Waist')]
    });
    // The class piece reads as tier (#2177); a raid ring does not.
    expect(rows.find((r) => r.itemId === 1)!.source).toBe('tier');
    expect(rows.find((r) => r.itemId === 2)!.source).toBe('raid');
    expect(rows.map((r) => [r.item, r.link])).toEqual([
      ['Crafted', null],
      ['Grave-Knight Deathgrips', { wowId: 260001, ptr: false, icon: 'inv_dk_gloves' }],
      ['Caustic Sash', null],
      ['Band of the Hollow Choir', { wowId: 250002, ptr: true, icon: null }]
    ]);
  });

  it('lists one slot’s picks BiS first, then by where they come from (#2222)', () => {
    const waist = (id: number, name: string, order: number) => ({
      ...catalog[4]!,
      id,
      name,
      bosses: [{ name: `Boss ${order}`, order }]
    });
    const rows = lootPriority({
      ...base,
      // Named so that neither the alphabet nor the picks' order gives the answer.
      catalog: [waist(21, 'A Last Boss', 8), waist(22, 'B First Boss', 1), waist(23, 'C Sidegrade', 1)],
      wishlistTeam: true,
      wishlist: [pick(23, 'Waist', 'ok'), pick(21, 'Waist'), pick(22, 'Waist')]
    });
    expect(rows.map((r) => r.item)).toEqual(['B First Boss', 'A Last Boss', 'C Sidegrade']);
  });

  it('lists this season’s BiS picks in slot order, once per ring, with standings and receipts', () => {
    const rows = lootPriority({
      ...base,
      wishlist: [
        pick(2, 'Finger 1'),
        pick(2, 'Finger 2'),
        pick(1, 'Hands'),
        pick(3, 'Wrist'),
        pick(4, 'Back'),
        pick(5, 'Waist'),
        pick(5, 'Feet', 'good')
      ]
    });
    expect(rows.map((r) => [r.slot, r.item, r.ranks, r.received])).toEqual([
      ['Wrist', 'Crafted', [], { track: 'Heroic', detail: 'Crafted' }],
      [
        'Hands',
        'Grave-Knight Deathgrips',
        [
          { track: 'Heroic', rank: 2, of: 2 },
          { track: 'Mythic', rank: 1, of: 1 }
        ],
        null
      ],
      // A Mythic Great Vault copy beats the Heroic raid drop.
      ['Waist', 'Caustic Sash', [], { track: 'Mythic', detail: 'Great Vault' }],
      ['Finger', 'Band of the Hollow Choir', [], null]
    ]);
  });

  it('counts a raid item receipt saved with its catalog slot, as most live ones are', () => {
    const [row] = lootPriority({
      ...base,
      loot: [],
      wishlist: [pick(2, 'Finger 1')],
      selfReceived: [
        {
          track: 'Myth',
          source: 'Bonus Roll',
          slot: 'Finger',
          updated_at: '2026-09-15T00:00:00Z',
          items: { name: 'Band of the Hollow Choir' }
        }
      ]
    });
    expect(row!.received).toEqual({ track: 'Mythic', detail: 'Bonus Roll' });
    // A Heroic mark, then a Mythic one: the Mythic shows, not the first saved.
    const ring = {
      source: 'Bonus Roll',
      slot: 'Finger',
      updated_at: null,
      items: { name: 'Band of the Hollow Choir' }
    };
    const [both] = lootPriority({
      ...base,
      loot: [],
      wishlist: [pick(2, 'Finger 1')],
      selfReceived: [
        { ...ring, track: 'Hero' },
        { ...ring, track: 'Myth' }
      ]
    });
    expect(both!.received).toEqual({ track: 'Mythic', detail: 'Bonus Roll' });
    // The gear sync's own mark says so (#1934).
    const [synced] = lootPriority({
      ...base,
      loot: [],
      wishlist: [pick(2, 'Finger 1')],
      selfReceived: [{ ...ring, track: 'Hero', source: 'Gear sync' }]
    });
    expect(synced!.received).toEqual({ track: 'Heroic', detail: 'Equipped, marked by the gear sync' });
    // The report names the catalog item, not the class piece a token shows as.
    const [token] = lootPriority({ ...base, wishlist: [pick(1, 'Hands')] });
    expect([token!.item, token!.itemName]).toEqual(['Grave-Knight Deathgrips', 'Venomforged Idol']);
  });

  it('lists a dungeon item in its seasons with its source, never ranked', () => {
    const dungeon = (seasons: string[]) => ({
      id: 6,
      name: 'Keystone Helm',
      slot: 'Head',
      wcl_zone_id: null,
      is_placeholder: false,
      source: 'dungeon',
      seasons
    });
    const wishlist = [pick(6, 'Head')];
    const [row] = lootPriority({ ...base, catalog: [...catalog, dungeon([SEASON.code!])], wishlist });
    expect([row!.item, row!.source, row!.ranks]).toEqual(['Keystone Helm', 'dungeon', []]);
    expect(lootPriority({ ...base, catalog: [...catalog, dungeon(['OLD'])], wishlist })).toEqual([]);
  });

  // With no season known, the card does not narrow either: the same state the
  // editor goes read-only in, where hiding the picks would leave the profile
  // looking empty rather than unavailable.
  it('lists every pick when it cannot tell which season it is', () => {
    const rows = lootPriority({
      ...base,
      season: { ...season, code: null },
      loot: [],
      selfReceived: [],
      wishlist: [{ item_id: 3, status: 'bis', slot: 'Wrist', season: 'MID2' }]
    });
    expect(rows.map((r) => r.slot)).toEqual(['Wrist']);
  });

  // #936: the wishlist editor reads a pick with no season as belonging to no
  // tier, so this card reads it the same way. The alternative is one profile
  // giving two answers about one row, with the editor unable to clear what the
  // card is showing.
  it('leaves out a pick with no season, as the wishlist editor does', () => {
    const rows = lootPriority({
      ...base,
      loot: [],
      selfReceived: [],
      wishlist: [{ item_id: 3, status: 'bis', slot: 'Wrist', season: null }]
    });
    expect(rows).toEqual([]);
  });

  // #2127: next season's wishlist can pick the same raid item before its
  // catalog exists; this season's list shows it once.
  it('lists a raid item once when it was also picked BiS for another season', () => {
    const rows = lootPriority({
      ...base,
      wishlist: [pick(1, 'Hands'), { item_id: 1, status: 'bis', slot: 'Hands', season: 'MID3' }]
    });
    expect(rows.map((r) => r.itemId)).toEqual([1]);
  });

  it('counts the wishlist’s slots with a BiS pick and the ones passed', () => {
    expect(
      wishlistSummary(
        [pick(2, 'Finger 1'), pick(1, 'Hands'), pick(5, 'Waist', 'pass'), pick(4, 'Back'), pick(5, 'Hands', 'pass')],
        catalog,
        zones,
        season.code
      )
      // The ring fills Finger 1 only (#1032: two picks for paired slots).
    ).toEqual({ bis: 2, pass: 1, total: 16 });
  });

  it('counts a pick saved without a slot by its item, a ring in the first ring slot', () => {
    const legacy = (item_id: number, status = 'bis') => ({ item_id, status, slot: null, season: SEASON.code });
    expect(wishlistSummary([legacy(2), legacy(1), legacy(5, 'pass')], catalog, zones, season.code)).toEqual({
      bis: 2,
      pass: 1,
      total: 16
    });
  });

  it('does not count the current site’s copy of a ring BiS, and counts a ring Pass in both slots', () => {
    const copy = { ...pick(2, 'Finger 2'), synced_bis: true };
    expect(wishlistSummary([pick(2, 'Finger 1'), copy], catalog, zones, season.code)).toEqual({
      bis: 1,
      pass: 0,
      total: 16
    });
    expect(wishlistSummary([pick(2, 'Finger 2', 'pass')], catalog, zones, season.code)).toEqual({
      bis: 0,
      pass: 2,
      total: 16
    });
  });
});

// Characters and alts (#942 step 5b).
describe('Characters card and alts picker', () => {
  const GRIHZY = {
    id: 1,
    person_id: 70,
    name: 'Grihzy',
    realm: 'Illidan',
    class_name: 'Evoker',
    spec_name: 'Preservation',
    item_level: 701
  };
  const withPerson = (tables: Record<string, (read: Read) => unknown> = {}) => ({
    players: (read: Read) =>
      read.columns === 'team_members(person_id)' ? { data: { team_members: { person_id: 70 } } } : { data: TORBJORN },
    characters: () => ({ data: [GRIHZY] }),
    ...tables
  });

  const answer = {
    success: true,
    characters: [
      {
        blizzard_id: 101,
        name: 'Torbjorn',
        realm: 'Illidan',
        realm_slug: 'illidan',
        class_name: 'Death Knight',
        spec_name: 'Frost',
        level: 90,
        item_level: 708,
        saved: false,
        roster: { player_id: 11, team_id: 1, name_realm: 'Torbjorn-Illidan', outcome: 'already_yours' }
      },
      {
        blizzard_id: 102,
        name: 'Grihzy',
        realm: 'Illidan',
        realm_slug: 'illidan',
        class_name: 'Evoker',
        spec_name: 'Preservation',
        level: 90,
        item_level: 701,
        saved: true,
        roster: null
      },
      {
        blizzard_id: 103,
        name: 'Grihzfrost',
        realm: 'Illidan',
        realm_slug: 'illidan',
        class_name: 'Mage',
        spec_name: 'Frost',
        level: 90,
        item_level: null,
        saved: false,
        roster: null
      },
      {
        blizzard_id: 104,
        name: 'Holygrihz',
        realm: 'Illidan',
        realm_slug: 'illidan',
        class_name: 'Paladin',
        spec_name: 'Holy',
        level: 90,
        item_level: 694,
        saved: false,
        roster: { player_id: 30, team_id: 2, name_realm: 'Holygrihz-Illidan', outcome: 'claimed_by_someone_else' }
      }
    ],
    roster: [
      { player_id: 11, team_id: 1, name_realm: 'Torbjorn-Illidan', outcome: 'already_yours' },
      { player_id: 30, team_id: 2, name_realm: 'Holygrihz-Illidan', outcome: 'claimed_by_someone_else' },
      { player_id: 31, team_id: 1, name_realm: 'Lowbie-Illidan', outcome: 'linked' }
    ]
  };

  it('lists the roster character first, then the alts, on the raider’s own profile', async () => {
    renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withPerson()));
    const card = (await screen.findByRole('heading', { name: 'Characters' })).closest('section')!;
    expect(within(card).getByText('Raiding')).toBeInTheDocument();
    const alts = await within(card).findByRole('list', { name: 'Alts' });
    expect(within(alts).getByText('Grihzy')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Import characters' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Only you and your team’s officers see your alts.');
  });

  it('shows an officer the alts without the picker', async () => {
    renderApp('/g/wga/t/phoenix/p/tb000011', profileHandlers(person('officer', null), withPerson()));
    const card = (await screen.findByRole('heading', { name: 'Characters' })).closest('section')!;
    expect(await within(card).findByText('Grihzy')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Import characters' })).not.toBeInTheDocument();
  });

  it('opens on its own after the Battle.net trip, and saves the picked alts', async () => {
    const handlers = {
      ...profileHandlers(person('raider', 11), withPerson()),
      invoke: () => ({ data: answer })
    };
    const { client } = renderApp('/g/wga/t/phoenix/me', handlers, {
      authReturn: { intent: 'choose-alts', error: null },
      battlenetToken: 'bnet-token'
    });
    const dialog = await screen.findByRole('dialog', { name: 'Import your characters' });
    // Save is still disabled while the characters load, so focus has to land on
    // something else inside the dialog rather than staying on the page behind it.
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(await within(dialog).findByText('Phoenix · claimed by you')).toBeInTheDocument();
    expect(within(dialog).getByText('Hellfire Rollers · claimed by another player')).toBeInTheDocument();
    expect(within(dialog).getByText('Ask your officers to check the claim')).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Lowbie-Illidan was on Phoenix’s roster, so it’s now your roster character.');
    // Saved before, so it starts as an alt; the rest start as Skip.
    expect(within(dialog).getByRole('group', { name: 'Show Grihzy as' })).toContainElement(
      within(dialog).getAllByRole('button', { name: 'Alt', pressed: true })[0]!
    );
    expect(within(dialog).getByText(/alts? selected/)).toHaveTextContent('1 alt selected');

    const frost = within(dialog).getByRole('group', { name: 'Show Grihzfrost as' });
    await userEvent.click(within(frost).getByRole('button', { name: 'Alt' }));
    expect(within(dialog).getByText(/alts? selected/)).toHaveTextContent('2 alts selected');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save characters' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const calls = client.authCalls.filter(([kind]) => kind === 'invoke').map(([, call]) => call);
    expect(calls).toEqual([
      ['battlenet-characters', { body: { token: 'bnet-token', forever: true } }],
      // No Forever list shown, so no Forever picks: the saved ones are kept, never cleared.
      ['battlenet-characters', { body: { token: 'bnet-token', save: [102, 103] } }]
    ]);
  });

  // WoW: Forever (#2000): its own section, by name and surname, with the mark.
  const LOTHIAN = {
    game: 'forever',
    blizzard_id: 102,
    name: 'Katorri',
    surname: 'Lothian',
    ruleset: 'Normal',
    class_name: 'Warlock',
    level: 24,
    spec_name: null,
    item_level: null,
    saved: false,
    roster: null
  };

  it('lists WoW: Forever characters in their own section and saves the picked ones apart (#2000)', async () => {
    const handlers = {
      ...profileHandlers(person('raider', 11), withPerson()),
      invoke: () => ({ data: { ...answer, characters: [...answer.characters, LOTHIAN] } })
    };
    const { client } = renderApp('/g/wga/t/phoenix/me', handlers, {
      authReturn: { intent: 'choose-alts', error: null },
      battlenetToken: 'bnet-token'
    });
    const dialog = await screen.findByRole('dialog', { name: 'Import your characters' });
    const section = await within(dialog).findByRole('region', { name: 'Your WoW: Forever characters' });
    expect(within(section).getByText('Katorri Lothian')).toBeInTheDocument();
    expect(section).toHaveTextContent('WoW: Forever · Normal');
    // The retail Grihzy shares the id 102 and stays its own choice.
    expect(within(dialog).getByText(/alts? selected/)).toHaveTextContent('1 alt selected');
    const lothian = within(section).getByRole('group', { name: 'Show Katorri Lothian as' });
    await userEvent.click(within(lothian).getByRole('button', { name: 'Alt' }));
    expect(within(dialog).getByText(/alts? selected/)).toHaveTextContent('2 alts selected');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save characters' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const calls = client.authCalls.filter(([kind]) => kind === 'invoke').map(([, call]) => call);
    expect(calls.at(-1)).toEqual([
      'battlenet-characters',
      { body: { token: 'bnet-token', save: [102], forever: true, saveForever: [102] } }
    ]);
  });

  it('shows a saved WoW: Forever alt with its mark and no swap ask (#2000)', async () => {
    const saved = { id: 9, person_id: 70, ...LOTHIAN, realm: null, item_level: null };
    renderApp(
      '/g/wga/t/phoenix/me',
      profileHandlers(person('raider', 11), withPerson({ characters: () => ({ data: [GRIHZY, saved] }) }))
    );
    const alts = await screen.findByRole('list', { name: 'Alts' });
    const row = within(alts).getByText('Katorri Lothian').closest('li')!;
    expect(row).toHaveTextContent('WoW: Forever · Normal');
    // Its level where a retail alt shows item level (Kat, 2026-12-03).
    expect(row).toHaveTextContent('Level 24');
    expect(within(row).queryByRole('button', { name: 'Ask to raid on this one' })).not.toBeInTheDocument();
  });

  it('tells a raider whose membership on a team ended to ask its officers (#1401)', async () => {
    const ended = {
      ...answer,
      characters: [
        ...answer.characters,
        {
          blizzard_id: 105,
          name: 'Grihzback',
          realm: 'Illidan',
          realm_slug: 'illidan',
          class_name: 'Druid',
          spec_name: 'Balance',
          level: 90,
          item_level: 690,
          saved: false,
          roster: { player_id: 32, team_id: 2, name_realm: 'Grihzback-Illidan', outcome: 'membership_ended' }
        }
      ]
    };
    renderApp(
      '/g/wga/t/phoenix/me',
      { ...profileHandlers(person('raider', 11), withPerson()), invoke: () => ({ data: ended }) },
      { authReturn: { intent: 'choose-alts', error: null }, battlenetToken: 'bnet-token' }
    );
    const dialog = await screen.findByRole('dialog', { name: 'Import your characters' });
    expect(await within(dialog).findByText('Hellfire Rollers · membership ended')).toBeInTheDocument();
    expect(within(dialog).getByText('Ask its officers to add you back')).toBeInTheDocument();
  });

  it('sends the raider back to Battle.net when there is no token, and when it has expired', async () => {
    const expired = new Response(JSON.stringify({ success: false, error: 'Your Battle.net sign-in has expired.' }), {
      status: 401
    });
    const noToken = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withPerson()));
    await userEvent.click(await screen.findByRole('button', { name: 'Import characters' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Load your characters from Battle.net' }));
    expect(noToken.client.authCalls).toContainEqual([
      'signInWithOAuth',
      expect.objectContaining({ provider: 'custom:battlenet' })
    ]);
    noToken.view.unmount();

    renderApp(
      '/g/wga/t/phoenix/me',
      {
        ...profileHandlers(person('raider', 11), withPerson()),
        invoke: () => ({ error: { message: 'Edge Function returned a non-2xx status code', context: expired } })
      },
      { authReturn: { intent: 'choose-alts', error: null }, battlenetToken: 'old' }
    );
    const dialog = await screen.findByRole('dialog', { name: 'Import your characters' });
    expect(await within(dialog).findByText('Your Battle.net sign-in has expired.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sign in with Battle.net again' })).toBeInTheDocument();
  });

  it('marks loot received on an earlier character and counts it in the season total', async () => {
    const award = (id: number, player_id: number, name: string, day: number) => ({
      id,
      player_id,
      track: 'Hero',
      season: 'MID2',
      awarded_at: `2026-08-${String(day).padStart(2, '0')}T18:00:00Z`,
      items: { name }
    });
    const base = profileHandlers(
      person('raider', 11),
      withPerson({
        rclc_loot: (read) => ({
          data:
            filterValue(read, 'player_id') === 11
              ? [award(1, 11, 'Mine', 20)]
              : [award(2, 20, 'Old', 12), award(3, 30, 'Left', 5)]
        }),
        players: (read) =>
          read.columns === 'team_members(person_id)'
            ? { data: { team_members: { person_id: 70 } } }
            : read.single
              ? { data: TORBJORN }
              : {
                  data: [
                    { id: 20, name_realm: 'Oldmain-Illidan', team_id: 1 },
                    { id: 30, name_realm: 'Lefty-Illidan', team_id: 2 }
                  ]
                }
      })
    );
    renderApp('/g/wga/t/phoenix/me/loot', {
      ...base,
      rpc: (name, args) =>
        name === 'earlier_characters'
          ? {
              data: [
                { player_id: 11, earlier_player_id: 20 },
                { player_id: 11, earlier_player_id: 30 }
              ]
            }
          : base.rpc!(name, args)
    });
    expect(await screen.findByRole('rowheader', { name: 'Old on Oldmain' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Left on Hellfire Rollers' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Mine' })).toBeInTheDocument();
    expect(document.querySelector('.loot-count')).toHaveTextContent('3');
  });
});

// The character someone signed up with for next season, before it is on the
// roster (#1609): a new person's profile shows it, and a raider with a roster
// character switches to it.
const SIGNUP = {
  id: 7,
  signup_name_realm: 'Katlock-Stormrage',
  class: null,
  spec: null,
  off_specs: null,
  main_swap: true,
  swap_class: 'Warlock',
  swap_spec: 'Demonology',
  swap_from_name_realm: 'X-Illidan',
  player_note: null,
  status: 'pending',
  season: 'MID3',
  submitted_at: '2026-10-20T00:00:00Z',
  is_backup_tank: false,
  is_backup_healer: false
};

function withSignup(who: ReturnType<typeof person>, wishlistOpen = true) {
  const base = profileHandlers(who, {
    // Season View stays on the live season: the signup's own is what opens (#2204).
    team_settings: () => ({ data: { view: null } }),
    team_seasons: () => ({ data: [{ season_code: 'MID3', wishlist_open: wishlistOpen }] }),
    signup_item_preferences: () => ({ data: [] }),
    items: () => ({
      data: [
        {
          id: 10,
          name: 'Crown of the Next Tier',
          slot: 'Head',
          wcl_zone_id: 99,
          is_placeholder: false,
          armor_type: 'Cloth',
          main_stats: null,
          weapon_subtype: null,
          source: null,
          wow_item_id: 1010,
          is_ptr: false,
          icon: null,
          item_seasons: []
        }
      ]
    }),
    raid_zones: () => ({ data: [{ wcl_zone_id: 99, season: 'MID3' }] }),
    tier_token_map: () => ({ data: [] })
  });
  return {
    ...base,
    rpc: (name: string, args: Record<string, unknown>) =>
      name === 'get_own_signup' ? { data: [SIGNUP] } : base.rpc!(name, args)
  } as typeof base;
}

describe('Profile, the character signed up for next season', () => {
  it("shows a new person's signed-up character as its profile, without attendance or alts yet", async () => {
    renderApp('/g/wga/t/phoenix/me', withSignup(person('raider', null)));
    expect(await screen.findByRole('heading', { level: 1, name: 'Katlock' })).toBeInTheDocument();
    expect(screen.getByText(/Joins the roster when signups close/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Wishlist' })).toBeInTheDocument();
    expect(await screen.findByText('Counts from when it joins the roster.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Characters' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'M+ exclusion' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Character' })).not.toBeInTheDocument();
  });

  it("edits next season's wishlist on the signup while it is open", async () => {
    const { client } = renderApp('/g/wga/t/phoenix/me/wishlist', withSignup(person('raider', null)));
    expect(await screen.findByText(/It moves onto Katlock-Stormrage when signups close/)).toBeInTheDocument();
    const helm = await screen.findByRole('group', { name: 'Crown of the Next Tier, Head' });
    await userEvent.click(within(helm).getByRole('button', { name: 'BiS' }));
    await waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'signup_item_preferences',
        method: 'insert',
        values: { signup_id: 7, item_id: 10, slot: null, status: 'bis', note: null, synced_bis: false },
        filters: []
      })
    );
  });

  it('reads it only while the season is not open', async () => {
    renderApp('/g/wga/t/phoenix/me/wishlist', withSignup(person('raider', null), false));
    expect(await screen.findByText(/Wishlist editing is closed/)).toBeInTheDocument();
  });

  it('switches between the roster character and the signed-up one', async () => {
    renderApp('/g/wga/t/phoenix/me', withSignup(person('raider', 11)));
    const roster = await screen.findByRole('button', { name: 'X-Illidan' });
    expect(roster).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Katlock-Stormrage, next season' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Katlock' })).toBeInTheDocument();
    // Attendance is the Member's, and moves across with the swap.
    expect(await screen.findByText(/this season/, { selector: '.attendance-pct' })).toBeInTheDocument();
    expect(screen.queryByText('Counts from when it joins the roster.')).not.toBeInTheDocument();
    await userEvent.click(roster);
    expect(await screen.findByRole('heading', { level: 1, name: 'Raz' })).toBeInTheDocument();
  });
});

// #1443: the Sims tab. The report is read from the site with fetch (stubbed
// here with a real report trimmed to a few items), then saved per difficulty.
describe('Profile > Sims', () => {
  // Torbjorn is on the roster as Frost; this report is run as Unholy unless
  // told otherwise (#1916).
  const report = (name: string, server: string, profile = 'deathknight="x"\nspec=unholy') => {
    const copy = structuredClone(raidbotsReport);
    copy.simbot.meta.player = name;
    copy.simbot.meta.rawFormData.text = copy.simbot.meta.rawFormData.text
      .replace(/^server=.*$/m, `server=${server}`)
      .replace(/^warlock=.*$/m, '')
      .replace(/^spec=.*$/m, profile);
    return copy;
  };
  const SPECS = [
    { id: 2, class: 'Death Knight', spec: 'Frost' },
    { id: 3, class: 'Death Knight', spec: 'Unholy' },
    { id: 20, class: 'Warlock', spec: 'Affliction' }
  ];
  const stubFetch = (body: unknown) => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const LINK = 'https://www.raidbots.com/simbot/report/4fa37C7DkwEgoJQTLTFS9L';
  const SAVED = {
    id: 7,
    difficulty: 'mythic',
    class_spec_id: 2,
    classes_specs: { spec: 'Frost', class: 'Death Knight' },
    source: 'raidbots',
    report_id: 'abc',
    simmed_at: '2026-11-20T12:00:00Z',
    fight_style: 'Patchwerk',
    target_count: 1,
    fight_length: 300,
    character_sim_results: [
      {
        id: 1,
        wow_item_id: 268252,
        item_name: 'Band of the Abyss',
        slot: 'finger1',
        item_level: 334,
        pct_gain: 1.98,
        dps_gain: 4335,
        encounter_id: 2871,
        catalyst_from: null
      },
      {
        id: 2,
        wow_item_id: 268252,
        item_name: 'Band of the Abyss',
        slot: 'finger2',
        item_level: 334,
        pct_gain: 1.9,
        dps_gain: 4100,
        encounter_id: 2871,
        catalyst_from: null
      },
      {
        id: 3,
        wow_item_id: 268236,
        item_name: 'Old Legs',
        slot: 'legs',
        item_level: 334,
        pct_gain: -5.7,
        dps_gain: -12000,
        encounter_id: 2888,
        catalyst_from: null
      }
    ]
  };
  const withSims = (sims: unknown[], config: Record<string, unknown> = {}) =>
    profileHandlers(person('raider', 11), {
      character_sims: () => ({ data: sims }),
      classes_specs: () => ({ data: SPECS }),
      items: () => ({ data: [] }),
      team_settings: (read) => ({
        data: read.columns === 'config' ? { config } : []
      })
    });

  // Kat, 2026-11-24: a team with wishlists shows each item's gain on the
  // Wishlist tab, with the sims listed above it, and has no Sims tab.
  it('shows each difficulty’s gain beside the item on the Wishlist tab, and no Sims tab', async () => {
    // SAVED is fresh on this date; the Heroic sim is out of date on any.
    vi.useFakeTimers({ now: new Date('2026-11-24T12:00:00Z'), toFake: ['Date'] });
    const HEROIC = {
      ...SAVED,
      id: 8,
      difficulty: 'heroic',
      source: 'qe_live',
      simmed_at: '2026-01-01T00:00:00Z',
      character_sim_results: [{ ...SAVED.character_sim_results[0], id: 9, slot: null, pct_gain: 1.2 }]
    };
    // Another spec's sim (#1916): its gain follows, greyed and named.
    const UNHOLY = {
      ...SAVED,
      id: 11,
      class_spec_id: 3,
      classes_specs: { spec: 'Unholy', class: 'Death Knight' },
      character_sim_results: [{ ...SAVED.character_sim_results[0], id: 12, pct_gain: 3 }]
    };
    renderApp(
      '/g/wga/t/phoenix/me/wishlist',
      profileHandlers(person('raider', 11), {
        character_sims: () => ({ data: [UNHOLY, SAVED, HEROIC] }),
        team_settings: () => ({ data: [] }),
        team_seasons: () => ({ data: [{ season_code: 'MID2', wishlist_open: true }] }),
        item_preferences: () => ({ data: [] }),
        raid_zones: () => ({ data: [{ wcl_zone_id: 99, season: 'MID2' }] }),
        tier_token_map: () => ({ data: [] }),
        items: () => ({
          data: [
            {
              id: 10,
              name: 'Band of the Abyss',
              slot: 'Head',
              wcl_zone_id: 99,
              is_placeholder: false,
              armor_type: null,
              main_stats: null,
              weapon_subtype: null,
              source: null,
              wow_item_id: 268252,
              is_ptr: false,
              icon: null,
              item_seasons: [],
              item_bosses: [{ boss: 'Sszorak' }]
            }
          ]
        })
      })
    );
    const band = (await screen.findByRole('group', { name: 'Band of the Abyss, Head' })).closest('li')!;
    expect(band.querySelector('.wishlist-item-from')).toHaveTextContent('Sszorak');
    expect(band.querySelector('.wishlist-gains')).toHaveTextContent('M +1.98%H +1.20% (out of date)M +3.00%');
    const gains = band.querySelector('.wishlist-gains') as HTMLElement;
    expect(
      within(gains)
        .getAllByRole('img')
        .map((i) => i.getAttribute('alt'))
    ).toEqual(['Frost', 'Unholy']);
    // The list above names each sim's spec, the roster spec's first.
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Mythic Frost',
      'Heroic Frost',
      'Mythic Unholy'
    ]);
    expect(screen.getByRole('heading', { name: 'Sims' })).toBeInTheDocument();
    // #2225: one line each for where the wishlist stands and the sims, which
    // opens to the list on a smaller window.
    expect(document.querySelector('.wishlist-summary')).toHaveTextContent(/^0 of 16 slots done$/);
    expect(document.querySelector('.sims-bar-line')).toHaveTextContent('3 saved, 1 out of date');
    const toggle = screen.getByRole('button', { name: 'Manage sims' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Manage sims' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Sims' })).not.toBeInTheDocument();
    // The list above names each sim but leaves the upgrades to the slots below.
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('reads the pasted report and saves it for the raider’s own character', async () => {
    const fetch = stubFetch(report('Torbjorn', 'illidan'));
    const { client } = renderApp('/g/wga/t/phoenix/me/sims', withSims([]));
    await userEvent.type(await screen.findByLabelText(/Raidbots droptimizer or QE Live/), LINK);
    await userEvent.click(screen.getByRole('button', { name: 'Add sim' }));
    await waitFor(() => expect(client.rpcs.some(([name]) => name === 'save_character_sim')).toBe(true));
    expect(fetch).toHaveBeenCalledWith('https://www.raidbots.com/reports/4fa37C7DkwEgoJQTLTFS9L/data.json');
    const [, args] = client.rpcs.find(([name]) => name === 'save_character_sim')!;
    expect(args).toMatchObject({
      p_player_id: 11,
      p_difficulty: 'mythic',
      p_class_spec_id: 3,
      p_source: 'raidbots',
      p_report_id: '4fa37C7DkwEgoJQTLTFS9L',
      p_character_name: 'Torbjorn',
      p_character_realm: 'illidan',
      p_fight_style: 'Patchwerk',
      p_target_count: 1,
      p_fight_length: 300
    });
    expect((args as { p_results: unknown[] }).p_results).toHaveLength(6);
    expect(await screen.findByText('Added the Mythic Unholy sim from Raidbots.')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('turns away a report for another character, saving nothing', async () => {
    stubFetch(report('Katorrí', 'stormrage'));
    const { client } = renderApp('/g/wga/t/phoenix/me/sims', withSims([]));
    await userEvent.type(await screen.findByLabelText(/Raidbots droptimizer or QE Live/), LINK);
    await userEvent.click(screen.getByRole('button', { name: 'Add sim' }));
    expect(await screen.findByText('That report is for Katorrí-stormrage, not Torbjorn-Illidan.')).toBeInTheDocument();
    expect(client.rpcs.some(([name]) => name === 'save_character_sim')).toBe(false);
    vi.unstubAllGlobals();
  });

  // #1888: the team's sim settings turn away a sim that breaks them, saying why.
  it('turns away a sim that isn’t one of the team’s setups, saving nothing', async () => {
    stubFetch(report('Torbjorn', 'illidan'));
    const setups = [{ id: 'aoe', name: 'Several targets', fightStyle: 'Patchwerk', targets: 3, minutes: 5, weight: 1 }];
    const { client } = renderApp('/g/wga/t/phoenix/me/sims', withSims([], { simSetups: setups }));
    await userEvent.type(await screen.findByLabelText(/Raidbots droptimizer or QE Live/), LINK);
    await userEvent.click(screen.getByRole('button', { name: 'Add sim' }));
    expect(await screen.findByText(/^The team’s sim settings turn this one away/)).toHaveTextContent(
      'The team’s sim settings turn this one away. It was run as Patchwerk, 1 target, 5 min, which isn’t one of the team’s setups: Several targets (Patchwerk, 3 targets, 5 min).'
    );
    expect(client.rpcs.some(([name]) => name === 'save_character_sim')).toBe(false);
    vi.unstubAllGlobals();
  });

  it('turns away a report run as another class, saving nothing', async () => {
    stubFetch(report('Torbjorn', 'illidan', 'warlock="x"\nspec=affliction'));
    const { client } = renderApp('/g/wga/t/phoenix/me/sims', withSims([]));
    await userEvent.type(await screen.findByLabelText(/Raidbots droptimizer or QE Live/), LINK);
    await userEvent.click(screen.getByRole('button', { name: 'Add sim' }));
    expect(
      await screen.findByText(
        'That report was run as Affliction Warlock, and Torbjorn-Illidan’s class is Death Knight.'
      )
    ).toBeInTheDocument();
    expect(client.rpcs.some(([name]) => name === 'save_character_sim')).toBe(false);
    vi.unstubAllGlobals();
  });

  it('lists each upgrade once, in its best slot, and says when the sim is out of date', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-24T12:00:00Z'), toFake: ['Date'] });
    renderApp('/g/wga/t/phoenix/me/sims', withSims([SAVED], { simStaleDays: 3 }));
    const row = await screen.findByRole('row', { name: /Band of the Abyss/ });
    expect(within(row).getByText('Ring 1')).toBeInTheDocument();
    expect(within(row).getByText('+1.98%')).toBeInTheDocument();
    // A downgrade isn't listed.
    expect(screen.queryByText('Old Legs')).not.toBeInTheDocument();
    expect(screen.getByText('Out of date')).toBeInTheDocument();
    expect(screen.getByText('simmed 4 days ago')).toBeInTheDocument();
    vi.useRealTimers();
  });

  // The database refuses an officer on the team leader's character (CodeRabbit
  // on PR #1914), so the page doesn't offer it there.
  it('offers an officer Add sim on a raider’s profile, not on the team leader’s', async () => {
    const asOfficer = (role: string) =>
      profileHandlers(person('officer', null), {
        character_sims: () => ({ data: [SAVED] }),
        items: () => ({ data: [] }),
        team_settings: () => ({ data: [] }),
        players: (read) =>
          /team_members\(role/.test(read.columns ?? '')
            ? { data: { team_members: { role, archived_at: null } } }
            : { data: TORBJORN }
      });
    renderApp('/g/wga/t/phoenix/p/tb000011/sims', asOfficer('raider'));
    expect(await screen.findByRole('button', { name: 'Add sim' })).toBeInTheDocument();
    cleanup();
    renderApp('/g/wga/t/phoenix/p/tb000011/sims', asOfficer('team_leader'));
    await screen.findByRole('row', { name: /Band of the Abyss/ });
    expect(screen.queryByRole('button', { name: 'Add sim' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove the Mythic Frost sim' })).not.toBeInTheDocument();
  });

  it('removes a sim', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/me/sims', withSims([SAVED]));
    await screen.findByRole('row', { name: /Band of the Abyss/ });
    await userEvent.click(screen.getByRole('button', { name: 'Remove the Mythic Frost sim' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['delete_character_sim', { p_sim_id: 7 }]));
  });
});

// #1860: leave, set by the raider with no approval; officers are told by the database.
describe('Leave', () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const shift = (days: number) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const withLeave = (leave: unknown) => ({
    players: (read: Read) =>
      read.single ? { data: { ...TORBJORN, team_member_id: 1 } } : seededHandlers().from!(read),
    team_leave: () => ({ data: leave })
  });

  it('a raider sets their own; the reason is required', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withLeave(null)));
    await userEvent.click(await screen.findByRole('button', { name: 'Set leave' }));
    const dialog = screen.getByRole('dialog', { name: 'Set leave' });
    expect(within(dialog).getByText(/military deployment, surgery, a new baby, moving/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Until (optional)'), shift(10));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Set leave' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Say why you are away.');
    expect(client.rpcs.some(([name]) => name === 'set_team_leave')).toBe(false);

    await userEvent.type(within(dialog).getByLabelText('Why you are away'), '  Surgery ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Set leave' }));
    await waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'set_team_leave',
        { p_team_member_id: 1, p_starts_on: today, p_ends_on: shift(10), p_reason: 'Surgery' }
      ])
    );
  });

  it("a raider's own leave starts at most 7 days back", async () => {
    const { client } = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withLeave(null)));
    await userEvent.click(await screen.findByRole('button', { name: 'Set leave' }));
    const dialog = screen.getByRole('dialog', { name: 'Set leave' });
    const from = within(dialog).getByLabelText('From');
    expect(from).toHaveAttribute('min', shift(-7));
    await userEvent.clear(from);
    await userEvent.type(from, shift(-8));
    await userEvent.type(within(dialog).getByLabelText('Why you are away'), 'Moving');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Set leave' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/at most 7 days ago/);
    expect(client.rpcs.some(([name]) => name === 'set_team_leave')).toBe(false);
  });

  it('shows leave that is running, with the reason, and ends it', async () => {
    const leave = { team_member_id: 1, starts_on: shift(-3), ends_on: null, reason: 'Military deployment' };
    const { client } = renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withLeave(leave)));
    expect(await screen.findByText('On Extended Leave')).toBeInTheDocument();
    expect(screen.getByText(/no end date yet/)).toBeInTheDocument();
    expect(screen.getByText('“Military deployment”')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'End leave now' }));
    await waitFor(() => expect(client.rpcs).toContainEqual(['end_team_leave', { p_team_member_id: 1 }]));
  });

  it('reads leave that already ended as none', async () => {
    const leave = { team_member_id: 1, starts_on: shift(-20), ends_on: shift(-2), reason: 'Moving' };
    renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withLeave(leave)));
    expect(await screen.findByRole('button', { name: 'Set leave' })).toBeInTheDocument();
    expect(screen.queryByText('“Moving”')).not.toBeInTheDocument();
  });

  it('offers leave that has not started yet as Cancel leave, and Change dates keeps what was saved', async () => {
    const leave = { team_member_id: 1, starts_on: shift(5), ends_on: shift(9), reason: 'A new baby' };
    renderApp('/g/wga/t/phoenix/me', profileHandlers(person('raider', 11), withLeave(leave)));
    expect(await screen.findByRole('button', { name: 'Cancel leave' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Change dates' }));
    const dialog = screen.getByRole('dialog', { name: 'Set leave' });
    expect(within(dialog).getByLabelText('From')).toHaveValue(shift(5));
    expect(within(dialog).getByLabelText('Why you are away')).toHaveValue('A new baby');
  });
});
