import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { fakeSession, seededHandlers, type FakeHandlers } from '../test/fakeSupabase';

// Members with no Member name and no active character (#2367).
const PEOPLE = [
  { team_member_id: 7, discord_name: 'dodge', battletag: 'Dodge#1234', character_name: null },
  { team_member_id: 8, discord_name: null, battletag: null, character_name: null },
  { team_member_id: 9, discord_name: 'active', battletag: null, character_name: 'Playing-Illidan' }
];

function handlers(role: string, { rank = 'raider', stillOn = true } = {}): FakeHandlers {
  const base = seededHandlers();
  let archivedIds: number[] = [];
  return seededHandlers({
    session: fakeSession({ battlenet: 'X#1', discord: { id: 'd', name: 'X' } }),
    rpc(name, args) {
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
      if (name === 'team_unnamed_members')
        return { data: PEOPLE.filter((p) => !archivedIds.includes(p.team_member_id)) };
      if (name === 'archive_team_member') {
        archivedIds = [...archivedIds, args.p_team_member_id as number];
        return { data: null };
      }
      if (name === 'team_welcome_back' || name === 'guild_welcome_back') return { data: [] };
      return base.rpc!(name, args);
    },
    from(read) {
      if (read.table === 'team_members')
        return {
          data: [
            { id: 1, person_id: 1, rank: 'officer' },
            ...(stillOn && !archivedIds.includes(7) ? [{ id: 7, person_id: 70, rank }] : []),
            { id: 8, person_id: 80, rank: 'raider' }
          ]
        };
      if (read.table === 'names') return { data: [] };
      if (read.table === 'players') {
        const archivedRead = read.filters.some(([op, column]) => op === 'not.is' && column === 'archived_at');
        return {
          data: archivedRead
            ? [
                {
                  id: 2,
                  name_realm: 'Dodgey-Illidan',
                  nickname: null,
                  team_member_id: 7,
                  archived_at: '2026-09-20T23:30:00Z',
                  classes_specs: { class: 'Monk', spec: 'Windwalker' },
                  player_officer_notes: null
                }
              ]
            : []
        };
      }
      return base.from!(read);
    }
  });
}

const PATH = '/g/wga/t/phoenix/roster';
const TITLE = 'On the team with no character';

async function archiveIn(dialog: HTMLElement) {
  await userEvent.selectOptions(within(dialog).getByLabelText('Reason'), 'moved_guilds');
  await userEvent.type(within(dialog).getByLabelText('Detail'), 'Left');
}

describe('Members with no character', () => {
  it('lists only those with no active character, with the one they left on, and archives one', async () => {
    const { client } = renderApp(PATH, handlers('officer'));
    const table = await screen.findByRole('table', { name: TITLE });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    const row = within(table).getByRole('rowheader', { name: /dodge/ }).closest('tr')!;
    expect(row).toHaveTextContent('Dodge#1234');
    await waitFor(() => expect(row).toHaveTextContent('Dodgey'));
    expect(row).toHaveTextContent('Sep 20, 2026');
    expect(within(table).getByRole('rowheader', { name: 'Someone with no name on record' })).toBeInTheDocument();

    await userEvent.click(await within(row).findByRole('button', { name: 'Archive Member: dodge' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive dodge?' });
    expect(dialog).toHaveTextContent('If this is their only team in the guild');
    await archiveIn(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    await waitFor(() => expect(screen.queryByRole('rowheader', { name: /dodge/ })).not.toBeInTheDocument());
    expect(client.rpcs).toContainEqual([
      'archive_team_member',
      expect.objectContaining({ p_team_id: 1, p_team_member_id: 7, p_welcome_back: true })
    ]);
  });

  it('shows the rank of an officer, whom only the Team Owner can archive', async () => {
    const asOfficer = renderApp(PATH, handlers('officer', { rank: 'officer' }));
    const cell = await screen.findByRole('rowheader', { name: /dodge/ });
    await waitFor(() => expect(cell).toHaveTextContent('Officer'));
    expect(within(cell.closest('tr')!).queryByRole('button')).not.toBeInTheDocument();
    expect(cell.closest('tr')).toHaveTextContent('Your rank can’t archive them.');
    asOfficer.view.unmount();

    renderApp(PATH, handlers('team_leader', { rank: 'officer' }));
    expect(await screen.findByRole('button', { name: 'Archive Member: dodge' })).toBeInTheDocument();
  });

  it('is not shown to a raider, and not read', async () => {
    const { client } = renderApp(PATH, handlers('raider'));
    await screen.findByText('No one is on this team’s roster yet.');
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    expect(client.rpcs.some(([name]) => name === 'team_unnamed_members')).toBe(false);
  });
});

describe('Archived tab, someone still on the team', () => {
  const openRow = async () => {
    await userEvent.click(await screen.findByRole('tab', { name: 'Archived (1)' }));
    const table = screen.getByRole('table', { name: 'Archived' });
    return within(table)
      .getByRole('rowheader', { name: /Dodgey/ })
      .closest('tr')!;
  };

  it('archives them and marks them not welcome back in one go', async () => {
    const { client } = renderApp(PATH, handlers('officer'));
    const row = await openRow();
    expect(await within(row).findByText('Still on the team.')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Mark not welcome back/ })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Archive Member: Dodgey' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive Dodgey?' });
    await archiveIn(dialog);
    await userEvent.click(within(dialog).getByRole('radio', { name: 'No' }));
    await userEvent.type(within(dialog).getByLabelText('Why not?'), 'Walked out');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive Member' }));
    expect(await within(row).findByRole('button', { name: /Mark not welcome back/ })).toBeInTheDocument();
    expect(client.rpcs).toContainEqual([
      'archive_team_member',
      expect.objectContaining({ p_team_member_id: 7, p_welcome_back: false, p_why_not: 'Walked out' })
    ]);
  });

  it('keeps Mark not welcome back for someone who is off the team', async () => {
    renderApp(PATH, handlers('officer', { stillOn: false }));
    const row = await openRow();
    expect(await within(row).findByRole('button', { name: /Mark not welcome back/ })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Archive Member/ })).not.toBeInTheDocument();
  });
});
