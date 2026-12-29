import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';
import { toNames, type NameRow } from './names';

describe('toNames', () => {
  it('sorts by label and derives bare/claimed from team_member_id', () => {
    const rows: NameRow[] = [
      { id: 1, label: 'Zeta', team_member_id: null, role: null },
      { id: 2, label: 'Anders', team_member_id: 5, role: null }
    ];
    expect(toNames(rows)).toEqual([
      { id: 2, label: 'Anders', team_member_id: 5, role: null, status: 'claimed' },
      { id: 1, label: 'Zeta', team_member_id: null, role: null, status: 'bare' }
    ]);
  });
});

// The Roster page's Names (#1355): a claimed Name overrides its character
// row's display name; a bare one is a plain row with no role group of its
// own, only shown under the unfiltered Everyone view. No separate Names
// section -- a roster row starts with the Name.

const TORBJORN = {
  id: 1,
  name_realm: 'Torbjorn-Illidan',
  nickname: null,
  is_trial: false,
  is_bench: false,
  tier_pieces_equipped: null,
  team_member_id: 9,
  classes_specs: { class: 'Death Knight', spec: 'Frost', role: 'Melee' }
};

const NAMES: NameRow[] = [
  { id: 1, label: 'Bare Raider', team_member_id: null, role: null },
  { id: 2, label: 'Raz', team_member_id: 9, role: null },
  { id: 3, label: 'Needs A Tank', team_member_id: null, role: 'Tank' }
];

// Every claim asks "Are you ...?" first (#2347).
const sayYes = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(within(await screen.findByRole('dialog', { name: /^Are you / })).getByRole('button', { name: /^Yes, / }));

function namesHandlers(
  overrides: {
    rpc?: FakeHandlers['rpc'];
    role?: 'officer' | 'raider' | null;
    names?: NameRow[];
    players?: (Omit<typeof TORBJORN, 'team_member_id'> & { team_member_id: number | null; name_id?: number | null })[];
    // The memberships an officer's roster reads, with whether each ended.
    members?: { id: number; person_id: number; archived_at: string | null; discord_id?: string | null }[];
    // The signed-in person's own membership on the team.
    teamMemberId?: number;
    write?: FakeHandlers['write'];
  } = {}
): FakeHandlers {
  const base = seededHandlers();
  const person = (role: string) => ({
    site_admin: false,
    guild_officer: false,
    boe_manager: false,
    teams: [{ team_id: 1, team_member_id: overrides.teamMemberId ?? 1, role, characters: [] }]
  });
  return seededHandlers({
    session: overrides.role === null ? undefined : fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: 'discord-x' };
      if (name === 'resolve_person') return { data: person(overrides.role ?? 'raider') };
      if (overrides.rpc) return overrides.rpc(name, args);
      return base.rpc!(name, args);
    },
    ...(overrides.write ? { write: overrides.write } : {}),
    from(read: Read) {
      if (read.table === 'names') {
        const member = read.filters.find(([op, column]) => op === 'eq' && column === 'team_member_id');
        const all = overrides.names ?? NAMES;
        const found = member ? all.filter((n) => n.team_member_id === member[2]) : all;
        return { data: read.single ? (found[0] ?? null) : found };
      }
      // A read filtered to current memberships gets only those, as PostgREST answers.
      if (read.table === 'team_members' && overrides.members) {
        const currentOnly = read.filters.some(
          ([op, column, value]) => op === 'is' && column === 'archived_at' && value === null
        );
        return { data: currentOnly ? overrides.members.filter((m) => !m.archived_at) : overrides.members };
      }
      if (read.table === 'players') {
        const all = overrides.players ?? [TORBJORN];
        // Player settings (#2199) reads one character and counts a Member's.
        if ((read.options as { head?: boolean } | undefined)?.head) return { count: all.length };
        if (read.single) {
          const id = read.filters.find(([op, column]) => op === 'eq' && column === 'id');
          return { data: all.find((p) => p.id === id?.[2]) ?? null };
        }
        return { data: all };
      }
      return base.from!(read);
    }
  });
}

// The roster table, once the Names read behind it has had a turn: the table
// shows as soon as the players are in, and the Names come a moment after.
async function rosterTable() {
  const table = await screen.findByRole('table', { name: 'Current roster' });
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  return table;
}

// Archive Member lives in Player settings (#2199): the row's gear, then the
// panel's button.
async function openArchive(user: ReturnType<typeof userEvent.setup>, rowName: RegExp | string = /Raz/, gear = 'Raz') {
  const table = await rosterTable();
  const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr')!;
  await user.click(within(row).getByRole('button', { name: `Player settings for ${gear}` }));
  const panel = await screen.findByRole('complementary', { name: gear });
  const button = await within(panel).findByRole('button', { name: 'Archive Member' });
  await user.click(button);
  return button;
}

describe('Names on the Roster page', () => {
  it('shows the claimed Name as the row, not the character name', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    const table = await rosterTable();
    expect(within(table).getByRole('rowheader', { name: /Raz/ })).toBeInTheDocument();
    expect(within(table).getByText('Torbjorn')).toBeInTheDocument();
  });

  it('offers Claim on a bare Name to a signed-in raider, and calls claim_name', async () => {
    const user = userEvent.setup();
    const seen: Record<string, unknown>[] = [];
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        rpc(name, args) {
          if (name === 'claim_name') {
            seen.push(args);
            return { data: null };
          }
          return seededHandlers().rpc!(name, args);
        }
      })
    );
    const table = await rosterTable();
    const bareRow = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(bareRow).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Claim' }));
    await sayYes(user);
    expect(await screen.findByText('Claimed Bare Raider.')).toBeInTheDocument();
    expect(seen[0]).toEqual({ p_team_id: 1, p_name_id: 1 });
    expect(client.rpcs.some(([n]) => n === 'claim_name')).toBe(true);
  });

  it('hides a bare Name once a specific role tab is picked, since it has none', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    const table = await rosterTable();
    expect(within(table).getByText('Bare Raider')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Melee' }));
    expect(within(table).queryByText('Bare Raider')).not.toBeInTheDocument();
    expect(within(table).getByText('Raz')).toBeInTheDocument();
  });

  it('a bare Name with a role guess sits in that role group, on that tab', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    const table = await rosterTable();
    expect(within(table).getByRole('rowheader', { name: 'Needs A Tank' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tanks' }));
    expect(within(table).getByRole('rowheader', { name: 'Needs A Tank' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Melee' }));
    expect(within(table).queryByRole('rowheader', { name: 'Needs A Tank' })).not.toBeInTheDocument();
  });

  it('shows officer-only actions on both a claimed row and a bare one, in the "..." menu', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const table = await rosterTable();
    const claimedRow = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
    await user.click(within(claimedRow).getByRole('button', { name: 'More actions for Raz' }));
    const claimedMenu = await screen.findByRole('menu', { name: 'More actions for Raz' });
    expect(within(claimedMenu).getByRole('menuitem', { name: 'Remove claim' })).toBeInTheDocument();
    // Archive Member moved to Player settings (#2199).
    expect(within(claimedMenu).queryByRole('menuitem', { name: 'Archive Member' })).not.toBeInTheDocument();

    const bareRow = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(bareRow).getByRole('button', { name: 'More actions for Bare Raider' }));
    const bareMenu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    expect(within(bareMenu).getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
    expect(within(bareMenu).getByRole('menuitem', { name: 'Delete Member' })).toBeInTheDocument();
  });

  it('archives a member after picking a reason and detail, via archive_team_member', async () => {
    const user = userEvent.setup();
    const seen: Record<string, unknown>[] = [];
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc(name, args) {
          if (name === 'archive_team_member') {
            seen.push(args);
            return { data: null };
          }
          return seededHandlers().rpc!(name, args);
        }
      })
    );
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    const submit = within(dialog).getByRole('button', { name: 'Archive Member' });
    expect(submit).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'moved_guilds');
    await user.type(within(dialog).getByLabelText('Detail'), 'Transferred realms');
    await user.click(submit);
    expect(await screen.findByText('Raz archived.')).toBeInTheDocument();
    expect(seen[0]).toEqual({
      p_team_id: 1,
      p_team_member_id: 9,
      p_reason: 'moved_guilds',
      p_detail: 'Transferred realms',
      p_welcome_back: true,
      p_why_not: ''
    });
  });

  it('No to Welcome back? needs a Why not?, and sends both (#1500)', async () => {
    const user = userEvent.setup();
    const seen: Record<string, unknown>[] = [];
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc(name, args) {
          if (name === 'archive_team_member') {
            seen.push(args);
            return { data: null };
          }
          return seededHandlers().rpc!(name, args);
        }
      })
    );
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    expect(within(dialog).getByRole('radio', { name: 'Yes' })).toBeChecked();
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'drama');
    await user.type(within(dialog).getByLabelText('Detail'), 'Walked out');
    await user.click(within(dialog).getByRole('radio', { name: 'No' }));
    const submit = within(dialog).getByRole('button', { name: 'Archive Member' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Why not?'), 'Left mid-progression');
    await user.click(submit);
    expect(await screen.findByText('Raz archived.')).toBeInTheDocument();
    expect(seen[0]).toMatchObject({ p_welcome_back: false, p_why_not: 'Left mid-progression' });
  });

  it('an officer sees the Add a Member form, with a role picker', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await rosterTable();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Role')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Member' })).toBeInTheDocument();
  });

  it('a raider does not see the Add a Member form', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider' }));
    await rosterTable();
    expect(screen.queryByRole('region', { name: 'Add a Member' })).not.toBeInTheDocument();
  });

  it('a raider sees no "..." menu on an already-claimed row, but gets Claim-only on a bare one', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider' }));
    const table = await rosterTable();
    const claimedRow = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
    expect(within(claimedRow).queryByRole('button', { name: 'More actions for Raz' })).not.toBeInTheDocument();

    const bareRow = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(bareRow).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(1);
    expect(within(menu).getByRole('menuitem', { name: 'Claim' })).toBeInTheDocument();
  });
});

// Kat's "No characters yet" row (#1355): a claimed Name whose membership is
// current and has no character on the roster.
// #1485: a character nobody claimed sits under an unclaimed Member.
describe('a character under an unclaimed Member', () => {
  const UNCLAIMED = { ...TORBJORN, team_member_id: null, name_id: 1 };

  it('shows the Member once, on the character row, with Claim', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ players: [UNCLAIMED] }));
    const table = await rosterTable();
    expect(within(table).getAllByRole('rowheader', { name: /Bare Raider/ })).toHaveLength(1);
    const row = within(table)
      .getByRole('rowheader', { name: /Bare Raider/ })
      .closest('tr')!;
    expect(within(row).getByText('Torbjorn')).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    expect(within(menu).getByRole('menuitem', { name: 'Claim' })).toBeInTheDocument();
  });

  it('gives an officer Edit and Assign but no Delete while it carries the character', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', players: [UNCLAIMED] }));
    const table = await rosterTable();
    const row = within(table)
      .getByRole('rowheader', { name: /Bare Raider/ })
      .closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    expect(within(menu).getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Assign…' })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'Delete Member' })).not.toBeInTheDocument();
  });
});

describe('a claimed Name with no character yet', () => {
  const WREN: NameRow = { id: 4, label: 'Wren', team_member_id: 21, role: null };
  const LEFT_US: NameRow = { id: 5, label: 'Left Us', team_member_id: 23, role: null };
  const MEMBERS = [
    { id: 9, person_id: 109, archived_at: null },
    { id: 21, person_id: 121, archived_at: null },
    { id: 23, person_id: 123, archived_at: '2026-10-01T12:00:00Z' }
  ];
  const rowFor = async (label: string) => {
    const table = await rosterTable();
    return (await within(table).findByRole('rowheader', { name: label })).closest('tr')!;
  };

  it('shows an officer the row, tagged, with its menu, and not one whose membership ended', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({ role: 'officer', names: [...NAMES, WREN, LEFT_US], members: MEMBERS })
    );
    const row = await rowFor('Wren');
    expect(within(row).getByText('No characters yet')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'More actions for Wren' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Left Us' })).not.toBeInTheDocument();
  });

  it('gives the claimer "+ Add" on their own row, and nobody else', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider', teamMemberId: 21, names: [...NAMES, WREN] }));
    const row = await rowFor('Wren');
    expect(within(row).getByText('No characters yet')).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'More actions for Wren' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Wren' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((i) => i.textContent)
    ).toEqual(['+ Add']);
  });

  it('gives an officer no "+ Add" on someone else’s row', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', names: [...NAMES, WREN], members: MEMBERS }));
    const row = await rowFor('Wren');
    await user.click(within(row).getByRole('button', { name: 'More actions for Wren' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Wren' });
    expect(within(menu).queryByRole('menuitem', { name: '+ Add' })).not.toBeInTheDocument();
  });

  it('shows another raider only their own such row', async () => {
    const mine: NameRow = { id: 6, label: 'Mine', team_member_id: 1, role: null };
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider', names: [...NAMES, WREN, mine] }));
    await rowFor('Mine');
    expect(screen.queryByRole('rowheader', { name: 'Wren' })).not.toBeInTheDocument();
  });
});

// Kat's "..." menu is on each roster row (#1355), so an officer can archive a
// member whether or not they hold a Name.
describe('Archive Member on a row with no Name', () => {
  const BRANNOC = {
    ...TORBJORN,
    id: 2,
    name_realm: 'Brannoc-Illidan',
    team_member_id: 12,
    classes_specs: { class: 'Paladin', spec: 'Holy', role: 'Heal' }
  };

  it('archives that member from Player settings, with no row menu', async () => {
    const user = userEvent.setup();
    const seen: Record<string, unknown>[] = [];
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        players: [TORBJORN, BRANNOC],
        rpc(name, args) {
          if (name === 'archive_team_member') {
            seen.push(args);
            return { data: null };
          }
          return seededHandlers().rpc!(name, args);
        }
      })
    );
    // Its character has Player settings, so the row's menu has nothing left.
    const table = await rosterTable();
    const row = within(table)
      .getByRole('rowheader', { name: /Brannoc/ })
      .closest('tr')!;
    expect(within(row).queryByRole('button', { name: 'More actions for Brannoc' })).not.toBeInTheDocument();
    await openArchive(user, /Brannoc/, 'Brannoc');
    const dialog = await screen.findByRole('dialog', { name: 'Archive Brannoc?' });
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'schedule_conflict');
    await user.type(within(dialog).getByLabelText('Detail'), 'New job');
    await user.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    await screen.findByText('Brannoc archived.');
    expect(seen).toEqual([
      {
        p_team_id: 1,
        p_team_member_id: 12,
        p_reason: 'schedule_conflict',
        p_detail: 'New job',
        p_welcome_back: true,
        p_why_not: ''
      }
    ]);
  });

  it('gives a raider no menu there', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider', players: [TORBJORN, BRANNOC] }));
    const table = await rosterTable();
    const row = within(table)
      .getByRole('rowheader', { name: /Brannoc/ })
      .closest('tr')!;
    expect(within(row).queryByRole('button', { name: 'More actions for Brannoc' })).not.toBeInTheDocument();
  });
});

describe('Archive Member on a name-only row', () => {
  it('takes the row away once the membership has ended', async () => {
    const user = userEvent.setup();
    const wren: NameRow = { id: 4, label: 'Wren', team_member_id: 21, role: null };
    let archived = false;
    const handlers = namesHandlers({
      role: 'officer',
      names: [...NAMES, wren],
      rpc(name, args) {
        if (name === 'archive_team_member') {
          archived = true;
          return { data: null };
        }
        return seededHandlers().rpc!(name, args);
      }
    });
    const from = handlers.from!;
    handlers.from = (read) =>
      read.table === 'team_members'
        ? { data: archived ? [] : [{ id: 21, person_id: 121, archived_at: null }] }
        : from(read);
    renderApp('/g/wga/t/phoenix/roster', handlers);

    const table = await rosterTable();
    const row = (await within(table).findByRole('rowheader', { name: 'Wren' })).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Wren' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Archive Member' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive Wren?' });
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'moved_guilds');
    await user.type(within(dialog).getByLabelText('Detail'), 'Moved to another guild');
    await user.click(within(dialog).getByRole('button', { name: 'Archive Member' }));

    await waitFor(() => expect(within(table).queryByRole('rowheader', { name: 'Wren' })).not.toBeInTheDocument());
  });
});

// Keyboard focus never lands on the page itself after a row action: it goes
// back to the row's "..." button, or to the roster table when the row the
// action came from is gone.
describe('focus after a row action', () => {
  const openMenu = async (user: ReturnType<typeof userEvent.setup>, rowName: RegExp | string, label: string) => {
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr')!;
    const trigger = within(row).getByRole('button', { name: `More actions for ${label}` });
    await user.click(trigger);
    return { trigger, menu: await screen.findByRole('menu', { name: `More actions for ${label}` }) };
  };

  it('returns to the "..." button after Edit then Cancel', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const { trigger, menu } = await openMenu(user, /Raz/, 'Raz');
    await user.click(within(menu).getByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Member' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(trigger).toHaveFocus();
  });

  it('returns to the Archive Member button in Player settings after Escape (#2199)', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const button = await openArchive(user);
    await screen.findByRole('dialog', { name: 'Archive Raz?' });
    await user.keyboard('{Escape}');
    expect(button).toHaveFocus();
  });

  it('closes the menu on Tab and returns to the "..." button', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const { trigger } = await openMenu(user, /Raz/, 'Raz');
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('keeps focus in the roster table when a Claim turns the row into your own', async () => {
    const user = userEvent.setup();
    let claimed = false;
    const handlers = namesHandlers({
      role: 'raider',
      rpc(name, args) {
        if (name === 'claim_name') {
          claimed = true;
          return { data: null };
        }
        return seededHandlers().rpc!(name, args);
      }
    });
    const from = handlers.from!;
    handlers.from = (read) =>
      read.table === 'names' && claimed
        ? { data: NAMES.map((n) => (n.id === 1 ? { ...n, team_member_id: 1 } : n)) }
        : from(read);
    renderApp('/g/wga/t/phoenix/roster', handlers);
    const { menu } = await openMenu(user, 'Bare Raider', 'Bare Raider');
    await user.click(within(menu).getByRole('menuitem', { name: 'Claim' }));
    await sayYes(user);
    const region = screen.getByRole('region', { name: 'Current roster' });
    // The claimed row is the claimer's own name-only row now, with "+ Add".
    expect(await within(region).findByText('No characters yet')).toBeInTheDocument();
    // Focus stays in the table: on the new row's own menu, not on the page.
    await waitFor(() => expect(region.contains(document.activeElement)).toBe(true));
  });
});

// A row action says it worked even when the write takes its row away, and the
// Archive dialog closes itself when the row stays.
describe('messages after a row action', () => {
  const KAEL = {
    ...TORBJORN,
    id: 3,
    name_realm: 'Kaelthas-Illidan',
    team_member_id: 1,
    classes_specs: { class: 'Mage', spec: 'Fire', role: 'Ranged' }
  };

  // Answers a table from `after` once the returned function has been called.
  function changing(handlers: FakeHandlers, table: string, after: unknown[]) {
    let changed = false;
    const from = handlers.from!;
    handlers.from = (read) => (read.table === table && changed ? { data: after } : from(read));
    return () => {
      changed = true;
    };
  }

  it('says "Claimed" when the claim moves the Name onto the claimer\'s character row', async () => {
    const user = userEvent.setup();
    let done = () => {};
    const handlers = namesHandlers({
      role: 'raider',
      players: [TORBJORN, KAEL],
      rpc(name, args) {
        if (name === 'claim_name') {
          done();
          return { data: null };
        }
        return seededHandlers().rpc!(name, args);
      }
    });
    done = changing(
      handlers,
      'names',
      NAMES.map((n) => (n.id === 1 ? { ...n, team_member_id: 1 } : n))
    );
    renderApp('/g/wga/t/phoenix/roster', handlers);
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Claim' }));
    await sayYes(user);
    expect(await screen.findByText('Claimed Bare Raider.')).toBeInTheDocument();
  });

  it('says "archived" when the archive takes the row away', async () => {
    const user = userEvent.setup();
    let done = () => {};
    const handlers = namesHandlers({
      role: 'officer',
      rpc(name, args) {
        if (name === 'archive_team_member') {
          done();
          return { data: null };
        }
        return seededHandlers().rpc!(name, args);
      }
    });
    done = changing(handlers, 'players', []);
    renderApp('/g/wga/t/phoenix/roster', handlers);
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'drama');
    await user.type(within(dialog).getByLabelText('Detail'), 'Left after a falling out');
    await user.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    expect(await screen.findByText('Raz archived.')).toBeInTheDocument();
  });

  it('says "removed" when Delete Member takes the row away', async () => {
    const user = userEvent.setup();
    let done = () => {};
    const handlers = namesHandlers({
      role: 'officer',
      write: (w) => {
        if (w.method === 'delete') done();
        return { data: null };
      }
    });
    done = changing(
      handlers,
      'names',
      NAMES.filter((n) => n.id !== 1)
    );
    renderApp('/g/wga/t/phoenix/roster', handlers);
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Delete Member' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Bare Raider?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete Member' }));
    expect(await screen.findByText('Bare Raider removed.')).toBeInTheDocument();
  });

  it('closes the Archive dialog when the row is still there afterwards', async () => {
    const user = userEvent.setup();
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc: (name, args) => (name === 'archive_team_member' ? { data: null } : seededHandlers().rpc!(name, args))
      })
    );
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'other');
    await user.type(within(dialog).getByLabelText('Detail'), 'Stepping back');
    await user.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    await screen.findByText('Raz archived.');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Archive Raz?' })).not.toBeInTheDocument());
  });
});

// A label already on the team, possibly held by someone who left, reads as a
// sentence rather than the database's own words.
describe('a duplicate label', () => {
  const DUPLICATE = {
    error: { message: 'duplicate key value violates unique constraint "names_team_id_label_key"', code: '23505' }
  };
  const SENTENCE =
    'That did not save: A Member on this team already has that name. It may belong to someone who has left.';

  it('reads as a sentence on Add a Member', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', write: () => DUPLICATE }));
    await rosterTable();
    await user.type(screen.getByLabelText('Name'), 'Raz');
    await user.click(screen.getByRole('button', { name: 'Add Member' }));
    expect(await screen.findByText(SENTENCE)).toHaveAttribute('role', 'alert');
  });

  it('reads as a sentence on Edit', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', write: () => DUPLICATE }));
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Member' });
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Raz');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(SENTENCE);
  });
});

// What each officer write sends: the table write and its audit row.
describe('the officer writes and their audit rows', () => {
  const audits = (client: ReturnType<typeof renderApp>['client']) =>
    client.rpcs.filter(([name]) => name === 'write_audit_log').map(([, args]) => args);
  const openRowMenu = async (user: ReturnType<typeof userEvent.setup>, rowName: RegExp | string, label: string) => {
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: `More actions for ${label}` }));
    return screen.findByRole('menu', { name: `More actions for ${label}` });
  };

  it('Add a Member inserts the label and role and logs Name Created', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await rosterTable();
    await user.type(screen.getByLabelText('Name'), 'Thalindra');
    await user.selectOptions(screen.getByLabelText('Role'), 'Heal');
    await user.click(screen.getByRole('button', { name: 'Add Member' }));
    await screen.findByText('Thalindra added.');
    expect(client.writes).toEqual([
      { table: 'names', method: 'insert', values: { team_id: 1, label: 'Thalindra', role: 'Heal' }, filters: [] }
    ]);
    expect(audits(client)).toEqual([{ p_team_id: 1, p_action: 'Name Created', p_detail: 'Thalindra (Heal)' }]);
  });

  it('Edit updates the label and logs Name Renamed', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Edit' })
    );
    const dialog = await screen.findByRole('dialog', { name: 'Edit Member' });
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Bryn');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Member updated.');
    expect(client.writes).toEqual([
      { table: 'names', method: 'update', values: { label: 'Bryn', role: null }, filters: [['eq', 'id', 1]] }
    ]);
    expect(audits(client)).toEqual([
      {
        p_team_id: 1,
        p_action: 'Name Renamed',
        p_target_type: 'names',
        p_target_id: 1,
        p_detail: 'Bryn, was Bare Raider'
      }
    ]);
  });

  it('Remove claim clears the claim, and leaves the audit row to the database', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await user.click(within(await openRowMenu(user, /Raz/, 'Raz')).getByRole('menuitem', { name: 'Remove claim' }));
    await screen.findByText('Raz is unclaimed again.');
    expect(client.writes).toEqual([
      {
        table: 'names',
        method: 'update',
        values: { team_member_id: null },
        filters: [
          ['eq', 'id', 2],
          ['eq', 'team_member_id', 9]
        ]
      }
    ]);
    expect(audits(client)).toEqual([]);
  });

  it('Delete Member deletes the unclaimed Member and logs Name Deleted', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Delete Member' })
    );
    const dialog = await screen.findByRole('dialog', { name: 'Delete Bare Raider?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete Member' }));
    await screen.findByText('Bare Raider removed.');
    expect(client.writes).toEqual([
      {
        table: 'names',
        method: 'delete',
        values: undefined,
        filters: [
          ['eq', 'id', 1],
          ['is', 'team_member_id', null]
        ]
      }
    ]);
    expect(audits(client)).toEqual([
      { p_team_id: 1, p_action: 'Name Deleted', p_target_type: 'names', p_target_id: 1, p_detail: 'Bare Raider' }
    ]);
  });
});

// Coming back is an officer's call (decided on #1355, 2026-10-02): any officer
// action brings an archived member back, and nothing they do themselves does.
describe('the Archive dialog', () => {
  it('says an officer can bring them back', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    expect(dialog).toHaveTextContent('re-add them later from the Archived tab');
    expect(dialog).toHaveTextContent('not a delete');
  });
});

describe('the Archive section of Player settings (#2199)', () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    const table = await rosterTable();
    const row = within(table).getAllByRole('rowheader', { name: /Raz/ })[0]!.closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Player settings for Raz' }));
    return screen.findByRole('complementary', { name: 'Raz' });
  };

  it('says what Archive does, and that it is not a delete', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const panel = await open(user);
    const archive = (await within(panel).findByRole('heading', { name: 'Archive' })).closest('section')!;
    expect(archive).toHaveTextContent('Takes Raz off the roster. Their loot, attendance and history stay');
    expect(archive).not.toHaveTextContent('Archives Raz and');
  });

  it('names how many other characters go with them', async () => {
    const user = userEvent.setup();
    const second = { ...TORBJORN, id: 5, name_realm: 'Razalt-Illidan' };
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', players: [TORBJORN, second] }));
    const panel = await open(user);
    expect(await within(panel).findByText(/Archives Raz and their 1 character\./)).toBeInTheDocument();
  });

  it('is not offered to a raider, who has no panel', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'raider' }));
    const table = await rosterTable();
    expect(within(table).queryByRole('button', { name: 'Player settings for Raz' })).not.toBeInTheDocument();
  });
});

describe('the Archive dialog for a member with no Name', () => {
  it('does not speak of a Name', async () => {
    const user = userEvent.setup();
    const brannoc = {
      ...TORBJORN,
      id: 2,
      name_realm: 'Brannoc-Illidan',
      team_member_id: 12,
      classes_specs: { class: 'Paladin', spec: 'Holy', role: 'Heal' }
    };
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer', players: [TORBJORN, brannoc] }));
    await openArchive(user, /Brannoc/, 'Brannoc');
    const dialog = await screen.findByRole('dialog', { name: 'Archive Brannoc?' });
    expect(dialog).toHaveTextContent('Their loot, attendance and history stay');
    expect(dialog).not.toHaveTextContent('name, loot');
  });
});

// A write reads again everything it can have changed on this page.
describe('what a write reads again', () => {
  const readsOf = (client: ReturnType<typeof renderApp>['client'], table: string) =>
    client.reads.filter((r) => r.table === table).length;

  it('Archive Member reads the waiting main swaps again, since archiving cancels them', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc: (name, args) => (name === 'archive_team_member' ? { data: null } : seededHandlers().rpc!(name, args))
      })
    );
    await openArchive(user);
    const dialog = await screen.findByRole('dialog', { name: 'Archive Raz?' });
    await user.selectOptions(within(dialog).getByLabelText('Reason'), 'other');
    await user.type(within(dialog).getByLabelText('Detail'), 'Stepping back');
    const before = readsOf(client, 'main_swap_requests');
    await user.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    await screen.findByText('Raz archived.');
    await waitFor(() => expect(readsOf(client, 'main_swap_requests')).toBeGreaterThan(before));
  });

  it('a Claim reads the memberships again, since it can create one', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc: (name, args) => (name === 'claim_name' ? { data: null } : seededHandlers().rpc!(name, args))
      })
    );
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu');
    await waitFor(() => expect(readsOf(client, 'team_members')).toBeGreaterThan(0));
    const before = readsOf(client, 'team_members');
    await user.click(within(menu).getByRole('menuitem', { name: 'Claim' }));
    await sayYes(user);
    await screen.findByText('Claimed Bare Raider.');
    await waitFor(() => expect(readsOf(client, 'team_members')).toBeGreaterThan(before));
  });
});

// Delete Name and Remove claim act only on the Name as the officer saw it.
describe('a Name that changed since the page read it', () => {
  const CHANGED =
    'That did not save: That Name has changed since the page loaded. Reload the page to see it as it is now.';
  const openRowMenu = async (user: ReturnType<typeof userEvent.setup>, rowName: RegExp | string, label: string) => {
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: `More actions for ${label}` }));
    return screen.findByRole('menu', { name: `More actions for ${label}` });
  };
  const audits = (client: ReturnType<typeof renderApp>['client']) =>
    client.rpcs.filter(([name]) => name === 'write_audit_log');

  it('is not deleted once someone has claimed it, and says why', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({ role: 'officer', write: () => ({ data: [] }) })
    );
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Delete Member' })
    );
    const dialog = await screen.findByRole('dialog', { name: 'Delete Bare Raider?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete Member' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(CHANGED);
    expect(audits(client)).toEqual([]);
  });

  it('keeps a claim someone else now holds, and says why', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({ role: 'officer', write: () => ({ data: [] }) })
    );
    await user.click(within(await openRowMenu(user, /Raz/, 'Raz')).getByRole('menuitem', { name: 'Remove claim' }));
    expect(await screen.findByText(CHANGED)).toHaveAttribute('role', 'alert');
    expect(audits(client)).toEqual([]);
  });

  it('shows no earlier failure when Delete Member is opened again', async () => {
    const user = userEvent.setup();
    renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({ role: 'officer', write: () => ({ error: { message: 'Not allowed', code: '42501' } }) })
    );
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Delete Member' })
    );
    let dialog = await screen.findByRole('dialog', { name: 'Delete Bare Raider?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete Member' }));
    await within(dialog).findByRole('alert');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Delete Member' })
    );
    dialog = await screen.findByRole('dialog', { name: 'Delete Bare Raider?' });
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });
});

// Edit changes what the officer changed and nothing else, and keeps focus.
describe('Edit', () => {
  const openRowMenu = async (user: ReturnType<typeof userEvent.setup>, rowName: RegExp | string, label: string) => {
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: `More actions for ${label}` }));
    return screen.findByRole('menu', { name: `More actions for ${label}` });
  };

  it("leaves a claimed Name's role guess alone", async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await user.click(within(await openRowMenu(user, /Raz/, 'Raz')).getByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Member' });
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Razz');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Member updated.');
    expect(client.writes.map((w) => w.values)).toEqual([{ label: 'Razz' }]);
  });

  it('moves focus to the roster table when a new role takes the row to another group', async () => {
    const user = userEvent.setup();
    let saved = false;
    const handlers = namesHandlers({
      role: 'officer',
      write: () => {
        saved = true;
        return { data: null };
      }
    });
    const from = handlers.from!;
    handlers.from = (read) =>
      read.table === 'names' && saved
        ? { data: NAMES.map((n) => (n.id === 1 ? { ...n, role: 'Tank' } : n)) }
        : from(read);
    renderApp('/g/wga/t/phoenix/roster', handlers);
    await user.click(
      within(await openRowMenu(user, 'Bare Raider', 'Bare Raider')).getByRole('menuitem', { name: 'Edit' })
    );
    const dialog = await screen.findByRole('dialog', { name: 'Edit Member' });
    await user.selectOptions(within(dialog).getByLabelText(/^Role/), 'Tank');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Member updated.');
    await waitFor(() => expect(screen.getByRole('region', { name: 'Current roster' })).toHaveFocus());
  });
});

describe('the row menu and a scroll', () => {
  it('closes on a scroll with focus back on its "..." button', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
    const trigger = within(row).getByRole('button', { name: 'More actions for Raz' });
    await user.click(trigger);
    const menu = await screen.findByRole('menu', { name: 'More actions for Raz' });
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveFocus();
    document.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

describe('the row menu beside a scrollbar', () => {
  it('measures its right edge from the visible edge of the window, not the scrollbar', async () => {
    const user = userEvent.setup();
    const width = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth');
    // A 1024px window with a 17px classic scrollbar down its right side.
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1007 });
    try {
      renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
      const table = await rosterTable();
      const row = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
      const trigger = within(row).getByRole('button', { name: 'More actions for Raz' });
      trigger.getBoundingClientRect = () => ({ top: 100, bottom: 124, left: 960, right: 992 }) as DOMRect;
      await user.click(trigger);
      const menu = await screen.findByRole('menu', { name: 'More actions for Raz' });
      expect(window.innerWidth).toBe(1024);
      expect(menu.style.right).toBe('15px');
    } finally {
      if (width) Object.defineProperty(document.documentElement, 'clientWidth', width);
      else delete (document.documentElement as { clientWidth?: number }).clientWidth;
    }
  });
});

describe('Add a Member and focus', () => {
  it('puts focus back in the label field once the Name is added', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ role: 'officer' }));
    await rosterTable();
    const input = screen.getByLabelText('Name');
    await user.type(input, 'Thalindra');
    await user.click(screen.getByRole('button', { name: 'Add Member' }));
    await screen.findByText('Thalindra added.');
    expect(input).toHaveFocus();
  });
});

describe("the officers' membership read", () => {
  it('asks only for current memberships, so ended ones never fill it', async () => {
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({ role: 'officer', members: [{ id: 9, person_id: 109, archived_at: null }] })
    );
    await rosterTable();
    await waitFor(() => expect(client.reads.some((r) => r.table === 'team_members')).toBe(true));
    const read = client.reads.find((r) => r.table === 'team_members')!;
    expect(read.filters).toContainEqual(['is', 'archived_at', null]);
  });
});

// Claim under an unclaimed Member, and the accounts line (#1360 part 4).
describe('Roster page, quick Claim and accounts', () => {
  it('claims a bare Name straight from the link under it', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    const table = await rosterTable();
    // A bare Name with a role guess, in its role group, gets one too.
    expect(within(table).getByRole('button', { name: 'Claim Needs A Tank' })).toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: 'Claim Bare Raider' }));
    await sayYes(user);
    expect(await screen.findByText('Claimed Bare Raider.')).toBeInTheDocument();
    expect(client.rpcs).toContainEqual(['claim_name', { p_team_id: 1, p_name_id: 1 }]);
  });

  it('claims nothing until they say the name is theirs (#2347)', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    await user.click(within(await rosterTable()).getByRole('button', { name: 'Claim Bare Raider' }));
    const dialog = await screen.findByRole('dialog', { name: 'Are you Bare Raider?' });
    await user.click(within(dialog).getByRole('button', { name: 'No, go back' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(client.rpcs.map(([name]) => name)).not.toContain('claim_name');
  });

  it('offers no quick Claim to someone who already holds a Name on the team', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ teamMemberId: 9 }));
    const table = await rosterTable();
    await within(table).findByRole('rowheader', { name: 'Bare Raider' });
    await waitFor(() => expect(within(table).queryByRole('button', { name: /^Claim / })).not.toBeInTheDocument());
  });

  const accounts = (row: Record<string, unknown>) =>
    namesHandlers({
      role: 'officer',
      members: [{ id: 9, person_id: 70, archived_at: null, discord_id: null }],
      rpc(name, args) {
        if (name === 'team_member_accounts') return { data: [{ team_member_id: 9, ...row }] };
        return seededHandlers().rpc!(name, args);
      }
    });

  it("shows an officer which accounts each member has connected, by the account's name (#1484)", async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      accounts({ battlenet: true, battletag: 'Brakkus#1184', discord: true, discord_username: 'brakkus' })
    );
    const table = await rosterTable();
    const raz = within(table).getByRole('rowheader', { name: /Raz/ });
    await within(raz).findByText('Brakkus#1184');
    expect(raz).toHaveTextContent('Battle.net: Brakkus#1184');
    expect(raz).toHaveTextContent('Discord: brakkus');
  });

  it('lights a connected account with no name on record, and says Not linked for the other', async () => {
    renderApp(
      '/g/wga/t/phoenix/roster',
      accounts({ battlenet: true, battletag: null, discord: false, discord_username: null })
    );
    const table = await rosterTable();
    const raz = within(table).getByRole('rowheader', { name: /Raz/ });
    await within(raz).findByText('Battle.net connected');
    expect(raz).toHaveTextContent('Discord: Not linked');
  });

  it('does not read the accounts for an officer tool other than editing the roster (fresh review on PR #1863)', async () => {
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        role: 'officer',
        rpc(name, args) {
          if (name === 'my_permissions') return { data: { team: ['see_rsvps'], guild: [] } };
          return seededHandlers().rpc!(name, args);
        }
      })
    );
    const table = await rosterTable();
    await within(table).findByRole('rowheader', { name: /Raz/ });
    expect(screen.queryByText(/connected accounts/i)).not.toBeInTheDocument();
    expect(client.rpcs.some(([n]) => n === 'team_member_accounts')).toBe(false);
  });

  it('shows a raider no accounts, and does not read them', async () => {
    const { client } = renderApp('/g/wga/t/phoenix/roster', namesHandlers());
    const table = await rosterTable();
    await within(table).findByRole('rowheader', { name: /Raz/ });
    expect(within(table).queryByText(/Not linked|connected/)).not.toBeInTheDocument();
    expect(client.rpcs.some(([n]) => n === 'team_member_accounts')).toBe(false);
  });
});

describe('Assign (#1355)', () => {
  const POOL = [
    { team_member_id: 20, discord_name: 'kato', battletag: 'Kato#1234', character_name: 'Katorri-Stormrage' },
    { team_member_id: 21, discord_name: null, battletag: null, character_name: null }
  ];
  const withPool = (pool = POOL) =>
    namesHandlers({
      role: 'officer',
      rpc: (name, args) => (name === 'team_unnamed_members' ? { data: pool } : seededHandlers().rpc!(name, args))
    });
  const openAssign = async (user: ReturnType<typeof userEvent.setup>) => {
    const table = await rosterTable();
    const row = within(table).getByRole('rowheader', { name: 'Bare Raider' }).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'More actions for Bare Raider' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Bare Raider' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Assign…' }));
    return screen.findByRole('dialog', { name: 'Assign Bare Raider' });
  };

  it('is on a bare row only, not a claimed one', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', withPool());
    const table = await rosterTable();
    const claimedRow = within(table).getByRole('rowheader', { name: /Raz/ }).closest('tr')!;
    await user.click(within(claimedRow).getByRole('button', { name: 'More actions for Raz' }));
    const menu = await screen.findByRole('menu', { name: 'More actions for Raz' });
    expect(within(menu).queryByRole('menuitem', { name: 'Assign…' })).not.toBeInTheDocument();
  });

  it('lists who joined with no Member by their sign-in names and character, and assigns one', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/g/wga/t/phoenix/roster', withPool());
    const dialog = await openAssign(user);
    const assign = within(dialog).getByRole('button', { name: 'Assign' });
    expect(assign).toBeDisabled();
    expect(within(dialog).getByRole('radio', { name: 'Signed in, no name on record' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'kato · Kato#1234 (Katorri-Stormrage)' }));
    await user.click(assign);
    await screen.findByText('Bare Raider assigned.');
    expect(client.writes).toEqual([
      {
        table: 'names',
        method: 'update',
        values: { team_member_id: 20 },
        filters: [
          ['eq', 'id', 1],
          ['is', 'team_member_id', null]
        ]
      }
    ]);
    expect(client.rpcs).toContainEqual([
      'write_audit_log',
      {
        p_team_id: 1,
        p_action: 'Name Assigned',
        p_target_type: 'names',
        p_target_id: 1,
        p_detail: { label: 'Bare Raider', team_member_id: 20 }
      }
    ]);
  });

  it('says so when everyone already has a Member', async () => {
    const user = userEvent.setup();
    renderApp('/g/wga/t/phoenix/roster', withPool([]));
    const dialog = await openAssign(user);
    expect(await within(dialog).findByText(/Everyone on the team already has a Member/)).toBeInTheDocument();
  });
});

describe('Add me to the roster on the Roster (#1355)', () => {
  it('shows a member with no Member the form, and makes one through create_own_name', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      '/g/wga/t/phoenix/roster',
      namesHandlers({
        rpc: (name, args) => (name === 'create_own_name' ? { data: 7 } : seededHandlers().rpc!(name, args))
      })
    );
    expect(await screen.findByRole('heading', { name: 'You don’t have a Member yet' })).toBeInTheDocument();
    const field = screen.getByRole('textbox', { name: 'Your name' });
    expect(field).toHaveValue('X');
    await user.clear(field);
    await user.type(field, 'Katorri');
    await user.click(screen.getByRole('button', { name: 'Add me to the roster' }));
    await screen.findByText('Katorri is your Member now.');
    expect(client.rpcs).toContainEqual(['create_own_name', { p_team_id: 1, p_label: 'Katorri' }]);
  });

  const REMOVED = /An officer removed your claim on Bare Raider/;
  const removedFrom = (memberId: number) =>
    NAMES.map((n) => (n.id === 1 ? { ...n, claim_removed_member_id: memberId } : n));

  it('says which Member an officer removed their claim on (#2346)', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ names: removedFrom(1) }));
    expect(await screen.findByText(REMOVED)).toBeInTheDocument();
  });

  it('does not say so for someone else’s removed claim, or once they hold a Member again', async () => {
    const other = renderApp('/g/wga/t/phoenix/roster', namesHandlers({ names: removedFrom(5) }));
    await screen.findByRole('heading', { name: 'You don’t have a Member yet' });
    expect(screen.queryByText(REMOVED)).not.toBeInTheDocument();
    other.view.unmount();
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ teamMemberId: 9, names: removedFrom(9) }));
    await rosterTable();
    expect(screen.queryByText(REMOVED)).not.toBeInTheDocument();
  });

  it('is not shown to someone who already holds a Member', async () => {
    renderApp('/g/wga/t/phoenix/roster', namesHandlers({ teamMemberId: 9 }));
    await rosterTable();
    expect(screen.queryByRole('heading', { name: 'You don’t have a Member yet' })).not.toBeInTheDocument();
  });
});
