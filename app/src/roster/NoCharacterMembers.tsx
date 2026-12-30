import { useId, useRef, useState } from 'react';
import { usePageCan } from '../auth/access';
import { useTeamAlts } from '../characters/useCharacters';
import { DataState } from '../components/DataState';
import { awardDate } from '../lib/dates';
import { ArchiveMemberDialog } from './NameRowActions';
import { useUnnamedMembers, type UnnamedMember } from './useNames';
import { useArchivedPlayers } from './useRoster';

const RANK_LABELS: Record<string, string> = { owner: 'Team Owner', officer: 'Officer', assistant: 'Assistant' };

// Who archive_team_member() lets the viewer archive, by the member's rank:
// an Officer takes the Team Owner, an Assistant takes whoever promotes them,
// and the Team Owner takes a site admin. The database decides either way.
export function useCanArchive(): (rank: string | undefined) => boolean {
  const { can } = usePageCan();
  return (rank) =>
    can('adminSite') ||
    (can('editRoster') &&
      (rank === 'owner'
        ? false
        : rank === 'officer'
          ? can('leadTeam')
          : rank === 'assistant'
            ? can('promoteAssistants')
            : true));
}

const nameOf = (m: UnnamedMember, character: string | undefined) =>
  m.discord_name ?? m.battletag ?? character ?? 'Someone with no name on record';

// Members with no Member name and no active character (#2367): no roster row
// can show them, so without this list nobody could archive them. The page
// mounts it only for someone who can edit the roster.
export function NoCharacterMembers({ teamId }: { teamId: number }) {
  const headingId = useId();
  const unnamed = useUnnamedMembers(teamId, true);
  const archived = useArchivedPlayers(teamId, true);
  const members = useTeamAlts(teamId, true);
  const canArchive = useCanArchive();
  const regionRef = useRef<HTMLDivElement>(null);
  const [archiving, setArchiving] = useState<{ teamMemberId: number; name: string } | null>(null);

  if (unnamed.isError) {
    return (
      <DataState query={unnamed} label="members with no character">
        {() => null}
      </DataState>
    );
  }
  const people = (unnamed.data ?? []).filter((m) => m.character_name === null);
  if (people.length === 0) return null;

  return (
    <section className="no-character" aria-labelledby={headingId}>
      <h3 id={headingId} className="strip-title">
        On the team with no character
      </h3>
      <p className="text-muted">
        Archive anyone who has left. To keep someone, add a Member for them, then pick Assign… in that Member’s menu.
      </p>
      <div
        ref={regionRef}
        className="roster-table-wrap"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable on a phone, as the roster table
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
      >
        <table className="roster-table archived-table">
          <caption className="visually-hidden">On the team with no character</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Last character</th>
              <th scope="col">Character archived</th>
              <th scope="col" className="col-num">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map((m) => {
              // Newest archived first, so the first match is the one they left on.
              const last = archived.data?.find((row) => row.team_member_id === m.team_member_id);
              const character = last?.name_realm.split('-')[0];
              const name = nameOf(m, character);
              const rank = members.data?.rankByMember.get(m.team_member_id);
              const rankLabel = rank && RANK_LABELS[rank];
              return (
                <tr key={m.team_member_id}>
                  <th scope="row" className="raider-cell">
                    <span className="raider-name">{name}</span>
                    {m.battletag && m.battletag !== name && <span className="raider-character">{m.battletag}</span>}
                    {rankLabel && <span className="raider-spec">{rankLabel}</span>}
                  </th>
                  <td data-label={last && 'last character'}>
                    {character ?? <span className="text-dim">None on record</span>}
                  </td>
                  <td className="num" data-label={last && 'archived'}>
                    {last ? awardDate(last.archived_at) : ''}
                  </td>
                  <td className="status-cell">
                    <div className="archived-actions">
                      {members.isPending ? null : canArchive(rank) ? (
                        <button
                          type="button"
                          className="button"
                          onClick={() => setArchiving({ teamMemberId: m.team_member_id, name })}
                        >
                          Archive Member<span className="visually-hidden">: {name}</span>
                        </button>
                      ) : (
                        <span className="text-dim archived-locked">Your rank can’t archive them.</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {archiving && (
        <ArchiveMemberDialog
          teamId={teamId}
          teamMemberId={archiving.teamMemberId}
          label={archiving.name}
          hasName={false}
          onClose={() => setArchiving(null)}
          onArchived={() => window.setTimeout(() => regionRef.current?.focus(), 0)}
        />
      )}
    </section>
  );
}
