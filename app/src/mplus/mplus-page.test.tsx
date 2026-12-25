import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers, type Read } from '../test/fakeSupabase';
import type { PlayerRow } from '../roster/roster';
import type { DmState, GroupRow, MemberRow } from './mplus';

// The M+ Groups page (#1529): a raider starts a group or asks to join, the
// leader answers. The database rules are in tests/rls/mplus-groups.test.js.

const player = (id: number, name: string, className: string, spec: string, role: string): PlayerRow => ({
  id,
  name_realm: `${name}-Illidan`,
  nickname: null,
  is_trial: false,
  is_bench: false,
  tier_pieces_equipped: null,
  classes_specs: { class: className, spec, role }
});

const ROSTER = [
  player(1, 'Ana', 'Warrior', 'Protection', 'Tank'),
  player(2, 'Bo', 'Rogue', 'Subtlety', 'Melee'),
  player(3, 'Cy', 'Priest', 'Holy', 'Heal')
];

const GROUP: GroupRow = {
  id: 7,
  team_id: 1,
  leader_player_id: 2,
  starts_at: '2099-01-10T12:00:00Z',
  dungeon_id: 585,
  key_min: 10,
  key_max: 12,
  need_tank: 0,
  need_healer: 1,
  need_dps: 2,
  armor_type: 'Leather',
  note: 'Timing it'
};
const LEADER: MemberRow = { group_id: 7, player_id: 2, role: 'DPS', status: 'member', remind_minutes: null };

const who = (role: string, playerIds: number[]) => ({
  site_admin: false,
  guild_officer: false,
  boe_manager: false,
  teams: [
    {
      team_id: 1,
      team_member_id: 1,
      role,
      characters: playerIds.map((id) => ({
        player_id: id,
        name_realm: ROSTER.find((p) => p.id === id)!.name_realm,
        url_code: null,
        archived_at: null
      }))
    }
  ]
});

function handlers(
  person: ReturnType<typeof who> | null,
  options: { members?: MemberRow[]; groups?: GroupRow[]; failRpc?: string; dm?: DmState } = {}
): FakeHandlers {
  const base = seededHandlers();
  const tables: Record<string, (read: Read) => unknown> = {
    players: () => ROSTER,
    mplus_groups: () => options.groups ?? [GROUP],
    mplus_group_members: () => options.members ?? [LEADER],
    mplus_dungeons: () => [
      { dungeon_id: 585, name: 'Voidscar Arena' },
      { dungeon_id: 586, name: 'Den of Nalorakk' }
    ],
    season_mplus_dungeons: () => [
      { dungeon_id: 586, mplus_dungeons: { name: 'Den of Nalorakk' } },
      { dungeon_id: 585, mplus_dungeons: { name: 'Voidscar Arena' } }
    ],
    player_equipped_gear: () => [
      { player_id: 1, equipment_slot: 'HEAD', item_level: 270 },
      { player_id: 1, equipment_slot: 'CHEST', item_level: 280 }
    ]
  };
  return seededHandlers({
    ...(person ? { session: fakeSession({ battlenet: 'A#1', discord: { id: 'd', name: 'Ana' } }) } : {}),
    rpc(name, args) {
      if (name === 'current_discord_id') return { data: person ? 'discord-ana' : null };
      if (name === 'resolve_person') return { data: person };
      if (name === 'my_discord_dm_state') return { data: options.dm ?? 'open' };
      if (name === options.failRpc) return { error: { message: 'This group is full.' } };
      if (name === 'create_mplus_group') return { data: 99 };
      if (
        [
          'request_mplus_join',
          'answer_mplus_request',
          'add_mplus_member',
          'remove_mplus_member',
          'delete_mplus_group',
          'set_mplus_reminder'
        ].includes(name)
      )
        return { data: null };
      return base.rpc!(name, args);
    },
    from(read) {
      if (read.table in tables) return { data: tables[read.table]!(read) };
      return base.from!(read);
    }
  });
}

const PATH = '/g/wga/t/phoenix/calendar/mplus';

describe('the M+ Groups page', () => {
  it('shows a group with its dungeon, key range, leader, places and who is in it', async () => {
    renderApp(PATH, handlers(who('raider', [1])));
    const card = within(await screen.findByRole('article'));
    expect(card.getByText('Voidscar Arena')).toBeInTheDocument();
    expect(card.getByText(/\+10 to \+12/)).toBeInTheDocument();
    expect(card.getByText(/Leather preferred/)).toBeInTheDocument();
    expect(card.getByText(/Led by Bo/)).toHaveTextContent('1 of 5');
    expect(card.getByText(/needs a healer and 2 DPS/)).toBeInTheDocument();
    expect(card.getByText('Timing it')).toBeInTheDocument();
    const inGroup = within(card.getByRole('list', { name: 'Who is in this group' }));
    expect(inGroup.getByText('Bo')).toBeInTheDocument();
    expect(inGroup.getByText(/Subtlety Rogue · DPS · Leather/)).toBeInTheDocument();
  });

  it('offers Ask to join to a raider who is not in it, and nothing to delete', async () => {
    renderApp(PATH, handlers(who('raider', [1])));
    const card = within(await screen.findByRole('article'));
    expect(card.getByRole('button', { name: 'Ask to join' })).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Delete group' })).not.toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'Add someone' })).not.toBeInTheDocument();
  });

  it('asks to join with the chosen character and its role', async () => {
    const { client } = renderApp(PATH, handlers(who('raider', [1, 3])));
    const card = within(await screen.findByRole('article'));
    await userEvent.click(card.getByRole('button', { name: 'Ask to join' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Ask to join' }));
    await userEvent.selectOptions(dialog.getByLabelText('Character'), 'Cy (Holy Priest)');
    expect((dialog.getByLabelText('Role') as HTMLSelectElement).value).toBe('Healer');
    await userEvent.click(dialog.getByRole('button', { name: 'Ask to join' }));
    await expect
      .poll(() => client.rpcs)
      .toContainEqual([
        'request_mplus_join',
        { p_group_id: 7, p_player_id: 3, p_role: 'Healer', p_remind_minutes: null }
      ]);
  });

  it('shows the leader a request with its class, role, armor and item level, and accepts it', async () => {
    const { client } = renderApp(
      PATH,
      handlers(who('raider', [2]), {
        members: [LEADER, { group_id: 7, player_id: 1, role: 'Tank', status: 'requested', remind_minutes: null }]
      })
    );
    const requests = within(
      await screen.findByRole('heading', { name: 'Asked to join' }).then((h) => h.parentElement!)
    );
    expect(requests.getByText('Ana')).toBeInTheDocument();
    expect(requests.getByText(/Protection Warrior · Tank · Plate/)).toBeInTheDocument();
    expect(await requests.findByText(/item level 275/)).toBeInTheDocument();
    await userEvent.click(requests.getByRole('button', { name: 'Accept' }));
    await expect
      .poll(() => client.rpcs)
      .toContainEqual(['answer_mplus_request', { p_group_id: 7, p_player_id: 1, p_accept: true }]);
  });

  it('lets the leader decline, add someone, remove a member and delete the group', async () => {
    const { client } = renderApp(
      PATH,
      handlers(who('raider', [2]), {
        members: [
          LEADER,
          { group_id: 7, player_id: 1, role: 'Tank', status: 'requested', remind_minutes: null },
          { group_id: 7, player_id: 3, role: 'Healer', status: 'member', remind_minutes: null }
        ]
      })
    );
    const card = within(await screen.findByRole('article'));
    await userEvent.click(card.getByRole('button', { name: 'Decline' }));
    await expect
      .poll(() => client.rpcs)
      .toContainEqual(['answer_mplus_request', { p_group_id: 7, p_player_id: 1, p_accept: false }]);
    await userEvent.click(card.getByRole('button', { name: 'Remove' }));
    await expect.poll(() => client.rpcs).toContainEqual(['remove_mplus_member', { p_group_id: 7, p_player_id: 3 }]);
    await userEvent.click(card.getByRole('button', { name: 'Add someone' }));
    const add = within(await screen.findByRole('dialog', { name: 'Add someone to the group' }));
    await userEvent.selectOptions(add.getByLabelText('Character'), 'Ana (Protection Warrior)');
    await userEvent.click(add.getByRole('button', { name: 'Add to group' }));
    await expect
      .poll(() => client.rpcs)
      .toContainEqual(['add_mplus_member', { p_group_id: 7, p_player_id: 1, p_role: 'Tank' }]);
    await userEvent.click(card.getByRole('button', { name: 'Delete group' }));
    const confirm = within(await screen.findByRole('dialog', { name: 'Delete this group?' }));
    await userEvent.click(confirm.getByRole('button', { name: 'Delete group' }));
    await expect.poll(() => client.rpcs).toContainEqual(['delete_mplus_group', { p_group_id: 7 }]);
  });

  it('tells a raider their request is waiting, and that a declined one was declined', async () => {
    renderApp(
      PATH,
      handlers(who('raider', [1, 3]), {
        members: [
          LEADER,
          { group_id: 7, player_id: 1, role: 'Tank', status: 'requested', remind_minutes: null },
          { group_id: 7, player_id: 3, role: 'Healer', status: 'declined', remind_minutes: null }
        ]
      })
    );
    expect(await screen.findByText(/You asked to join with/)).toHaveTextContent('Ana as Tank');
    expect(screen.getByText(/Bo declined Cy/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
  });

  it('shows a full group as full, with no Ask to join', async () => {
    const crowd: MemberRow[] = [
      LEADER,
      { group_id: 7, player_id: 3, role: 'Healer', status: 'member', remind_minutes: null },
      { group_id: 7, player_id: 11, role: 'DPS', status: 'member', remind_minutes: null },
      { group_id: 7, player_id: 12, role: 'DPS', status: 'member', remind_minutes: null },
      { group_id: 7, player_id: 13, role: 'Tank', status: 'member', remind_minutes: null }
    ];
    renderApp(PATH, handlers(who('raider', [1]), { members: crowd }));
    const card = within(await screen.findByRole('article'));
    expect(card.getByText(/Led by Bo/)).toHaveTextContent('5 of 5');
    expect(card.queryByRole('button', { name: 'Ask to join' })).not.toBeInTheDocument();
  });

  it('says so when there are no groups', async () => {
    renderApp(PATH, handlers(who('raider', [1]), { groups: [] }));
    expect(await screen.findByText(/No M\+ groups yet/)).toBeInTheDocument();
  });

  it('starts a group: the character, role, the viewer’s own time, the places and a note', async () => {
    const { client } = renderApp(PATH, handlers(who('raider', [1])));
    await userEvent.click(await screen.findByRole('button', { name: 'Start a group' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Start a group' }));
    expect((dialog.getByLabelText('Role') as HTMLSelectElement).value).toBe('Tank');
    fireEvent.change(dialog.getByLabelText(/Date and start time/), { target: { value: '2099-01-10T20:00' } });
    await userEvent.selectOptions(dialog.getByLabelText('Dungeon'), 'Den of Nalorakk');
    await userEvent.selectOptions(dialog.getByLabelText(/Armor type/), 'Leather');
    await userEvent.type(dialog.getByLabelText(/Note/), 'Vault run');
    await userEvent.click(dialog.getByRole('button', { name: 'Start group' }));
    await expect
      .poll(() => client.rpcs)
      .toContainEqual([
        'create_mplus_group',
        {
          p_player_id: 1,
          p_role: 'Tank',
          p_starts_at: new Date('2099-01-10T20:00').toISOString(),
          p_dungeon_id: 586,
          p_key_min: 10,
          p_key_max: null,
          p_need_tank: 0,
          p_need_healer: 1,
          p_need_dps: 3,
          p_armor_type: 'Leather',
          p_note: 'Vault run',
          p_remind_minutes: null
        }
      ]);
  });

  it('fills the places a usual group wants from the leader’s role, until they set one by hand', async () => {
    renderApp(PATH, handlers(who('raider', [1])));
    await userEvent.click(await screen.findByRole('button', { name: 'Start a group' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Start a group' }));
    const places = () => ['Tanks', 'Healers', 'DPS'].map((l) => (dialog.getByLabelText(l) as HTMLInputElement).value);
    expect(places()).toEqual(['0', '1', '3']);
    await userEvent.selectOptions(dialog.getByLabelText('Role'), 'Healer');
    expect(places()).toEqual(['1', '0', '3']);
    await userEvent.selectOptions(dialog.getByLabelText('Role'), 'DPS');
    expect(places()).toEqual(['1', '1', '2']);
    fireEvent.change(dialog.getByLabelText('Tanks'), { target: { value: '0' } });
    await userEvent.selectOptions(dialog.getByLabelText('Role'), 'Tank');
    expect(places()).toEqual(['0', '1', '2']);
  });

  it('refuses a form with no time, a start in the past, a backwards key range or too many places, and sends nothing', async () => {
    const { client } = renderApp(PATH, handlers(who('raider', [1])));
    await userEvent.click(await screen.findByRole('button', { name: 'Start a group' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Start a group' }));
    const submit = () => userEvent.click(dialog.getByRole('button', { name: 'Start group' }));
    await submit();
    expect(await dialog.findByRole('alert')).toHaveTextContent('Choose a date and start time.');
    fireEvent.change(dialog.getByLabelText(/Date and start time/), { target: { value: '2020-01-10T20:00' } });
    await submit();
    expect(await dialog.findByRole('alert')).toHaveTextContent('A group starts in the future.');
    fireEvent.change(dialog.getByLabelText(/Date and start time/), { target: { value: '2099-01-10T20:00' } });
    fireEvent.change(dialog.getByLabelText('Up to (optional)'), { target: { value: '8' } });
    await submit();
    expect(await dialog.findByRole('alert')).toHaveTextContent('The top of the range must be at least the key level');
    fireEvent.change(dialog.getByLabelText('Up to (optional)'), { target: { value: '' } });
    fireEvent.change(dialog.getByLabelText('Tanks'), { target: { value: '3' } });
    await submit();
    expect(await dialog.findByRole('alert')).toHaveTextContent('at most 4 places');
    expect(client.rpcs.filter(([name]) => name === 'create_mplus_group')).toEqual([]);
  });

  it('shows what the database refused, and keeps the dialog open', async () => {
    renderApp(PATH, handlers(who('raider', [1]), { failRpc: 'request_mplus_join' }));
    const card = within(await screen.findByRole('article'));
    await userEvent.click(card.getByRole('button', { name: 'Ask to join' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Ask to join' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Ask to join' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('This group is full.');
  });

  it('tells someone with no character on the team they need one, and gives them no way to start a group', async () => {
    renderApp(PATH, handlers(who('raider', [])));
    expect(await screen.findByText(/You need a character on this team/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start a group' })).not.toBeInTheDocument();
  });

  it('lets a team officer delete someone else’s group', async () => {
    renderApp(PATH, handlers(who('officer', [1])));
    const card = within(await screen.findByRole('article'));
    expect(card.getByRole('button', { name: 'Delete group' })).toBeInTheDocument();
  });

  describe('Remind me on Discord (#1889)', () => {
    const inGroup = (minutes: number | null): MemberRow[] => [
      LEADER,
      { group_id: 7, player_id: 1, role: 'Tank', status: 'member', remind_minutes: minutes }
    ];

    it('is sent with a new group and with a request, at the time picked', async () => {
      const { client } = renderApp(PATH, handlers(who('raider', [1])));
      const card = within(await screen.findByRole('article'));
      await userEvent.click(card.getByRole('button', { name: 'Ask to join' }));
      const ask = within(await screen.findByRole('dialog', { name: 'Ask to join' }));
      await userEvent.click(ask.getByRole('checkbox', { name: /Remind me on Discord/ }));
      await userEvent.selectOptions(ask.getByLabelText('How long before'), '1 hour before');
      await userEvent.click(ask.getByRole('button', { name: 'Ask to join' }));
      await expect
        .poll(() => client.rpcs)
        .toContainEqual([
          'request_mplus_join',
          { p_group_id: 7, p_player_id: 1, p_role: 'Tank', p_remind_minutes: 60 }
        ]);
      await userEvent.click(screen.getByRole('button', { name: 'Start a group' }));
      const start = within(await screen.findByRole('dialog', { name: 'Start a group' }));
      await userEvent.click(start.getByRole('checkbox', { name: /Remind me on Discord/ }));
      fireEvent.change(start.getByLabelText(/Date and start time/), { target: { value: '2099-01-10T20:00' } });
      await userEvent.click(start.getByRole('button', { name: 'Start group' }));
      await expect
        .poll(() => client.rpcs.find(([name]) => name === 'create_mplus_group')?.[1])
        .toMatchObject({ p_remind_minutes: 30 });
    });

    it('is turned on, moved and off from the group card', async () => {
      const { client } = renderApp(PATH, handlers(who('raider', [1]), { members: inGroup(60) }));
      const box = await screen.findByRole('checkbox', { name: 'Remind me on Discord' });
      expect(box).toBeChecked();
      await userEvent.selectOptions(screen.getByLabelText('How long before'), '2 hours before');
      const saved = (minutes: number | null) => [
        'set_mplus_reminder',
        { p_group_id: 7, p_player_id: 1, p_minutes: minutes }
      ];
      await expect.poll(() => client.rpcs).toContainEqual(saved(120));
      await expect.poll(() => (box as HTMLInputElement).disabled).toBe(false);
      await userEvent.click(box);
      await expect.poll(() => client.rpcs).toContainEqual(saved(null));
    });

    it('shows only for someone in the group or waiting on it', async () => {
      renderApp(PATH, handlers(who('raider', [3]), { members: inGroup(60) }));
      await screen.findByRole('article');
      expect(screen.queryByRole('checkbox', { name: /Remind me/ })).not.toBeInTheDocument();
    });

    it('says when the bot can’t message them', async () => {
      renderApp(PATH, handlers(who('raider', [1]), { members: inGroup(30), dm: 'closed' }));
      expect(await screen.findByText(/this reminder won’t reach you/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Check again' })).toBeInTheDocument();
    });

    it('cannot be turned on with no Discord account, and offers to connect one', async () => {
      renderApp(PATH, handlers(who('raider', [1]), { members: inGroup(null), dm: 'unlinked' }));
      expect(await screen.findByText(/until your Discord account is connected/)).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /Remind me/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Connect Discord' })).toBeInTheDocument();
    });
  });
});
