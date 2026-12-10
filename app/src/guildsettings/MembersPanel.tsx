import { useId, useRef, useState } from 'react';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { useAddress } from '../data/address';
import { usePageCan } from '../auth/access';
import { formatInstantDate, localTimeZoneNote } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import {
  RANK_LABELS,
  TEAM_RANK_LABELS,
  memberName,
  memberDetail,
  useGuildMembers,
  useGuildRecruiters,
  useSetGuildRank,
  useSetRecruiter,
  useTransferOwnership,
  type GuildMember,
  type GuildRank
} from './useMembers';

const MOVES: Exclude<GuildRank, 'owner'>[] = ['admin', 'team_lead', 'member'];
const RANK_ORDER: GuildRank[] = ['owner', 'admin', 'team_lead', 'member'];

const plural = (r: GuildRank, n: number) => `${RANK_LABELS[r]}${n === 1 ? '' : 's'}`;

// "1 Owner, 6 Admins, 2 Team Leads, 56 Members".
function counts(rows: GuildMember[]): string {
  return RANK_ORDER.map((r) => {
    const n = rows.filter((m) => m.rank === r).length;
    return `${n} ${plural(r, n)}`;
  }).join(', ');
}

// Team names, with the team rank only when it is above Raider.
function teamLine(m: GuildMember): string {
  if (m.teams.length === 0) return 'No team';
  return m.teams.map((t) => (t.rank === 'raider' ? t.name : `${t.name} (${TEAM_RANK_LABELS[t.rank]})`)).join(', ');
}

// The Members tab of Guild settings (#1650): everyone in the guild, searchable
// and filterable by rank. #2083 made it a directory: names in columns under
// each guild rank, and a person's rank and Recruiter switch (#1550) in a
// window that opens from their name, since they rarely change. Admins read it;
// the Owner also changes ranks and hands the guild over.
export function MembersPanel() {
  const { guild } = useAddress();
  const members = useGuildMembers(guild.id);
  // The Recruiter switch (#1550) is for whoever holds manage_recruiters.
  const canRecruit = usePageCan().can('manageRecruiters');
  const recruiters = useGuildRecruiters(guild.id, canRecruit);
  // Off for anyone not in the list, and for a recruiter who has left the guild.
  const isRecruiter = (id: number) => !!recruiters.data?.find((r) => r.person_id === id && r.active && r.in_guild);
  const [openId, setOpenId] = useState<number | null>(null);
  const [handing, setHanding] = useState(false);
  const [search, setSearch] = useState('');
  const [rankFilter, setRankFilter] = useState<GuildRank | 'all'>('all');
  const searchId = useId();
  const filterId = useId();

  return (
    <>
      <div className="page-header">
        <h1 id="page-title">Members</h1>
        <p className="text-muted page-subtitle">
          Everyone on a team in the guild. Choose a name to see more. Only the Owner changes ranks or hands the guild
          over.
        </p>
      </div>
      <DataState query={members} label="the guild's members">
        {(rows) => {
          const isOwner = rows.some((m) => m.is_you && m.rank === 'owner');
          const open = rows.find((m) => m.person_id === openId);
          const term = search.trim().toLowerCase();
          // Within a rank, by the name shown (the database sorts by Name).
          const sorted = [...rows].sort((a, b) =>
            memberName(a).localeCompare(memberName(b), undefined, { sensitivity: 'base' })
          );
          const matching = sorted.filter(
            (m) =>
              (rankFilter === 'all' || m.rank === rankFilter) &&
              (!term ||
                [m.battletag, m.discord_name, memberName(m)].some((n) => n?.toLowerCase().includes(term)) ||
                m.characters.some((c) => c.toLowerCase().includes(term)))
          );
          return (
            <>
              <div className="members-controls">
                <p className="text-muted members-count">{counts(rows)}.</p>
                <div className="field">
                  <label className="field-label" htmlFor={searchId}>
                    Search
                  </label>
                  <input
                    id={searchId}
                    type="search"
                    className="input"
                    placeholder="Name or character"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor={filterId}>
                    Guild rank
                  </label>
                  <select
                    id={filterId}
                    className="select"
                    value={rankFilter}
                    onChange={(e) => setRankFilter(e.target.value as GuildRank | 'all')}
                  >
                    <option value="all">All</option>
                    {RANK_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {RANK_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {matching.length === 0 && <p className="text-muted members-empty">No one matches.</p>}
              {RANK_ORDER.map((r) => {
                const group = matching.filter((m) => m.rank === r);
                if (group.length === 0) return null;
                return (
                  <section key={r} className="members-group" aria-label={plural(r, group.length)}>
                    <h2 className="members-group-title">
                      {plural(r, group.length)} <span className="text-muted">{group.length}</span>
                    </h2>
                    <ul className="members-dir">
                      {group.map((m) => (
                        <li key={m.person_id}>
                          <button type="button" className="members-person" onClick={() => setOpenId(m.person_id)}>
                            <span className="guildsettings-name">{memberName(m)}</span>
                            {m.is_you && <span className="text-muted"> (you)</span>}
                            <span className="members-detail text-muted">
                              {teamLine(m)}
                              {canRecruit && isRecruiter(m.person_id) && ' · Recruiter'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
              {isOwner && rows.length > 1 && (
                <section className="members-ownership">
                  <h2 className="members-group-title">Guild ownership</h2>
                  <p className="text-muted">
                    Hand the guild to someone else. You become an Admin, and only they can undo it.
                  </p>
                  <button type="button" className="button" onClick={() => setHanding(true)}>
                    Hand over ownership…
                  </button>
                </section>
              )}
              {open && (
                <PersonDialog
                  member={open}
                  guildId={guild.id}
                  isOwner={isOwner}
                  canRecruit={canRecruit}
                  recruiter={isRecruiter(open.person_id)}
                  recruitersReady={recruiters.isSuccess}
                  onClose={() => setOpenId(null)}
                />
              )}
              {handing && (
                <HandOverDialog
                  members={sorted.filter((m) => m.rank !== 'owner')}
                  guildId={guild.id}
                  onClose={() => setHanding(false)}
                />
              )}
            </>
          );
        }}
      </DataState>
    </>
  );
}

// One person: who they are, their teams and last sign-in, and for the Owner
// and recruiter managers the switches that change them. A change saves at once.
function PersonDialog({
  member: m,
  guildId,
  isOwner,
  canRecruit,
  recruiter,
  recruitersReady,
  onClose
}: {
  member: GuildMember;
  guildId: number;
  isOwner: boolean;
  canRecruit: boolean;
  recruiter: boolean;
  recruitersReady: boolean;
  onClose: () => void;
}) {
  const id = useId();
  const { announce } = useStatus();
  const setRank = useSetGuildRank(guildId);
  const setRecruiter = useSetRecruiter(guildId);
  const name = memberName(m);
  const failed = (err: unknown) => announce('error', `Could not change ${name}: ${errorMessage(err)}`);

  return (
    <Dialog title={name} onClose={onClose}>
      {memberDetail(m) && <p className="text-muted members-dialog-detail">{memberDetail(m)}</p>}
      <dl className="members-facts">
        <dt>Teams</dt>
        <dd>
          {m.teams.length === 0 ? (
            <span className="text-muted">No team</span>
          ) : (
            <ul className="members-teams">
              {m.teams.map((t) => (
                <li key={t.team_id}>
                  {t.name} <span className="text-muted">{TEAM_RANK_LABELS[t.rank]}</span>
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dt>Last signed in</dt>
        <dd>
          {m.last_sign_in ? formatInstantDate(m.last_sign_in) : 'Never'}
          {m.last_sign_in && <span className="members-detail text-muted">{localTimeZoneNote()}</span>}
        </dd>
        {!(isOwner && m.rank !== 'owner') && (
          <>
            <dt>Guild rank</dt>
            <dd>{RANK_LABELS[m.rank]}</dd>
          </>
        )}
      </dl>
      {isOwner && m.rank !== 'owner' && (
        <div className="field">
          <label className="field-label" htmlFor={`${id}-rank`}>
            Guild rank
          </label>
          <select
            id={`${id}-rank`}
            className="select"
            value={m.rank}
            disabled={setRank.isPending}
            onChange={(e) => {
              const rank = e.target.value as Exclude<GuildRank, 'owner'>;
              setRank.mutate(
                { personId: m.person_id, rank },
                { onSuccess: () => announce('success', `${name} is now ${RANK_LABELS[rank]}.`), onError: failed }
              );
            }}
          >
            {MOVES.map((r) => (
              <option key={r} value={r}>
                {RANK_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
      )}
      {canRecruit && (
        <div className="field">
          <label className="field-label" htmlFor={`${id}-recruiter`}>
            Recruiter
          </label>
          <select
            id={`${id}-recruiter`}
            className="select"
            value={recruiter ? 'on' : 'off'}
            disabled={!recruitersReady || setRecruiter.isPending}
            onChange={(e) => {
              const on = e.target.value === 'on';
              setRecruiter.mutate(
                { personId: m.person_id, on },
                {
                  onSuccess: () => announce('success', `${name} is ${on ? 'now' : 'no longer'} a recruiter.`),
                  onError: failed
                }
              );
            }}
          >
            <option value="off">Off</option>
            <option value="on">On</option>
          </select>
        </div>
      )}
    </Dialog>
  );
}

// Handing over ownership: pick the new Owner, then type their name, like
// archiving a team: only the new Owner can undo it.
function HandOverDialog({
  members,
  guildId,
  onClose
}: {
  members: GuildMember[];
  guildId: number;
  onClose: () => void;
}) {
  const id = useId();
  const { announce } = useStatus();
  const transfer = useTransferOwnership(guildId);
  const [personId, setPersonId] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const picker = useRef<HTMLSelectElement>(null);
  const member = members.find((m) => m.person_id === personId);
  const matches = !!member && typed.trim().toLowerCase() === memberName(member).toLowerCase();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!member || !matches) return;
    transfer.mutate(
      { personId: member.person_id },
      {
        onSuccess: () => {
          announce('success', `${memberName(member)} is now the guild's Owner. You are an Admin.`);
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title="Hand over ownership" onClose={onClose} busy={transfer.isPending} initialFocus={picker}>
      <form onSubmit={onSubmit} noValidate>
        <p>The person you choose becomes the guild's Owner and you become an Admin. Only they can undo this.</p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-who`}>
            New Owner
          </label>
          <select
            ref={picker}
            id={`${id}-who`}
            className="select"
            value={personId ?? ''}
            onChange={(e) => {
              setPersonId(e.target.value ? Number(e.target.value) : null);
              setTyped('');
            }}
          >
            <option value="">Choose someone</option>
            {members.map((m) => (
              <option key={m.person_id} value={m.person_id}>
                {memberName(m)}
              </option>
            ))}
          </select>
        </div>
        {member && (
          <div className="field">
            <label className="field-label" htmlFor={`${id}-name`}>
              Type {memberName(member)} to confirm
            </label>
            <input
              id={`${id}-name`}
              className="input"
              value={typed}
              autoComplete="off"
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
        )}
        {transfer.isError && (
          <p className="form-error" role="alert">
            {transfer.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={transfer.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-danger" disabled={!matches || transfer.isPending}>
            {transfer.isPending ? 'Handing over…' : 'Hand over ownership'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
