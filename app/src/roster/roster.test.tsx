import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember, fakeSession, seededHandlers, type Read } from '../test/fakeSupabase';
import { existsSync, readdirSync } from 'node:fs';
import { SPEC_ICON_KEYS, specIcon } from './specIcons';
import {
  equippedItemLevel,
  nameOnlyRows,
  newestSignupSeasons,
  noSpecRows,
  officerStats,
  summarize,
  summaryLine,
  toIncoming,
  toRoster,
  type GearRow,
  type PlayerRow
} from './roster';

const player = (id: number, nameRealm: string, klass: string, spec: string, role: string | null, over = {}) =>
  ({
    id,
    name_realm: nameRealm,
    nickname: null,
    is_trial: false,
    is_bench: false,
    tier_pieces_equipped: null,
    classes_specs: role === null ? null : { class: klass, spec, role },
    ...over
  }) satisfies PlayerRow;

const gearAt = (playerId: number, level: number, slots: string[]): GearRow[] =>
  slots.map((equipment_slot) => ({ player_id: playerId, equipment_slot, item_level: level }));

const SIXTEEN = [
  'HEAD',
  'NECK',
  'SHOULDER',
  'BACK',
  'CHEST',
  'WRIST',
  'HANDS',
  'WAIST',
  'LEGS',
  'FEET',
  'FINGER_1',
  'FINGER_2',
  'TRINKET_1',
  'TRINKET_2',
  'MAIN_HAND',
  'OFF_HAND'
];

// The Sign up button offers the first of these.
describe('newestSignupSeasons', () => {
  it('puts an undated next season ahead of the running one (#1714)', () => {
    const rows = [
      { season_code: 'MID3', seasons: { starts_at: null, display_name: 'Midnight Season 3' } },
      { season_code: 'MID2', seasons: { starts_at: '2026-08-11', display_name: 'Midnight Season 2' } }
    ];
    expect(newestSignupSeasons(rows).map((s) => s.code)).toEqual(['MID3', 'MID2']);
    expect(newestSignupSeasons([...rows].reverse()).map((s) => s.code)).toEqual(['MID3', 'MID2']);
  });
});

describe('equippedItemLevel', () => {
  it('averages the sixteen gear slots and ignores the shirt and tabard', () => {
    const gear = [
      ...gearAt(1, 320, SIXTEEN.slice(0, 15)),
      ...gearAt(1, 336, ['OFF_HAND']),
      ...gearAt(1, 1, ['SHIRT', 'TABARD'])
    ];
    expect(equippedItemLevel(gear)).toBe(321);
  });

  it('counts a two-handed weapon in both hands when the off hand is empty', () => {
    const gear = [...gearAt(1, 320, SIXTEEN.slice(0, 14)), ...gearAt(1, 336, ['MAIN_HAND'])];
    expect(equippedItemLevel(gear)).toBe(322);
  });

  it('has no item level before any gear is synced', () => {
    expect(equippedItemLevel([])).toBeNull();
    expect(equippedItemLevel(gearAt(1, 300, ['SHIRT']))).toBeNull();
  });
});

describe('toRoster', () => {
  it('leaves out players without a role and sorts each role by the name shown', () => {
    const groups = toRoster(
      [
        player(1, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee'),
        player(2, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee', { nickname: 'Raz' }),
        player(3, 'Nospec-Illidan', '', '', null),
        player(4, 'Fluphie-Illidan', 'Warrior', 'Protection', 'Tank', { nickname: 'Fluffy' })
      ],
      []
    );
    expect(groups.map((g) => [g.label, g.raiders.map((r) => [r.name, r.character])])).toEqual([
      ['Tanks', [['Fluffy', 'Fluphie']]],
      [
        'Melee',
        [
          ['Raz', 'Torbjorn'],
          ['Zuggz', null]
        ]
      ]
    ]);
  });

  it('carries trial and bench as tags', () => {
    const [group] = toRoster(
      [player(1, 'Dodgey-Illidan', 'Monk', 'Windwalker', 'Melee', { is_trial: true, is_bench: true })],
      []
    );
    expect(group!.raiders[0]!.statuses).toEqual(['Trial', 'Bench']);
  });
});

// Kat's "No characters yet" row (#1355): a claimed Name whose membership is
// current and has no character on the roster.
describe('nameOnlyRows', () => {
  const names = [
    { id: 1, label: 'Wren', team_member_id: 21, role: null },
    { id: 2, label: 'Ashka', team_member_id: 22, role: 'Tank' },
    { id: 3, label: 'Left Us', team_member_id: 23, role: null },
    { id: 4, label: 'On The Roster', team_member_id: 24, role: null },
    { id: 5, label: 'Still Bare', team_member_id: null, role: 'Heal' }
  ];
  const rostered = [player(9, 'Brannoc-Illidan', 'Paladin', 'Holy', 'Heal', { team_member_id: 24 })];

  it('lists claimed Names whose membership is current and has no character, by label', () => {
    expect(nameOnlyRows(names, rostered, new Set([21, 22, 24])).map((n) => n.label)).toEqual(['Ashka', 'Wren']);
  });

  it('leaves out a membership that ended or one the viewer cannot see', () => {
    expect(nameOnlyRows(names, rostered, new Set([21])).map((n) => n.label)).toEqual(['Wren']);
  });

  it('lists nobody while it is unknown which memberships are current', () => {
    expect(nameOnlyRows(names, rostered, null)).toEqual([]);
  });

  it('leaves out a membership with a character on the roster, with or without a role', () => {
    const noRole = [player(8, 'Nospec-Illidan', '', '', null, { team_member_id: 21 })];
    expect(nameOnlyRows(names, [...rostered, ...noRole], new Set([21, 24])).map((n) => n.label)).toEqual([]);
  });
});

describe('noSpecRows', () => {
  it('lists a character with no spec under its claimed Member, instead of hiding both (#1724)', () => {
    const players = [
      player(8, 'Katorri-Stormrage', '', '', null, { team_member_id: 21 }),
      player(9, 'Brannoc-Illidan', 'Paladin', 'Holy', 'Heal', { team_member_id: 24 }),
      player(7, 'Aeglos-Argent Dawn', '', '', null)
    ];
    expect(noSpecRows(players, [{ id: 1, label: 'Katorri', team_member_id: 21, role: null }])).toEqual([
      { playerId: 7, name: 'Aeglos', character: 'Aeglos', teamMemberId: null, nameId: null },
      { playerId: 8, name: 'Katorri', character: 'Katorri', teamMemberId: 21, nameId: 1 }
    ]);
  });
});

describe('summarize', () => {
  it('counts statuses, roles and armor types, and finds the lowest item level', () => {
    const groups = toRoster(
      [
        player(1, 'Angryamazon-Illidan', 'Evoker', 'Preservation', 'Heal', { is_trial: true }),
        player(2, 'Grihzy-Illidan', 'Evoker', 'Preservation', 'Heal', { is_bench: true }),
        player(3, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee'),
        player(4, 'Fluphie-Illidan', 'Warrior', 'Protection', 'Tank')
      ],
      [...gearAt(1, 321, SIXTEEN), ...gearAt(2, 314, SIXTEEN), ...gearAt(3, 322, SIXTEEN)]
    );
    const summary = summarize(groups);
    expect(summaryLine(summary)).toBe('4 raiders, 1 on trial, 1 on the bench');
    expect(summary.roles.map((r) => r.count)).toEqual([1, 2, 1, 0]);
    expect(summary.armor).toEqual([
      { type: 'Cloth', count: 0 },
      { type: 'Leather', count: 0 },
      { type: 'Mail', count: 2 },
      { type: 'Plate', count: 2 }
    ]);
    expect(summary.averageItemLevel).toBe(319);
    expect(summary.lowest).toEqual({ name: 'Grihzy', itemLevel: 314 });
    expect(summary.withoutGear).toBe(1);
  });
});

describe('toIncoming', () => {
  it('groups approved signups by role under their character name', () => {
    const groups = toIncoming([
      { signup_id: 1, signup_name_realm: 'Gloamwing-Illidan', class: 'Shaman', spec: 'Elemental', role: 'Ranged' },
      { signup_id: 2, signup_name_realm: null, class: 'Mage', spec: 'Fire', role: 'Ranged' }
    ]);
    expect(groups.map((g) => [g.label, g.raiders.map((r) => r.name)])).toEqual([['Ranged', ['Gloamwing']]]);
  });
});

// The page against a fake database.
// The season window the officer columns count over (#1269): the tier from
// the seasons table, starting on this team's own first raid night.
const SEASON_START = '2026-08-01';
const SEASON_ROWS = [
  { code: 'MID2', display_name: 'Midnight Season 2', starts_at: '2026-07-18', ends_at: '2026-12-31' }
];

function rosterHandlers(tables: Record<string, unknown>) {
  return asMember(
    seededHandlers({
      from(read: Read) {
        const seeded = seededHandlers();
        if (read.table in tables) {
          const value = tables[read.table];
          return typeof value === 'function' ? (value as (r: Read) => unknown)(read) : { data: value };
        }
        return seeded.from!(read);
      }
    } as never)
  );
}

describe('Roster page', () => {
  it('shows the roster by role with item level, tier pieces and tags', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({
        players: [
          player(1, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee', { nickname: 'Raz', tier_pieces_equipped: 4 }),
          player(2, 'Dodgey-Illidan', 'Monk', 'Windwalker', 'Melee', { is_trial: true })
        ],
        player_equipped_gear: gearAt(1, 321, SIXTEEN),
        incoming_roster: []
      })
    );
    const table = await screen.findByRole('table', { name: 'Current roster' });
    const raz = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
    expect(raz).toHaveTextContent('Raz');
    expect(raz).toHaveTextContent('Torbjorn');
    expect(raz).toHaveTextContent('Frost Death Knight');
    expect(raz).toHaveTextContent('321.0');
    expect(raz).toHaveTextContent('4/5');
    const dodgey = within(table)
      .getByRole('rowheader', { name: /Dodgey/ })
      .closest('tr')!;
    expect(dodgey).toHaveTextContent('Trial');
    expect(dodgey).toHaveTextContent('Not synced');
    expect(screen.getByText('2 raiders, 1 on trial')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('shows a character with no spec as "No spec yet", and lets its raider pick the spec once (#1724)', async () => {
    const calls: [string, Record<string, unknown>][] = [];
    const handlers = rosterHandlers({
      players: [
        player(900, 'Member-Illidan', '', '', null, { team_member_id: 900 }),
        player(2, 'Dodgey-Illidan', 'Monk', 'Windwalker', 'Melee')
      ],
      player_equipped_gear: [],
      incoming_roster: [],
      classes_specs: [
        { id: 11, class: 'Death Knight', spec: 'Blood', role: 'Tank' },
        { id: 12, class: 'Death Knight', spec: 'Frost', role: 'Melee' }
      ]
    });
    const rpc = handlers.rpc!;
    handlers.rpc = (name, args) => {
      calls.push([name, args]);
      return name === 'set_own_missing_spec' ? { data: null } : rpc(name, args);
    };
    renderApp('/g/wga/t/phoenix/roster', handlers);
    const table = await screen.findByRole('table', { name: 'Current roster' });
    const row = within(table).getByRole('rowheader', { name: 'Member' }).closest('tr')!;
    expect(row).toHaveTextContent('No spec yet');
    const picker = await within(row).findByRole('combobox', { name: 'Pick Member’s spec' });
    await within(picker).findByRole('option', { name: 'Blood Death Knight' });
    await userEvent.selectOptions(picker, '11');
    expect(calls.find(([name]) => name === 'set_own_missing_spec')?.[1]).toEqual({
      p_player_id: 900,
      p_class_spec_id: 11
    });
  });

  it('filters to one role', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({
        players: [
          player(1, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee'),
          player(2, 'Fluphie-Illidan', 'Warrior', 'Protection', 'Tank')
        ]
      })
    );
    const table = await screen.findByRole('table', { name: 'Current roster' });
    await userEvent.click(screen.getByRole('button', { name: 'Tanks' }));
    expect(screen.getByRole('button', { name: 'Tanks' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).queryByText('Zuggz')).not.toBeInTheDocument();
    expect(within(table).getByText('Fluphie')).toBeInTheDocument();
  });

  it('offers next season’s roster as a tab, reachable with the arrow keys', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({
        players: [player(1, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee')],
        incoming_roster: [
          { signup_id: 1, signup_name_realm: 'Gloamwing-Illidan', class: 'Shaman', spec: 'Elemental', role: 'Ranged' }
        ],
        // One season open names the tab (#934).
        team_seasons: [
          {
            season_code: 'MID3',
            signups_open: true,
            seasons: { starts_at: '2099-01-01', display_name: 'Midnight Season 3' }
          }
        ]
      })
    );
    const current = await screen.findByRole('tab', { name: 'Current Roster' });
    expect(current).toHaveAttribute('aria-selected', 'true');
    current.focus();
    await userEvent.keyboard('{ArrowRight}');
    const next = screen.getByRole('tab', { name: 'Midnight Season 3 Projected Roster' });
    expect(next).toHaveAttribute('aria-selected', 'true');
    expect(next).toHaveFocus();
    expect(screen.getByRole('heading', { name: '1 signed up' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Projected roster' })).toHaveTextContent('Gloamwing');
  });

  it('names the projected tab by the season name on file, whatever its code (#1388)', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({
        players: [player(1, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee')],
        incoming_roster: [
          { signup_id: 1, signup_name_realm: 'Gloamwing-Illidan', class: 'Shaman', spec: 'Elemental', role: 'Ranged' }
        ],
        team_seasons: [
          {
            season_code: 'TLT1',
            signups_open: true,
            seasons: { starts_at: '2099-06-01', display_name: 'The Last Titan Season 1' }
          }
        ]
      })
    );
    expect(await screen.findByRole('tab', { name: 'The Last Titan Season 1 Projected Roster' })).toBeInTheDocument();
  });

  it('reads the team’s gear on its own team column, a page at a time', async () => {
    // Sixteen slots each, so 63 raiders overflow the 1000-row page and the
    // 64th raider's gear sits entirely on the second. A read that stopped at
    // the first page would show that raider as not synced.
    const others = Array.from({ length: 63 }, (_, i) =>
      player(i + 10, `Raider${i}-Illidan`, 'Warrior', 'Arms', 'Melee')
    );
    const gear = [...others.flatMap((p) => gearAt(p.id, 300, SIXTEEN)), ...gearAt(1, 321, SIXTEEN)];
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({
        players: [player(1, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee'), ...others],
        player_equipped_gear: (read: Read) => {
          const from = Number(read.filters.find(([op]) => op === 'range')?.[1] ?? 0);
          return { data: gear.slice(from, from + 1000) };
        }
      })
    );
    const table = await screen.findByRole('table', { name: 'Current roster' });
    const torbjorn = within(table)
      .getByRole('rowheader', { name: /Torbjorn/ })
      .closest('tr')!;
    expect(torbjorn).toHaveTextContent('321.0');
    const reads = client.reads.filter((r) => r.table === 'player_equipped_gear');
    expect(reads.map((r) => r.filters)).toEqual([
      [
        ['eq', 'team_id', 1],
        ['range', '0', 999]
      ],
      [
        ['eq', 'team_id', 1],
        ['range', '1000', 1999]
      ]
    ]);
    expect(reads.every((r) => r.order === 'id')).toBe(true);
  });

  it('shows a failed read with a way to retry', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      rosterHandlers({ player_equipped_gear: () => ({ error: { message: 'gear read failed' } }) })
    );
    const alert = await within(screen.getByRole('main')).findByRole('alert');
    expect(alert).toHaveTextContent('Couldn’t load the roster.');
    expect(alert).toHaveTextContent('gear read failed');
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('specIcon', () => {
  // Every spec in classes_specs on 2026-09-14.
  const SPECS: [string, string[]][] = [
    ['Death Knight', ['Blood', 'Frost', 'Unholy']],
    ['Demon Hunter', ['Devourer', 'Havoc', 'Vengeance']],
    ['Druid', ['Balance', 'Feral', 'Guardian', 'Restoration']],
    ['Evoker', ['Augmentation', 'Devastation', 'Preservation']],
    ['Hunter', ['Beast Mastery', 'Marksmanship', 'Survival']],
    ['Mage', ['Arcane', 'Fire', 'Frost']],
    ['Monk', ['Brewmaster', 'Mistweaver', 'Windwalker']],
    ['Paladin', ['Holy', 'Protection', 'Retribution']],
    ['Priest', ['Discipline', 'Holy', 'Shadow']],
    ['Rogue', ['Assassination', 'Outlaw', 'Subtlety']],
    ['Shaman', ['Elemental', 'Enhancement', 'Restoration']],
    ['Warlock', ['Affliction', 'Demonology', 'Destruction']],
    ['Warrior', ['Arms', 'Fury', 'Protection']]
  ];

  it('has an icon for every spec, with Frost told apart by class', () => {
    const missing = SPECS.flatMap(([klass, specs]) =>
      specs.filter((s) => !specIcon(klass, s)).map((s) => `${s} ${klass}`)
    );
    expect(missing).toEqual([]);
    expect(specIcon('Mage', 'Frost')).not.toBe(specIcon('Death Knight', 'Frost'));
  });

  it('has a file for every icon it names, and no file it does not name', () => {
    const files = readdirSync('public/spec-icons').map((f) => f.replace(/.jpg$/, ''));
    expect(files.sort()).toEqual([...SPEC_ICON_KEYS].sort());
    expect(existsSync(`public${specIcon('Demon Hunter', 'Devourer')}`)).toBe(true);
  });

  it('has none for an unknown or missing spec', () => {
    expect(specIcon('Death Knight', 'Pyromancy')).toBeNull();
    expect(specIcon(null, 'Frost')).toBeNull();
  });
});

describe('officerStats', () => {
  const season = { name: 'Midnight Season 2', code: 'MID2', start: '2026-08-01', end: '2026-12-31' };
  const night = (player_id: number, raid_date: string, status: string) => ({
    player_id,
    raid_date,
    status,
    report_excluded: false
  });
  const award = (id: number, player_id: number, seasonCode: string) => ({
    id,
    player_id,
    track: 'Hero',
    season: seasonCode,
    awarded_at: '2026-08-20T18:00:00Z',
    items: { name: 'Item' }
  });

  it('works out attendance from the join date and counts this season’s awards, as the profile does', () => {
    const stats = officerStats(
      [
        { id: 1, join_date: '2026-08-10' },
        { id: 2, join_date: null }
      ],
      [
        night(1, '2026-08-05', 'No Show'),
        night(1, '2026-08-12', 'Present'),
        night(1, '2026-08-14', 'Late (no notice)')
      ],
      [award(1, 1, 'MID2'), award(2, 1, 'MID1'), award(3, 1, 'MID2')],
      season
    );
    // The No Show before the join date does not count: (1 + 0.5) / 2.
    expect(stats.get(1)).toEqual({ attendancePct: 75, items: 2 });
    expect(stats.get(2)).toEqual({ attendancePct: 100, items: 0 });
  });
});

describe('Roster page, officer columns', () => {
  const person = (role: string) => ({
    site_admin: false,
    guild_officer: false,
    boe_manager: false,
    teams: [{ team_id: 1, team_member_id: 1, role, characters: [] }]
  });
  const handlers = (role: string) => {
    const base = rosterHandlers({
      players: [player(1, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee', { join_date: '2026-08-10' })],
      seasons: SEASON_ROWS,
      attendance: [
        { player_id: 1, raid_date: '2026-08-12', status: 'Present', report_excluded: false },
        { player_id: 1, raid_date: '2026-08-14', status: 'Late (no notice)', report_excluded: false }
      ],
      rclc_loot: [
        { id: 1, player_id: 1, track: 'Hero', season: 'MID2', awarded_at: '2026-08-20T18:00:00Z', items: { name: 'X' } }
      ]
    });
    return {
      ...base,
      session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
      rpc(name: string, args: Record<string, unknown>) {
        if (name === 'current_discord_id') return { data: 'discord-x' };
        if (name === 'resolve_person') return { data: person(role) };
        if (name === 'team_season_start') return { data: SEASON_START };
        return base.rpc!(name, args);
      }
    };
  };

  it('shows attendance and items awarded to an officer', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers('officer'));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    expect(await within(table).findByRole('columnheader', { name: 'Attendance' })).toBeInTheDocument();
    const row = within(table)
      .getByRole('rowheader', { name: /Torbjorn/ })
      .closest('tr')!;
    expect(row.querySelector('.roster-attendance')).toHaveTextContent('75.0%');
    expect(row.querySelector('.roster-items')).toHaveTextContent('1');
  });

  it('shows neither to a raider, and does not read them', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('raider'));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    await within(table).findByRole('rowheader', { name: /Torbjorn/ });
    expect(within(table).queryByRole('columnheader', { name: 'Attendance' })).not.toBeInTheDocument();
    expect(client.reads.some((r) => r.table === 'attendance' || r.table === 'rclc_loot')).toBe(false);
  });
});

// One box for everything waiting on an officer (#1360 part 2).
describe('Roster page, Needs a look', () => {
  const handlers = (role: string, trial: boolean, swaps: unknown[] = []) => {
    const base = rosterHandlers({
      players: [
        player(1, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee', { join_date: '2026-08-10', is_trial: trial })
      ],
      seasons: SEASON_ROWS,
      team_settings: { trialWeeks: 4, trialAttend: 75 },
      main_swap_requests: swaps,
      attendance: [{ player_id: 1, raid_date: '2026-08-12', status: 'Present', report_excluded: false }],
      rclc_loot: []
    });
    return {
      ...base,
      session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
      rpc(name: string, args: Record<string, unknown>) {
        if (name === 'current_discord_id') return { data: 'discord-x' };
        if (name === 'resolve_person')
          return {
            data: {
              site_admin: false,
              guild_officer: false,
              boe_manager: false,
              teams: [{ team_id: 1, team_member_id: 1, role, characters: [] }]
            }
          };
        if (name === 'team_season_start') return { data: SEASON_START };
        return base.rpc!(name, args);
      }
    };
  };

  it('offers an officer to promote a trial past the thresholds', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('officer', true));
    const box = await screen.findByRole('region', { name: /Needs a look/ });
    expect(box).toHaveTextContent(/Torbjorn.*Trial for \d+ weeks at 100% attendance: ready to promote\./);
    await userEvent.click(within(box).getByRole('button', { name: 'Promote to raider' }));
    expect(client.writes).toContainEqual(
      expect.objectContaining({ table: 'players', method: 'update', values: { is_trial: false } })
    );
  });

  it('shows no box when nothing is waiting', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', false));
    await screen.findByRole('columnheader', { name: 'Attendance' });
    expect(screen.queryByRole('region', { name: /Needs a look/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Roster' })).toBeInTheDocument();
  });

  // #1908: a raider asking to raid on another character puts a count on Roster.
  const SWAP = {
    id: 1,
    team_id: 1,
    person_id: 7,
    from_player_id: 1,
    character_id: 9,
    name_realm: 'Grihzy-Illidan',
    class_spec_id: 1,
    note: null,
    status: 'pending',
    requested_at: '2026-09-14T18:00:00Z',
    officer_note: null,
    from_player: { name_realm: 'Torbjorn-Illidan' },
    classes_specs: { class: 'Evoker', spec: 'Preservation', role: 'Heal' }
  };

  it('counts main swap requests waiting on the Roster menu item for an officer', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', false, [SWAP]));
    expect(await screen.findByRole('link', { name: 'Roster, 1 waiting' })).toBeInTheDocument();
  });

  it('shows a raider no count, and does not read the requests', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('raider', false, [SWAP]));
    await screen.findByRole('columnheader', { name: 'Item level' });
    expect(screen.getByRole('link', { name: 'Roster' })).toBeInTheDocument();
    expect(client.reads.filter((r) => r.table === 'main_swap_requests')).toEqual([]);
  });
});

// Alts under their raider (#942 step 5b): officers only, hidden until shown.
describe('Roster page, alts', () => {
  const person = (role: string) => ({
    site_admin: false,
    guild_officer: false,
    boe_manager: false,
    teams: [{ team_id: 1, team_member_id: 1, role, characters: [] }]
  });
  const handlers = (role: string) => {
    const base = rosterHandlers({
      players: [
        player(1, 'Grihz-Illidan', 'Shaman', 'Restoration', 'Heal', { team_member_id: 7 }),
        player(2, 'Sakonna-Illidan', 'Priest', 'Holy', 'Heal', { team_member_id: 8 })
      ],
      seasons: SEASON_ROWS,
      team_members: [
        { id: 7, person_id: 70 },
        { id: 8, person_id: 80 }
      ],
      characters: [
        {
          id: 1,
          person_id: 70,
          name: 'Grihzy',
          realm: 'Illidan',
          class_name: 'Evoker',
          spec_name: 'Preservation',
          item_level: 701
        },
        {
          id: 2,
          person_id: 70,
          name: 'Grihzbear',
          realm: 'Area 52',
          class_name: 'Druid',
          spec_name: 'Guardian',
          item_level: 689
        }
      ]
    });
    return {
      ...base,
      session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
      rpc(name: string, args: Record<string, unknown>) {
        if (name === 'current_discord_id') return { data: 'discord-x' };
        if (name === 'resolve_person') return { data: person(role) };
        if (name === 'team_season_start') return { data: SEASON_START };
        return base.rpc!(name, args);
      }
    };
  };

  it('counts an officer’s raiders’ alts and shows their rows only when asked', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers('officer'));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    expect(await within(table).findByText('2 alts')).toBeInTheDocument();
    expect(within(table).queryByRole('rowheader', { name: /Grihzy/ })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Show alts/ })).not.toBeChecked();

    await userEvent.click(screen.getByRole('checkbox', { name: /Show alts/ }));
    const rows = within(table).getAllByRole('row');
    const names = rows.map((r) => r.querySelector('th')?.textContent ?? '');
    const grihz = names.findIndex((n) => n.startsWith('Grihz') && n.includes('2 alts'));
    expect(names[grihz + 1]).toContain('Grihzy, alt of Grihz');
    expect(names[grihz + 2]).toContain('Grihzbear, alt of Grihz');
    expect(names[grihz + 2]).toContain('Guardian · Area 52');
  });

  it('opens one raider’s alts from "2 alts", and the switch resets it (#2079)', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers('officer'));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    const count = await within(table).findByRole('button', { name: /2 alts/ });
    expect(count).toHaveTextContent('2 alts of Grihz');
    expect(count).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(count);
    expect(count).toHaveAttribute('aria-expanded', 'true');
    expect(within(table).getByRole('rowheader', { name: /Grihzy, alt of Grihz/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Show alts/ })).not.toBeChecked();

    await userEvent.click(count);
    expect(within(table).queryByRole('rowheader', { name: /Grihzy/ })).not.toBeInTheDocument();

    // Open again, then the checkbox: ticking it shows everyone, clearing it hides
    // everyone, the one opened alone included.
    await userEvent.click(count);
    await userEvent.click(screen.getByRole('checkbox', { name: /Show alts/ }));
    expect(within(table).getByRole('rowheader', { name: /Grihzy/ })).toBeInTheDocument();
    await userEvent.click(within(table).getByRole('button', { name: /2 alts/ }));
    expect(within(table).queryByRole('rowheader', { name: /Grihzy/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /Show alts/ }));
    expect(within(table).queryByRole('rowheader', { name: /Grihzy/ })).not.toBeInTheDocument();
    expect(within(table).getByRole('button', { name: /2 alts/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows a raider no alts, no switch, and does not read them', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('raider'));
    const table = await screen.findByRole('table', { name: 'Current roster' });
    await within(table).findByRole('rowheader', { name: /Sakonna/ });
    expect(within(table).queryByText('2 alts')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Show alts/ })).not.toBeInTheDocument();
    expect(client.reads.some((r) => r.table === 'characters' || r.table === 'team_members')).toBe(false);
    expect(client.rpcs.some(([name]) => name === 'earlier_characters')).toBe(false);
  });
});

// Everyone archived off the team, for officers (#1360 part 3).
describe('Roster page, Archived', () => {
  const handlers = (
    role: string,
    marks: Record<string, unknown>[] = [],
    guild: Record<string, unknown>[] = [],
    guildOfficer = false
  ) => {
    const base = rosterHandlers({
      players: [
        player(1, 'Torbjorn-Illidan', 'Death Knight', 'Frost', 'Melee'),
        {
          ...player(2, 'Dodgey-Illidan', 'Monk', 'Windwalker', 'Melee', { nickname: 'Dodge', team_member_id: 7 }),
          archived_at: '2026-09-20T23:30:00Z',
          player_officer_notes: { archived_reason: 'schedule_conflict', archived_reason_detail: 'New job, nights' }
        }
      ]
    });
    return {
      ...base,
      session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
      rpc(name: string, args: Record<string, unknown>) {
        if (name === 'current_discord_id') return { data: 'discord-x' };
        if (name === 'resolve_person')
          return {
            data: {
              site_admin: false,
              guild_officer: guildOfficer,
              boe_manager: false,
              teams: [{ team_id: 1, team_member_id: 1, role, characters: [] }]
            }
          };
        if (name === 'restore_player') return { data: false };
        if (name === 'team_welcome_back') return { data: marks };
        if (name === 'set_welcome_back') return { data: null };
        if (name === 'guild_welcome_back') return { data: guild };
        if (name === 'mark_not_welcome_back') return { data: null };
        return base.rpc!(name, args);
      }
    };
  };

  it('lists who was archived, when and why, and re-adds one', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('officer'));
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    // Names only a loot import knows are left out (#2196).
    const read = client.reads.find((r) =>
      r.filters.some(([op, column]) => op === 'not.is' && column === 'archived_at')
    )!;
    expect(read.filters).toContainEqual(['eq', 'loot_only', false]);
    const table = screen.getByRole('table', { name: 'Archived' });
    const row = within(table).getByRole('rowheader', { name: /Dodge/ }).closest('tr')!;
    expect(row).toHaveTextContent('Windwalker Monk');
    expect(row).toHaveTextContent('Sep 20, 2026');
    expect(row).toHaveTextContent('Schedule conflict');
    expect(row).toHaveTextContent('New job, nights');
    expect(within(table).queryByText('Torbjorn')).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Re-add to roster: Dodge' }));
    expect(client.rpcs).toContainEqual(['restore_player', { p_player_id: 2 }]);
  });

  it('shows a member with several characters as a band and a row each, and re-adds just the character picked (#2197)', async () => {
    const base = handlers('officer');
    const both = {
      ...base,
      ...rosterHandlers({
        players: [
          {
            ...player(2, 'Dodgey-Illidan', 'Monk', 'Windwalker', 'Melee', { team_member_id: 7 }),
            archived_at: '2026-09-01T23:30:00Z',
            player_officer_notes: { archived_reason: 'switching_mains', archived_reason_detail: null }
          },
          {
            ...player(3, 'Dodgealt-Illidan', 'Mage', 'Frost', 'Ranged', { team_member_id: 7 }),
            archived_at: '2026-09-20T23:30:00Z',
            player_officer_notes: { archived_reason: 'schedule_conflict', archived_reason_detail: null }
          }
        ],
        names: [{ id: 50, label: 'Dodge the Monk', team_member_id: 7, role: null }]
      }),
      session: base.session,
      rpc: base.rpc
    };
    const { client } = renderApp('/g/wga/t/phoenix/roster', both);
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    const table = screen.getByRole('table', { name: 'Archived' });
    // A band for the member, named as the roster names them, then a row for each
    // character with its own date and reason.
    const band = within(table)
      .getByRole('rowheader', { name: /2 characters/ })
      .closest('tr')!;
    expect(band).toHaveTextContent('Dodge the Monk');
    const alt = within(table)
      .getByRole('rowheader', { name: /Dodgealt/ })
      .closest('tr')!;
    expect(alt).toHaveTextContent('Sep 20, 2026');
    expect(alt).toHaveTextContent('Schedule conflict');
    const dodgey = within(table)
      .getByRole('rowheader', { name: /Dodgey/ })
      .closest('tr')!;
    expect(dodgey).toHaveTextContent('Sep 1, 2026');
    expect(dodgey).toHaveTextContent('Switching mains');
    await userEvent.click(within(dodgey).getByRole('button', { name: 'Re-add Dodgey' }));
    expect(client.rpcs).toContainEqual(['restore_player', { p_player_id: 2 }]);
    expect(client.rpcs).not.toContainEqual(['restore_player', { p_player_id: 3 }]);
  });

  it('tags someone not welcome back, turns Re-add off, and lets an officer welcome them back (#1500)', async () => {
    const mark = {
      team_member_id: 7,
      welcome_back: false,
      why_not: 'Left mid-progression',
      marked_by: 'Katorri',
      marked_at: '2026-09-20T23:30:00Z',
      watch_note: null,
      officer_record: false
    };
    const guildRow = {
      name: 'Grumpus',
      teams: 'Hellfire Rollers',
      welcome_back: false,
      why_not: 'Ninja-looted a BoE',
      marked_by: 'Katorri',
      marked_at: '2026-10-01T23:30:00Z',
      watch_note: null,
      officer_record: true
    };
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', [mark], [guildRow]));
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    const table = screen.getByRole('table', { name: 'Archived' });
    const row = within(table).getByRole('rowheader', { name: /Dodge/ }).closest('tr')!;
    expect(await within(row).findByText('Not welcome back')).toBeInTheDocument();
    expect(row).toHaveTextContent('Left mid-progression');
    expect(row).toHaveTextContent('marked by Katorri');
    expect(within(row).queryByRole('button', { name: /Re-add to roster/ })).not.toBeInTheDocument();
    // A team officer can't lift it; only a guild Owner or Admin can.
    expect(within(row).queryByRole('button', { name: /Welcome back/ })).not.toBeInTheDocument();
    expect(row).toHaveTextContent('A guild Owner or Admin can welcome them back.');
    // The guild-wide list: someone from another team, never on this one.
    const across = await screen.findByRole('table', { name: 'Not welcome back across the guild' });
    const grumpus = within(across)
      .getByRole('rowheader', { name: /Grumpus/ })
      .closest('tr')!;
    expect(grumpus).toHaveTextContent('Hellfire Rollers');
    expect(grumpus).toHaveTextContent('Ninja-looted a BoE');
    expect(grumpus).toHaveTextContent('Was an officer when marked');
  });

  it('lets a guild officer welcome them back, with a watch-closely note (#1500)', async () => {
    const mark = {
      team_member_id: 7,
      welcome_back: false,
      why_not: 'Left mid-progression',
      marked_by: 'Katorri',
      marked_at: '2026-09-20T23:30:00Z',
      watch_note: null,
      officer_record: false
    };
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('officer', [mark], [], true));
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    const table = screen.getByRole('table', { name: 'Archived' });
    const row = within(table).getByRole('rowheader', { name: /Dodge/ }).closest('tr')!;
    await within(row).findByText('Not welcome back');
    await userEvent.click(within(row).getByRole('button', { name: 'Welcome back: Dodge' }));
    const dialog = await screen.findByRole('dialog', { name: 'Welcome Dodge back?' });
    await userEvent.type(within(dialog).getByLabelText('Watch closely (optional)'), 'Watch attendance');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Welcome back' }));
    expect(client.rpcs).toContainEqual([
      'set_welcome_back',
      { p_team_id: 1, p_team_member_id: 7, p_watch_note: 'Watch attendance' }
    ]);
  });

  it('marks someone removed earlier not welcome back (#1500)', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('officer'));
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    const table = screen.getByRole('table', { name: 'Archived' });
    const row = within(table).getByRole('rowheader', { name: /Dodge/ }).closest('tr')!;
    await userEvent.click(await within(row).findByRole('button', { name: 'Mark not welcome back: Dodge' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mark Dodge not welcome back?' });
    const submit = within(dialog).getByRole('button', { name: 'Mark not welcome back' });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Why not?'), 'Found out they ninja-looted');
    await userEvent.click(submit);
    expect(client.rpcs).toContainEqual([
      'mark_not_welcome_back',
      { p_team_id: 1, p_team_member_id: 7, p_why_not: 'Found out they ninja-looted' }
    ]);
  });

  it('shows a raider no Archived tab, and does not read it', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', handlers('raider'));
    await screen.findByRole('table', { name: 'Current roster' });
    expect(screen.queryByRole('tab', { name: /Archived/ })).not.toBeInTheDocument();
    expect(client.reads.some((r) => r.filters.some(([op]) => op === 'not.is'))).toBe(false);
    expect(client.rpcs.some(([name]) => name === 'team_welcome_back' || name === 'guild_welcome_back')).toBe(false);
  });
});

// Next season's Projected Roster (#1342): every signup, how it reads against
// the current roster, and the officer's Trial, backup and Remove.
describe('Projected Roster', () => {
  const SIGNUPS = [
    { signup_id: 1, signup_name_realm: 'Zuggz-Illidan', class: 'Warrior', spec: 'Arms', role: 'Melee' },
    { signup_id: 2, signup_name_realm: 'Gloamwing-Illidan', class: 'Shaman', spec: 'Elemental', role: 'Ranged' },
    {
      signup_id: 3,
      signup_name_realm: 'Sorrelwind-Illidan',
      class: 'Druid',
      spec: 'Restoration',
      role: 'Heal',
      swap_from_name_realm: 'Sorrelmoon-Illidan'
    }
  ];
  const OPEN = [
    { season_code: 'MID3', signups_open: true, seasons: { starts_at: '2099-01-01', display_name: 'Midnight Season 3' } }
  ];
  const handlers = (
    role: string | null,
    writes: unknown[] = [],
    extraSignups: object[] = [],
    extraFlags: object[] = []
  ) => {
    const base = rosterHandlers({
      players: [
        player(1, 'Zuggz-Illidan', 'Warrior', 'Arms', 'Melee'),
        player(2, 'Sorrelmoon-Illidan', 'Druid', 'Restoration', 'Heal'),
        player(4, 'Brambleoak-Illidan', 'Druid', 'Balance', 'Ranged', { is_trial: true })
      ],
      incoming_roster: [...SIGNUPS, ...extraSignups],
      team_seasons: OPEN,
      season_signups: [
        { id: 2, is_trial: null, is_backup_tank: false, is_backup_healer: false },
        { id: 3, is_trial: false, is_backup_tank: false, is_backup_healer: true },
        ...extraFlags
      ]
    });
    if (role === null) return base;
    return {
      ...base,
      session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
      rpc(name: string, args: Record<string, unknown>) {
        if (name === 'current_discord_id') return { data: 'discord-x' };
        if (name === 'resolve_person')
          return {
            data: {
              site_admin: false,
              guild_officer: false,
              boe_manager: false,
              teams: [{ team_id: 1, team_member_id: 1, role, characters: [] }]
            }
          };
        return base.rpc!(name, args);
      },
      write(w: unknown) {
        writes.push(w);
        return { data: [{ id: 1 }] };
      }
    };
  };
  const openTab = async () =>
    userEvent.click(await screen.findByRole('tab', { name: 'Midnight Season 3 Projected Roster' }));

  it('marks who is new and who is changing character, for everyone', async () => {
    renderApp('/g/wga/t/phoenix/roster', handlers(null));
    await openTab();
    const table = screen.getByRole('table', { name: 'Projected roster' });
    const row = (name: RegExp) => within(table).getByRole('rowheader', { name }).closest('tr')!;
    expect(row(/Gloamwing/)).toHaveTextContent('New');
    expect(row(/Sorrelwind/)).toHaveTextContent('Changing from Sorrelmoon');
    expect(row(/Zuggz/)).not.toHaveTextContent(/New|Changing/);
    expect(within(table).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('lets an officer set Trial and the backup roles, an unset Trial reading as a trial', async () => {
    const writes: unknown[] = [];
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', writes));
    await openTab();
    const trial = await screen.findByRole('checkbox', { name: 'Trial: Gloamwing' });
    await expect.poll(() => (trial as HTMLInputElement).disabled).toBe(false);
    expect(trial).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Trial: Sorrelwind' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Backup healer: Sorrelwind' })).toBeChecked();
    // Staying on the same character keeps the roster row's own flags.
    expect(screen.queryByRole('checkbox', { name: 'Trial: Zuggz' })).not.toBeInTheDocument();
    await userEvent.click(trial);
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0]).toMatchObject({ table: 'season_signups', method: 'update', values: { is_trial: false } });
  });

  it("shows an unset Trial on a character change as the old character's Trial (#1871)", async () => {
    const swaps = [
      {
        signup_id: 5,
        signup_name_realm: 'Vexwing-Illidan',
        class: 'Mage',
        spec: 'Frost',
        role: 'Ranged',
        swap_from_name_realm: 'Sorrelmoon-Illidan'
      },
      {
        signup_id: 6,
        signup_name_realm: 'Thornbark-Illidan',
        class: 'Druid',
        spec: 'Feral',
        role: 'Melee',
        swap_from_name_realm: 'Brambleoak-Illidan'
      }
    ];
    const flags = [
      { id: 5, is_trial: null, is_backup_tank: false, is_backup_healer: false },
      { id: 6, is_trial: null, is_backup_tank: false, is_backup_healer: false }
    ];
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', [], swaps, flags));
    await openTab();
    const off = await screen.findByRole('checkbox', { name: 'Trial: Vexwing' });
    await expect.poll(() => (off as HTMLInputElement).disabled).toBe(false);
    // Sorrelmoon is not a Trial; Brambleoak is; Gloamwing is new.
    expect(off).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Trial: Thornbark' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Trial: Gloamwing' })).toBeChecked();
  });

  it('lets an officer remove a signup after confirming', async () => {
    const writes: unknown[] = [];
    renderApp('/g/wga/t/phoenix/roster', handlers('officer', writes));
    await openTab();
    const row = (await screen.findByRole('rowheader', { name: /Gloamwing/ })).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Gloamwing’s signup?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove signup' }));
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0]).toMatchObject({ table: 'season_signups', method: 'update', values: { status: 'rejected' } });
  });
});
