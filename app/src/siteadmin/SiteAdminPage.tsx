import { useState } from 'react';
import { Link } from 'react-router';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { formatInstant, localTimeZoneNote } from '../lib/dates';
import {
  LOOKUP_LIMIT,
  useLookup,
  useApproveStaff,
  useMakeStaffInvite,
  useMyStaffRank,
  useRemoveStaff,
  useStaff,
  useTurnDownStaff,
  useSetMaintenance,
  useSetTeamPlan,
  useSiteSwitches,
  type LookupResult,
  type StaffRank,
  type StaffRow,
  type SiteSwitches,
  type TeamHit
} from './useSiteAdmin';
import { SettingRow, SettingsGroup } from '../settings/SettingRows';
import '../settings/settings.css';
import './siteadmin.css';

// Site admin (#1364): only what belongs to the whole site. Anything a guild
// runs for itself is on that guild's own pages. Remove a guild comes with
// #1515.
export function SiteAdminPage() {
  return (
    <section className="page siteadmin-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Site admin</h1>
        <p className="text-muted page-subtitle">
          For Staff only. Changes here apply to the whole site, every guild included.
        </p>
      </div>
      <div className="set-groups set-stack">
        <SiteAdminsCard />
        <SwitchesCard />
        <LookupCard />
      </div>
    </section>
  );
}

const RANK_NAMES: Record<StaffRank, string> = {
  owner: 'Site Owner',
  admin: 'Admin',
  moderator: 'Moderator',
  support: 'Support'
};

function staffLink(code: string): string {
  return `${window.location.origin}/staff-invite/${code}`;
}

// Staff (#1520): who has a rank, who is waiting for an approval, and the link
// maker. Nobody is added by typing a Discord ID.
function SiteAdminsCard() {
  const staff = useStaff();
  const mine = useMyStaffRank();
  return (
    <SettingsGroup title="Staff">
      <DataState query={staff} label="the Staff">
        {(rows) => <StaffList rows={rows} myRank={mine.data ?? null} />}
      </DataState>
    </SettingsGroup>
  );
}

function who(row: StaffRow): string {
  return row.display_name || (row.discord_id ? `Discord ID ${row.discord_id}` : 'Signed in with Battle.net');
}

function StaffList({ rows, myRank }: { rows: StaffRow[]; myRank: StaffRank | null }) {
  const { announce } = useStatus();
  const remove = useRemoveStaff();
  const approve = useApproveStaff();
  const turnDown = useTurnDownStaff();
  const make = useMakeStaffInvite();
  const [removing, setRemoving] = useState<StaffRow | null>(null);
  const [rank, setRank] = useState<'admin' | 'moderator' | 'support'>('moderator');
  const [link, setLink] = useState<string | null>(null);
  const staff = rows.filter((r) => r.kind === 'staff');
  const waiting = rows.filter((r) => r.kind === 'waiting');
  const open = rows.filter((r) => r.kind === 'invite');
  const isOwner = myRank === 'owner';

  const fail = (what: string) => (error: unknown) => announce('error', `Could not ${what}: ${errorMessage(error)}`);

  const onRemove = () => {
    const row = removing;
    if (row?.person_id == null) return;
    remove.mutate(
      { personId: row.person_id },
      {
        onSuccess: () => {
          setRemoving(null);
          announce('success', 'Removed from Staff.');
        },
        onError: (error) => {
          setRemoving(null);
          fail('remove')(error);
        }
      }
    );
  };

  const onMake = () =>
    make.mutate(
      { rank },
      {
        onSuccess: (code) => {
          setLink(staffLink(code));
          announce('success', 'Invite link made. It works once and lasts 24 hours.');
        },
        onError: fail('make the link')
      }
    );

  return (
    <>
      <ul className="siteadmin-list">
        {staff.map((row) => (
          <li key={row.id}>
            <span className="siteadmin-name">{who(row)}</span>
            <span className="text-muted">{RANK_NAMES[row.rank]}</span>
            {row.rank !== 'owner' && (
              <button
                type="button"
                className="button"
                onClick={() => setRemoving(row)}
                aria-label={`Remove ${who(row)}`}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {waiting.length > 0 && (
        <>
          <h3 className="section-title">Waiting for approval</h3>
          <ul className="siteadmin-list">
            {waiting.map((row) => (
              <li key={row.id}>
                <span className="siteadmin-name">{who(row)}</span>
                <span className="text-muted">Asked to be {RANK_NAMES[row.rank]}</span>
                {row.rank === 'admin' && !isOwner ? (
                  <span className="text-muted siteadmin-end">Only the Owner decides on an Admin.</span>
                ) : (
                  <span className="siteadmin-end">
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={approve.isPending || turnDown.isPending}
                      onClick={() =>
                        approve.mutate(
                          { inviteId: row.id },
                          {
                            onSuccess: () => announce('success', `${who(row)} is now ${RANK_NAMES[row.rank]}.`),
                            onError: fail('approve')
                          }
                        )
                      }
                      aria-label={`Approve ${who(row)}`}
                    >
                      Approve
                    </button>{' '}
                    <button
                      type="button"
                      className="button"
                      disabled={approve.isPending || turnDown.isPending}
                      onClick={() =>
                        turnDown.mutate(
                          { inviteId: row.id },
                          {
                            onSuccess: () => announce('success', 'Turned down.'),
                            onError: fail('turn down')
                          }
                        )
                      }
                      aria-label={`Turn down ${who(row)}`}
                    >
                      Turn down
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="section-title">Invite someone</h3>
      <p className="text-muted set-note">
        A link works once and lasts 24 hours. Whoever opens it signs in, then waits here for an approval.
      </p>
      <div className="siteadmin-row">
        <div className="field">
          <label className="field-label" htmlFor="staff-rank">
            Rank
          </label>
          <select
            id="staff-rank"
            className="input"
            value={rank}
            onChange={(e) => setRank(e.target.value as typeof rank)}
          >
            {isOwner && <option value="admin">Admin</option>}
            <option value="moderator">Moderator</option>
            <option value="support">Support</option>
          </select>
        </div>
        <button type="button" className="button button-primary" onClick={onMake} disabled={make.isPending}>
          {make.isPending ? 'Making…' : 'Make a link'}
        </button>
      </div>
      {link && (
        <div className="siteadmin-row">
          <div className="field">
            <label className="field-label" htmlFor="staff-link">
              Link (shown once)
            </label>
            <input id="staff-link" className="input" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          </div>
          <button
            type="button"
            className="button"
            onClick={() => void navigator.clipboard.writeText(link).then(() => announce('success', 'Link copied.'))}
          >
            Copy
          </button>
        </div>
      )}
      {open.length > 0 && (
        <ul className="siteadmin-list">
          {open.map((row) => (
            <li key={row.id}>
              <span className="siteadmin-name">{RANK_NAMES[row.rank]} link, not used yet</span>
              <span className="text-muted">Lasts until {formatInstant(row.expires_at)}</span>
              {(row.rank !== 'admin' || isOwner) && (
                <button
                  type="button"
                  className="button siteadmin-end"
                  disabled={turnDown.isPending}
                  onClick={() =>
                    turnDown.mutate(
                      { inviteId: row.id },
                      { onSuccess: () => announce('success', 'Link cancelled.'), onError: fail('cancel the link') }
                    )
                  }
                  aria-label={`Cancel the ${RANK_NAMES[row.rank]} link`}
                >
                  Cancel
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {open.length > 0 && <p className="text-muted set-note">{localTimeZoneNote()}</p>}

      {removing && (
        <Dialog title="Remove from Staff" onClose={() => setRemoving(null)} busy={remove.isPending}>
          <p>Remove {who(removing)} from Staff? They keep their guild and team ranks.</p>
          <div className="dialog-actions">
            <span className="grow" />
            <button type="button" className="button" onClick={() => setRemoving(null)} disabled={remove.isPending}>
              Cancel
            </button>
            <button type="button" className="button button-danger" onClick={onRemove} disabled={remove.isPending}>
              {remove.isPending ? 'Removing…' : 'Remove'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function SwitchesCard() {
  const switches = useSiteSwitches();
  return (
    <SettingsGroup title="Site switches">
      <DataState query={switches} label="the site switches">
        {(data) => <Switches data={data} />}
      </DataState>
    </SettingsGroup>
  );
}

function Switches({ data }: { data: SiteSwitches }) {
  const { announce } = useStatus();
  const save = useSetMaintenance();
  const [message, setMessage] = useState(data.maintenanceMessage);
  const [confirming, setConfirming] = useState(false);
  const on = data.maintenanceMode;

  const apply = (enabled: boolean) =>
    save.mutate(
      { enabled, message },
      {
        onSuccess: () => {
          setConfirming(false);
          announce('success', enabled ? 'Maintenance mode is on.' : 'Maintenance mode is off.');
        },
        onError: (error) => {
          setConfirming(false);
          announce('error', `Could not change maintenance mode: ${errorMessage(error)}`);
        }
      }
    );

  return (
    <>
      <SettingRow
        title="Maintenance mode"
        hint={
          <>
            <span className={on ? 'siteadmin-on' : 'siteadmin-off'}>{on ? 'On' : 'Off'}</span>
            {on ? ' Visitors see the maintenance message instead of the site.' : ' The site is open as usual.'}
          </>
        }
      >
        <div className="field siteadmin-message">
          <label className="field-label" htmlFor="siteadmin-maintenance">
            Message visitors see
          </label>
          <textarea
            id="siteadmin-maintenance"
            className="input"
            rows={2}
            value={message}
            placeholder="We're making some changes. Back soon."
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <div className="siteadmin-row">
          {on ? (
            <>
              <button
                type="button"
                className="button button-primary"
                disabled={save.isPending}
                onClick={() => apply(false)}
              >
                {save.isPending ? 'Working…' : 'Turn off'}
              </button>
              <button type="button" className="button" disabled={save.isPending} onClick={() => apply(true)}>
                Save message
              </button>
            </>
          ) : (
            <button
              type="button"
              className="button button-danger"
              disabled={save.isPending}
              onClick={() => setConfirming(true)}
            >
              Turn on
            </button>
          )}
        </div>
      </SettingRow>

      <SettingRow title="New guilds can sign up" hint="Stays shut until the multi-guild work is done.">
        <span className={data.guildCreationOpen ? 'siteadmin-on' : 'siteadmin-off'}>
          {data.guildCreationOpen ? 'Open' : 'Shut'}
        </span>
      </SettingRow>

      {confirming && (
        <Dialog title="Turn on maintenance mode" onClose={() => setConfirming(false)} busy={save.isPending}>
          <p>Every guild's raiders and officers see the maintenance message until it is turned off. Turn it on?</p>
          <div className="dialog-actions">
            <span className="grow" />
            <button type="button" className="button" onClick={() => setConfirming(false)} disabled={save.isPending}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => apply(true)}
              disabled={save.isPending}
            >
              {save.isPending ? 'Working…' : 'Turn on'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function LookupCard() {
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  const lookup = useLookup(term);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setTerm(typed);
  };

  return (
    <SettingsGroup title="Look someone up">
      <p className="text-muted set-note">
        Find a character, team or guild by name, for when someone asks for help in the support Discord. Read-only.
      </p>
      <form className="siteadmin-row siteadmin-search" onSubmit={onSearch} role="search">
        <label className="visually-hidden" htmlFor="siteadmin-lookup">
          Name to look up
        </label>
        <input
          id="siteadmin-lookup"
          className="input siteadmin-lookup"
          type="search"
          value={typed}
          placeholder="Character, team or guild name"
          onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" className="button" disabled={typed.trim().length < 2}>
          Look up
        </button>
      </form>
      {term.trim().length >= 2 && (
        <DataState query={lookup} label="the lookup">
          {(result) => <LookupResults result={result} />}
        </DataState>
      )}
    </SettingsGroup>
  );
}

const ROLE_LABEL: Record<string, string> = { team_leader: 'Team leader', officer: 'Officer', raider: 'Raider' };

function LookupResults({ result }: { result: LookupResult }) {
  const { characters, teams, guilds } = result;
  if (!characters.length && !teams.length && !guilds.length) {
    return <p className="text-muted set-note">Nothing matches that name.</p>;
  }
  return (
    <div className="siteadmin-results">
      {characters.length > 0 && (
        <section aria-labelledby="lookup-characters">
          <h3 id="lookup-characters">Characters</h3>
          <ul className="siteadmin-list">
            {characters.map((c) => {
              const team = c.teams;
              const guild = team?.guilds ?? null;
              const member = c.team_members;
              const profile = guild && team && c.url_code ? `/g/${guild.url_key}/t/${team.slug}/p/${c.url_code}` : null;
              return (
                <li key={c.id}>
                  <span className="siteadmin-name">
                    {profile ? <Link to={profile}>{c.name_realm}</Link> : c.name_realm}
                  </span>
                  <span className="text-muted">
                    {[
                      team ? `${team.name}${guild ? ` (${guild.name})` : ''}` : 'No team',
                      member ? (ROLE_LABEL[member.role] ?? member.role) : 'Not claimed',
                      member?.discord_id ? `Discord ID ${member.discord_id}` : null,
                      c.archived_at || member?.archived_at ? 'Left the roster' : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              );
            })}
          </ul>
          {characters.length === LOOKUP_LIMIT && <MoreNote />}
        </section>
      )}
      {teams.length > 0 && (
        <section aria-labelledby="lookup-teams">
          <h3 id="lookup-teams">Teams</h3>
          <ul className="siteadmin-list">
            {teams.map((t) => (
              <li key={t.id}>
                <span className="siteadmin-name">
                  {t.guilds ? <Link to={`/g/${t.guilds.url_key}/t/${t.slug}`}>{t.name}</Link> : t.name}
                </span>
                <span className="text-muted">
                  {[t.guilds?.name ?? 'No guild', t.archived_at ? 'Archived' : null].filter(Boolean).join(' · ')}
                </span>
                <TeamPlanBox team={t} />
              </li>
            ))}
          </ul>
          {teams.length === LOOKUP_LIMIT && <MoreNote />}
        </section>
      )}
      {guilds.length > 0 && (
        <section aria-labelledby="lookup-guilds">
          <h3 id="lookup-guilds">Guilds</h3>
          <ul className="siteadmin-list">
            {guilds.map((g) => (
              <li key={g.id}>
                <span className="siteadmin-name">
                  <Link to={`/g/${g.url_key}`}>{g.name}</Link>
                </span>
                <span className="text-muted">
                  {[g.realm, g.region?.toUpperCase()].filter(Boolean).join(' · ') || 'No realm recorded'}
                </span>
              </li>
            ))}
          </ul>
          {guilds.length === LOOKUP_LIMIT && <MoreNote />}
        </section>
      )}
    </div>
  );
}

// The team plan (#1935), until billing exists (#1259): what the team gets is
// listed on Loot settings and in the boss lineup's tip.
function TeamPlanBox({ team }: { team: TeamHit }) {
  const { announce } = useStatus();
  const save = useSetTeamPlan();
  return (
    <label className="siteadmin-plan">
      <input
        type="checkbox"
        checked={team.team_plan}
        disabled={save.isPending}
        onChange={(e) => {
          const on = e.target.checked;
          save.mutate(
            { teamId: team.id, on },
            {
              onSuccess: () => announce('success', `${team.name} is ${on ? 'on' : 'off'} the team plan.`),
              onError: (error) => announce('error', `Could not change the team plan: ${errorMessage(error)}`)
            }
          );
        }}
      />{' '}
      Team plan
    </label>
  );
}

function MoreNote() {
  return (
    <p className="text-muted set-note">Showing the first {LOOKUP_LIMIT}. Type more of the name to narrow it down.</p>
  );
}
