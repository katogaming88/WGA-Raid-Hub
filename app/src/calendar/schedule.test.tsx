import { describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';
import { comingOf, nightHeading, nightsBetween, shortDay, type ScheduleChange } from './calendar';
import {
  draftProblem,
  extraNightProblem,
  NEW_EXTRA_NIGHT,
  NEW_NIGHT,
  nightAuditDetail,
  WEEKDAY_NAMES
} from './schedule';

// The officer's raid schedule (#1361): the Edit schedule panel and one-off
// changes from a night's own page. Dates are years ahead, since an officer
// changes the schedule only from today on.

const FUTURE_NIGHT = '2030-05-14';
const EMPTY_DAY = '2030-05-15';
const WEEKDAY = new Date(2030, 4, 14).getDay();
const DAY = WEEKDAY_NAMES[WEEKDAY]!;

const WEEKLY_ROW = {
  id: 7,
  weekday: WEEKDAY,
  start_time: '20:00:00',
  timezone: 'America/New_York',
  duration_minutes: 180,
  active: true,
  is_optional: false,
  difficulty: null
};

const cancelled = (fields: Partial<ScheduleChange> = {}): ScheduleChange => ({
  raid_date: FUTURE_NIGHT,
  exception_type: 'cancelled',
  start_time: null,
  duration_minutes: null,
  is_optional: false,
  note: null,
  ...fields
});

const who = (role: string) => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role,
      characters: [{ player_id: 1, name_realm: 'Ana-Illidan', url_code: null, archived_at: null }]
    }
  ]
});

const PLAYER = {
  id: 1,
  name_realm: 'Ana-Illidan',
  nickname: null,
  is_trial: false,
  is_bench: false,
  tier_pieces_equipped: null,
  classes_specs: { class: 'Mage', spec: 'Frost', role: 'Ranged' }
};

const FOREVER_RAIDS = [
  { id: 249, name: "Onyxia's Lair", max_players: 40 },
  { id: 309, name: "Zul'Gurub", max_players: 20 }
];

function handlers(
  role: string,
  changes: ScheduleChange[] = [],
  titles: { raid_date: string; title: string }[] = [],
  forever = false
): FakeHandlers {
  const base = seededHandlers();
  return seededHandlers({
    session: fakeSession({ battlenet: 'A#1', discord: { id: 'd', name: 'Ana' } }),
    rpc(name, args) {
      if (name === 'raid_night_from_groups') return { data: { bosses: [], places: [] } };
      if (name === 'current_discord_id') return { data: 'discord-ana' };
      if (name === 'resolve_person') return { data: who(role) };
      if (name === 'team_rsvp_answers') return { data: [] };
      return base.rpc!(name, args);
    },
    from(read: Read) {
      // The Calendar reads the weekly nights without ids; the editor reads every column.
      if (read.table === 'raid_schedule')
        return {
          data: read.columns?.includes('timezone')
            ? [WEEKLY_ROW]
            : [{ weekday: WEEKDAY, start_time: '20:00:00', duration_minutes: 180, is_optional: false }]
        };
      if (read.table === 'raid_schedule_exceptions') return { data: changes };
      if (read.table === 'raid_night_titles') return { data: titles };
      if (read.table === 'team_schedule_settings') return { data: { default_difficulty: 'mythic' } };
      if (read.table === 'players') return { data: [PLAYER] };
      if (read.table === 'raid_rsvps') return { data: [] };
      if (read.table === 'forever_raids') return { data: FOREVER_RAIDS };
      if (read.table === 'teams' && forever) {
        const teams = (base.from!(read) as { data: Record<string, unknown>[] }).data;
        return { data: teams.map((t) => (t['id'] === 1 ? { ...t, game: 'forever' } : t)) };
      }
      return base.from!(read);
    }
  });
}

const MONTH = '/g/wga/t/phoenix/calendar?month=2030-05';

async function openEditor(role = 'officer') {
  const user = userEvent.setup();
  const app = renderApp(MONTH, handlers(role));
  await user.click(await screen.findByRole('button', { name: 'Edit schedule' }));
  const editor = within(await screen.findByRole('region', { name: 'Raid schedule' }));
  return { user, editor, client: app.client };
}

describe('the Edit schedule panel', () => {
  it('is for officers only', async () => {
    renderApp(MONTH, handlers('raider'));
    expect(await screen.findByRole('region', { name: 'Raid nights in May 2030' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit schedule' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Add a raid night/ })).not.toBeInTheDocument();
  });

  it('lists the weekly nights, each following the team default unless set', async () => {
    const { editor } = await openEditor();
    expect(await editor.findByRole('combobox', { name: `${DAY} difficulty` })).toHaveDisplayValue(
      'Team default (Mythic)'
    );
    expect(editor.getByRole('combobox', { name: 'Team default difficulty' })).toHaveDisplayValue('Mythic');
    expect(screen.getByRole('button', { name: 'Edit schedule' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('saves the team default, with the current site’s audit entry', async () => {
    const { user, editor, client } = await openEditor();
    await user.selectOptions(await editor.findByRole('combobox', { name: 'Team default difficulty' }), 'Heroic');
    await user.click(editor.getByRole('button', { name: 'Save default' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'team_schedule_settings',
        method: 'upsert',
        values: { team_id: 1, default_difficulty: 'heroic' },
        filters: []
      })
    );
    await vi.waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'write_audit_log',
        {
          p_team_id: 1,
          p_action: 'Raid Difficulty Default Updated',
          p_target_type: 'team_schedule_settings',
          p_target_id: 1,
          p_detail: 'Heroic'
        }
      ])
    );
  });

  it('saves a weekly night once something on it changed', async () => {
    const { user, editor, client } = await openEditor();
    const save = await editor.findByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    await user.selectOptions(editor.getByRole('combobox', { name: `${DAY} difficulty` }), 'Heroic');
    await user.click(save);
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_schedule',
        method: 'update',
        values: {
          weekday: WEEKDAY,
          start_time: '20:00',
          duration_minutes: 180,
          timezone: 'America/New_York',
          is_optional: false,
          active: true,
          difficulty: 'heroic',
          title: null,
          forever_raid_id: null,
          raid_size: null
        },
        filters: [['eq', 'id', 7]]
      })
    );
    await vi.waitFor(() =>
      expect(client.rpcs).toContainEqual([
        'write_audit_log',
        {
          p_team_id: 1,
          p_action: 'Raid Schedule Updated',
          p_target_type: 'raid_schedule',
          p_target_id: 7,
          p_detail: `${DAY} 20:00 (Heroic)`
        }
      ])
    );
  });

  it('on a WoW: Forever team, names the raid and its size instead of a difficulty (#2002)', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(MONTH, handlers('officer', [], [], true));
    await user.click(await screen.findByRole('button', { name: 'Edit schedule' }));
    const editor = within(await screen.findByRole('region', { name: 'Raid schedule' }));
    const raid = await editor.findByRole('combobox', { name: `${DAY} raid` });
    expect(editor.queryByRole('combobox', { name: 'Team default difficulty' })).not.toBeInTheDocument();
    expect(editor.queryByRole('combobox', { name: `${DAY} difficulty` })).not.toBeInTheDocument();
    const size = editor.getByRole('spinbutton', { name: `${DAY} raid size` });
    expect(size).toBeDisabled();
    await editor.findByRole('option', { name: "Zul'Gurub (20)" });
    await user.selectOptions(raid, "Zul'Gurub (20)");
    expect(size).toHaveAttribute('placeholder', '20');
    await user.type(size, '15');
    await user.click(editor.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual(
        expect.objectContaining({
          table: 'raid_schedule',
          method: 'update',
          values: expect.objectContaining({ difficulty: null, forever_raid_id: 309, raid_size: 15 })
        })
      )
    );
  });

  it('saves a weekly night’s title, trimmed', async () => {
    const { user, editor, client } = await openEditor();
    await user.type(await editor.findByRole('textbox', { name: `${DAY} title` }), ' Mythic Prog ');
    await user.click(editor.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual(
        expect.objectContaining({
          table: 'raid_schedule',
          method: 'update',
          values: expect.objectContaining({ title: 'Mythic Prog' })
        })
      )
    );
  });

  it('adds a weekly night only when its own Save is pressed', async () => {
    const { user, editor, client } = await openEditor();
    await user.click(await editor.findByRole('button', { name: '+ Add a night' }));
    expect(client.writes).toEqual([]);
    await user.selectOptions(editor.getByRole('combobox', { name: 'Day of the new night' }), 'Sunday');
    await user.click(editor.getAllByRole('button', { name: 'Save' }).at(-1)!);
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual(
        expect.objectContaining({
          table: 'raid_schedule',
          method: 'insert',
          values: expect.objectContaining({ team_id: 1, weekday: 0, start_time: '20:00', difficulty: null })
        })
      )
    );
  });

  it('asks before removing a weekly night', async () => {
    const { user, editor, client } = await openEditor();
    await user.click(await editor.findByRole('button', { name: 'Remove' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(client.writes).toEqual([]);
    await user.click(dialog.getByRole('button', { name: 'Remove the night' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_schedule',
        method: 'delete',
        values: undefined,
        filters: [['eq', 'id', 7]]
      })
    );
  });
});

describe('changes to one date', () => {
  it('links an officer from an empty day to adding a night there', async () => {
    renderApp(MONTH, handlers('officer'));
    const link = await screen.findByRole('link', { name: `Add a raid night on ${shortDay(EMPTY_DAY)}` });
    expect(link).toHaveAttribute('href', `/g/wga/t/phoenix/calendar?date=${EMPTY_DAY}`);
  });

  it('cancels one night from its own page, with a reason raiders see', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(`/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`, handlers('officer'));
    await user.click(await screen.findByRole('button', { name: 'Cancel this night' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: 'Why (raiders see it, optional)' }), 'Thanksgiving');
    await user.click(dialog.getByRole('button', { name: 'Cancel the night' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_schedule_exceptions',
        method: 'insert',
        values: {
          team_id: 1,
          raid_date: FUTURE_NIGHT,
          exception_type: 'cancelled',
          start_time: null,
          duration_minutes: null,
          is_optional: false,
          difficulty: null,
          note: 'Thanksgiving',
          created_by: 1
        },
        filters: []
      })
    );
  });

  it('shows why a night was cancelled, and lets an officer bring it back', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      `/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`,
      handlers('officer', [cancelled({ id: 31, note: 'Thanksgiving' })])
    );
    expect(await screen.findByText('Thanksgiving')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bring this night back' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_schedule_exceptions',
        method: 'delete',
        values: undefined,
        filters: [['eq', 'id', 31]]
      })
    );
  });

  it('shows a raider the reason, with no way to change it', async () => {
    renderApp(
      `/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`,
      handlers('raider', [cancelled({ id: 31, note: 'Thanksgiving' })])
    );
    expect(await screen.findByText('Thanksgiving')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bring this night back' })).not.toBeInTheDocument();
  });

  it('adds an extra night on an empty day once its difficulty is chosen', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(`/g/wga/t/phoenix/calendar?date=${EMPTY_DAY}`, handlers('officer'));
    const add = await screen.findByRole('button', { name: 'Add the night' });
    expect(add).toBeDisabled();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Difficulty (required)' }), 'Heroic');
    await user.click(add);
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_schedule_exceptions',
        method: 'insert',
        values: {
          team_id: 1,
          raid_date: EMPTY_DAY,
          exception_type: 'added',
          start_time: '20:00',
          duration_minutes: 180,
          is_optional: false,
          difficulty: 'heroic',
          forever_raid_id: null,
          raid_size: null,
          note: null,
          created_by: 1
        },
        filters: []
      })
    );
  });

  it('adds a WoW: Forever extra night once its raid is chosen (#2002)', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(`/g/wga/t/phoenix/calendar?date=${EMPTY_DAY}`, handlers('officer', [], [], true));
    const add = await screen.findByRole('button', { name: 'Add the night' });
    expect(add).toBeDisabled();
    await screen.findByRole('option', { name: "Onyxia's Lair (40)" });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Raid (required)' }), "Onyxia's Lair (40)");
    await user.click(add);
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual(
        expect.objectContaining({
          table: 'raid_schedule_exceptions',
          method: 'insert',
          values: expect.objectContaining({ difficulty: null, forever_raid_id: 249, raid_size: null })
        })
      )
    );
  });

  it('shows a WoW: Forever night no Boss lineup tab, even from its address (#2002)', async () => {
    renderApp(`/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}&view=lineup`, handlers('officer', [], [], true));
    expect(await screen.findByRole('button', { name: 'Cancel this night' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Boss lineup' })).not.toBeInTheDocument();
  });

  it('needs Edit schedule, not only seeing RSVPs, to change the schedule', async () => {
    const base = handlers('officer');
    const rsvpsOnly: FakeHandlers = {
      ...base,
      rpc: (name, args) =>
        name === 'my_permissions' ? { data: { team: ['see_rsvps'], guild: [] } } : base.rpc!(name, args)
    };
    renderApp(MONTH, rsvpsOnly);
    expect(await screen.findByRole('region', { name: 'Raid nights in May 2030' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit schedule' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Add a raid night/ })).not.toBeInTheDocument();
    cleanup();
    renderApp(`/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`, rsvpsOnly);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rename this night' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancel this night/ })).not.toBeInTheDocument();
  });

  it('renames one night from its own page', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(`/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`, handlers('officer'));
    await user.click(await screen.findByRole('button', { name: 'Rename this night' }));
    const dialog = within(await screen.findByRole('dialog'));
    const title = dialog.getByRole('textbox', { name: 'Title' });
    expect(title).toHaveAttribute('placeholder', 'Mythic');
    await user.type(title, 'Ulatek Prog');
    await user.click(dialog.getByRole('button', { name: 'Save the title' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_night_titles',
        method: 'upsert',
        values: { team_id: 1, raid_date: FUTURE_NIGHT, title: 'Ulatek Prog' },
        filters: []
      })
    );
  });

  it('shows a renamed night’s title, and an empty title takes it off', async () => {
    const user = userEvent.setup();
    const { client } = renderApp(
      `/g/wga/t/phoenix/calendar?date=${FUTURE_NIGHT}`,
      handlers('officer', [], [{ raid_date: FUTURE_NIGHT, title: 'Costume night' }])
    );
    await user.click(await screen.findByRole('button', { name: 'Rename this night' }));
    expect(screen.getByText(/Costume night/)).toBeInTheDocument();
    const dialog = within(await screen.findByRole('dialog'));
    await user.clear(dialog.getByRole('textbox', { name: 'Title' }));
    await user.click(dialog.getByRole('button', { name: 'Save the title' }));
    await vi.waitFor(() =>
      expect(client.writes).toContainEqual({
        table: 'raid_night_titles',
        method: 'delete',
        values: undefined,
        filters: [
          ['eq', 'team_id', 1],
          ['eq', 'raid_date', FUTURE_NIGHT]
        ]
      })
    );
  });

  it('puts a renamed night’s title on its month tile', async () => {
    renderApp(MONTH, handlers('raider', [], [{ raid_date: FUTURE_NIGHT, title: 'Costume night' }]));
    expect(await screen.findAllByRole('link', { name: /, Costume night, 8:00 PM, Mythic/ })).not.toHaveLength(0);
  });

  it('changes nothing about a date that has passed', async () => {
    renderApp('/g/wga/t/phoenix/calendar?date=2026-05-13', handlers('officer'));
    expect(await screen.findByText('The team has no raid on this date.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add the night' })).not.toBeInTheDocument();
  });
});

describe('the schedule’s rules', () => {
  it('needs a start, at least 15 minutes and a timezone to save a weekly night', () => {
    expect(draftProblem(NEW_NIGHT)).toBeNull();
    expect(draftProblem({ ...NEW_NIGHT, start: '' })).toBe('Give the night a start time.');
    expect(draftProblem({ ...NEW_NIGHT, duration: '10' })).toBe('A night is at least 15 minutes long.');
    expect(draftProblem({ ...NEW_NIGHT, timezone: ' ' })).toBe('Choose a timezone.');
  });

  it('makes an extra night name its difficulty', () => {
    expect(extraNightProblem(NEW_EXTRA_NIGHT)).toMatch(/^Choose what this night is for/);
    expect(extraNightProblem({ ...NEW_EXTRA_NIGHT, difficulty: 'mythic' })).toBeNull();
  });

  it('makes a WoW: Forever extra night name its raid, and a size a whole number (#2002)', () => {
    expect(extraNightProblem(NEW_EXTRA_NIGHT, true)).toBe('Choose the raid this night is for.');
    expect(extraNightProblem({ ...NEW_EXTRA_NIGHT, raidId: 309 }, true)).toBeNull();
    expect(extraNightProblem({ ...NEW_EXTRA_NIGHT, raidId: 309, raidSize: '12.5' }, true)).toBe(
      'A size is a whole number of players.'
    );
    expect(draftProblem({ ...NEW_NIGHT, raidSize: '20' })).toBe('Choose the raid before its size.');
  });

  it('heads a Forever night by its raid, and counts against its size, flagging any over (#2002)', () => {
    const rules = [
      {
        weekday: 2,
        start_time: '20:00:00',
        duration_minutes: 180,
        is_optional: false,
        forever_raids: { name: "Onyxia's Lair", max_players: 40 },
        raid_size: null
      },
      {
        weekday: 4,
        start_time: '20:00:00',
        duration_minutes: 180,
        is_optional: false,
        forever_raids: { name: "Zul'Gurub", max_players: 20 },
        raid_size: 15
      }
    ];
    const { nights } = nightsBetween(rules, [], '2030-05-14', '2030-05-16');
    expect(nights.map((n) => n.raid)).toEqual([
      { name: "Onyxia's Lair", size: 40 },
      { name: "Zul'Gurub", size: 15 }
    ]);
    expect(nightHeading(nights[0]!)).toMatchObject({ title: "Onyxia's Lair" });
    expect(comingOf(41, nights[0]!)).toEqual({ text: '41 of 40', over: 1 });
    expect(comingOf(12, nights[1]!)).toEqual({ text: '12 of 15', over: 0 });
    expect(comingOf(12, { raid: null })).toEqual({ text: '12', over: 0 });
  });

  it('writes a weekly night’s audit line as the current site does', () => {
    expect(
      nightAuditDetail({ ...NEW_NIGHT, weekday: 4, start: '19:30', optional: true, difficulty: 'heroic_into_mythic' })
    ).toBe('Thursday 19:30 (optional) (Heroic into Mythic)');
    expect(nightAuditDetail({ ...NEW_NIGHT, active: false })).toBe('Tuesday 20:00 (inactive)');
    expect(nightAuditDetail({ ...NEW_NIGHT, title: ' Mythic Prog ' })).toBe('Tuesday 20:00 "Mythic Prog"');
  });

  it('gives each night its own difficulty, else the team default', () => {
    const rules = [
      { weekday: 2, start_time: '20:00:00', duration_minutes: 180, is_optional: false, difficulty: null },
      { weekday: 4, start_time: '20:00:00', duration_minutes: 180, is_optional: false, difficulty: 'heroic' }
    ];
    const extra = { ...cancelled({ raid_date: '2030-05-11', exception_type: 'added' }), difficulty: null };
    const { nights } = nightsBetween(rules, [extra], '2030-05-11', '2030-05-16', 'mythic');
    expect(nights.map((n) => [n.date, n.difficulty])).toEqual([
      ['2030-05-11', 'mythic'],
      ['2030-05-14', 'mythic'],
      ['2030-05-16', 'heroic']
    ]);
  });

  it('titles a night by its date’s own title, then its weekly night’s, never carrying a rename forward', () => {
    const rules = [
      { weekday: 2, start_time: '20:00:00', duration_minutes: 180, is_optional: false, title: 'Mythic Prog' }
    ];
    const { nights } = nightsBetween(rules, [], '2030-05-07', '2030-05-21', 'mythic', {
      '2030-05-14': 'Ulatek Prog'
    });
    expect(nights.map((n) => n.title)).toEqual(['Mythic Prog', 'Ulatek Prog', 'Mythic Prog']);
  });

  it('heads a titled night by its title, with its word and difficulty beside it', () => {
    const base = { optional: false, extra: false, difficulty: 'mythic' as const, title: 'Costume night' };
    expect(nightHeading(base)).toMatchObject({ title: 'Costume night', word: null, level: { label: 'Mythic' } });
    expect(nightHeading({ ...base, extra: true })).toMatchObject({ title: 'Costume night', word: 'Extra night' });
  });

  it('heads a normal night by its difficulty, and keeps the word on optional and extra nights', () => {
    const base = { optional: false, extra: false, difficulty: 'mythic' as const };
    expect(nightHeading(base)).toMatchObject({ title: 'Mythic', level: null });
    expect(nightHeading({ ...base, difficulty: null })).toMatchObject({ title: 'Raid night', level: null });
    expect(nightHeading({ ...base, optional: true })).toMatchObject({
      title: 'Optional night',
      level: { label: 'Mythic' }
    });
    expect(nightHeading({ ...base, extra: true, difficulty: 'heroic_into_mythic' })).toMatchObject({
      title: 'Extra night',
      level: { label: 'Heroic into Mythic' }
    });
  });
});
