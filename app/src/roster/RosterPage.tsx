import { Fragment, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { HelpLink } from '../help/HelpPanel';
import { Link } from 'react-router';
import { charactersOn, useAccess, usePageCan } from '../auth/access';
import { useSession } from '../auth/session';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { useAttendanceShares, useCurrentSeason } from '../profile/useProfile';
import {
  ROLE_LABELS,
  ROLE_ORDER,
  bareNames,
  classColor,
  nameOnlyRows,
  noSpecRows,
  officerStats,
  summarize,
  summaryLine,
  toProjected,
  toRoster,
  type GearRow,
  type NoSpecRow,
  type OfficerStats,
  type Raider,
  type Role,
  type RoleGroup,
  type RosterSummary
} from './roster';
import { specIcon } from './specIcons';
import { CharacterIcon } from '../characters/CharacterIcon';
import { altCountLabel, altsOf, earlierOwners, type SavedCharacter } from '../characters/characters';
import { useEarlierLoot, useTeamAlts } from '../characters/useCharacters';
import { useGeneralSettings, useLootCouncil } from '../settings/useSettings';
import { needsALook, newJoiners } from './lookLines';
import { AccountsLine, QuickClaim } from './AccountsLine';
import { ArchivedRoster } from './ArchivedRoster';
import { NameRowActions } from './NameRowActions';
import { NeedsALook } from './NeedsALook';
import { LeaveTag, leaveByMember } from '../leave/LeaveTag';
import type { Leave } from '../leave/useLeave';
import { useTeamLeave } from '../leave/useLeave';
import { easternToday } from '../lib/dates';
import { ProjectedRoster } from './ProjectedRoster';
import { PlayerSettingsProvider, SettingsRowButton, groupByClass } from './PlayerSettings';
import { useClassSpecs } from '../characters/useMainSwaps';
import { useCreateName, useNames } from './useNames';
import { OwnNameForm } from './OwnNameForm';
import type { NameRow } from './names';
import {
  useAccountLinks,
  useArchivedPlayers,
  useIncomingRoster,
  useRosterGear,
  useRosterOfficerData,
  useRosterPlayers,
  useSetOwnSpec,
  useSignupSeasons,
  useWishlistsStarted,
  useWelcomeBack,
  type AccountLinks,
  type WelcomeBackMark
} from './useRoster';
import './roster.css';
import { SignupButton } from '../signup/SignupButton';

type Filter = Role | 'All';
type Tab = 'current' | 'incoming' | 'archived';

export function RosterPage() {
  const team = useTeam();
  const current = bothQueries(useRosterPlayers(team.id), useRosterGear(team.id));
  const incoming = bothQueries(useIncomingRoster(team.id), useSignupSeasons(team.id));
  const [tab, setTab] = useState<Tab>('current');
  // Archived (#1360 part 3) is an officer tab: it carries why people left.
  const officer = useIsOfficer();
  const archived = useArchivedPlayers(team.id, officer);
  // Trial, backup and Remove on the Projected Roster are officer writes, so
  // a guild officer looking in (#607) reads it as the team does.
  const permissions = usePageCan();
  const canActAsOfficer = !permissions.loading && permissions.can('editRoster');

  // Who is staying on a character they already play reads off the current
  // roster, so the tab waits for it.
  const incomingGroups = incoming.isSuccess && current.isSuccess ? toProjected(incoming.data[0], current.data[0]) : [];
  const hasIncoming = incomingGroups.length > 0;
  const tabs: { id: Tab; label: string }[] = [
    { id: 'current', label: 'Current Roster' },
    ...(hasIncoming
      ? [
          {
            id: 'incoming' as const,
            // Named after the season when exactly one is open (#934); the
            // season-agnostic label otherwise.
            label:
              incoming.data![1].length === 1
                ? `${incoming.data![1][0]!.name} Projected Roster`
                : 'Next Season Projected Roster'
          }
        ]
      : []),
    ...(officer
      ? [{ id: 'archived' as const, label: archived.isSuccess ? `Archived (${archived.data.length})` : 'Archived' }]
      : [])
  ];
  const showing = tabs.some((t) => t.id === tab) ? tab : 'current';
  const hasTabs = tabs.length > 1;

  return (
    <section className="page roster-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Roster</h1>
        {current.isSuccess && (
          <p className="text-muted page-subtitle">
            {summaryLine(summarize(toRoster(...current.data)))} <HelpLink />
          </p>
        )}
        <SignupButton />
      </div>

      {hasTabs && <RosterTabs tabs={tabs} selected={showing} onSelect={setTab} />}

      <div
        id="roster-panel-current"
        role={hasTabs ? 'tabpanel' : undefined}
        aria-labelledby={hasTabs ? 'roster-tab-current' : undefined}
        hidden={showing !== 'current'}
      >
        <DataState query={current} label="the roster">
          {([players, gear]) => <CurrentRoster players={players} gear={gear} />}
        </DataState>
      </div>

      {hasIncoming && (
        <div
          id="roster-panel-incoming"
          role="tabpanel"
          aria-labelledby="roster-tab-incoming"
          hidden={showing !== 'incoming'}
        >
          <ProjectedRoster teamId={team.id} groups={incomingGroups} officer={canActAsOfficer} />
        </div>
      )}

      {officer && (
        <div
          id="roster-panel-archived"
          role="tabpanel"
          aria-labelledby="roster-tab-archived"
          hidden={showing !== 'archived'}
        >
          <DataState query={archived} label="archived raiders">
            {(rows) => <ArchivedRoster teamId={team.id} rows={rows} />}
          </DataState>
        </div>
      )}

      {incoming.isError && (
        <DataState query={incoming} label="next season’s roster">
          {() => null}
        </DataState>
      )}
    </section>
  );
}

// Tabs with arrow-key movement between them (#439).
function RosterTabs({
  tabs,
  selected,
  onSelect
}: {
  tabs: { id: Tab; label: string }[];
  selected: Tab;
  onSelect: (tab: Tab) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onSelect(tabs[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div className="roster-tabs" role="tablist" aria-label="Which roster">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`roster-tab-${t.id}`}
          aria-controls={`roster-panel-${t.id}`}
          aria-selected={selected === t.id}
          tabIndex={selected === t.id ? 0 : -1}
          className="roster-tab"
          onClick={() => onSelect(t.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// Who a roster name opens a profile for: every row for the team's officers,
// a raider's own rows for them, and no one else (Kat, 2026-09-14, #868).
function useProfileLinks(teamId: number): (raider: Raider) => string | null {
  const { user } = useSession();
  const access = useAccess();
  const permissions = usePageCan();
  if (!user || !access.isSuccess || permissions.loading) return () => null;
  const officer = permissions.can('viewOfficerTools');
  const own = new Set(charactersOn(access.data, teamId).map((c) => c.playerId));
  return (raider) =>
    raider.urlCode && (officer || (raider.playerId !== null && own.has(raider.playerId)))
      ? `../p/${raider.urlCode}`
      : null;
}

// Whether the signed-in person is one of this team's officers.
function useIsOfficer(): boolean {
  const { user } = useSession();
  const permissions = usePageCan();
  return !!user && !permissions.loading && permissions.can('viewOfficerTools');
}

type RosterPlayers = Parameters<typeof toRoster>[0];

// Each roster row's alts, for officers (#942 step 5b). A saved character that
// is itself on this roster is not an alt here.
function altsByPlayer(
  players: RosterPlayers,
  personByMember: Map<number, number>,
  characters: SavedCharacter[]
): Map<number, SavedCharacter[]> {
  const byPerson = new Map<number, SavedCharacter[]>();
  for (const c of characters) byPerson.set(c.person_id, [...(byPerson.get(c.person_id) ?? []), c]);
  const onRoster = players.map((p) => p.name_realm);
  const out = new Map<number, SavedCharacter[]>();
  for (const p of players) {
    const person = p.team_member_id != null ? personByMember.get(p.team_member_id) : undefined;
    const alts = person !== undefined ? altsOf(byPerson.get(person) ?? [], onRoster) : [];
    if (alts.length) out.set(p.id, alts);
  }
  return out;
}

function CurrentRoster({ players, gear }: { players: RosterPlayers; gear: GearRow[] }) {
  const team = useTeam();
  const profileLink = useProfileLinks(team.id);
  // Attendance and items awarded, for officers only (Kat, 2026-09-14): shown
  // to everyone they would invite loot and attendance comparisons.
  const officer = useIsOfficer();
  // Bare and claimed Names (#1355): a claimed one overrides a row's display
  // name; a bare one, or a claimed one whose member has no character yet, gets
  // its own row below the role groups rather than fitting into one.
  const namesQuery = useNames(team.id);
  const names = namesQuery.data ?? [];
  const groups = toRoster(players, gear, names);
  const unclaimed = bareNames(names, players);
  const season = useCurrentSeason(team.id);
  // Items include loot on each raider's earlier characters (Kat, 2026-09-15).
  const officerData = bothQueries(
    useRosterOfficerData(team.id, season.isSuccess ? season.data : null, officer),
    useEarlierLoot(team.id, season.isSuccess ? season.data : null, officer)
  );
  // The team's own shares for each mark (#1525).
  const shares = useAttendanceShares(team.id);
  const stats =
    officer && season.isSuccess && officerData.isSuccess && shares.isSuccess
      ? officerStats(
          players,
          officerData.data[0].attendance,
          [...officerData.data[0].loot, ...officerData.data[1].loot],
          season.data,
          earlierOwners(officerData.data[1].pairs),
          shares.data
        )
      : null;
  // The Needs a look box (#1360): trials past the Settings thresholds, and
  // new raiders with no wishlist yet. Officers only.
  const trialRules = useGeneralSettings(team.id);
  // A Loot council team doesn't use wishlists (#1563), so no one is missing one.
  const council = useLootCouncil(team.id);
  const joiners =
    officer && !council && season.isSuccess ? newJoiners(players, season.data.start) : new Map<number, number>();
  const wishlists = useWishlistsStarted([...joiners.keys()], season.isSuccess ? season.data.code : null);
  const lookLines = officer
    ? needsALook(
        groups.flatMap((g) => g.raiders),
        new Map(players.map((p) => [p.id, p.join_date ?? null])),
        // Trials wait for the thresholds rather than guess at them.
        trialRules.isSuccess ? stats : null,
        { weeks: trialRules.data?.trialWeeks ?? 4, attend: trialRules.data?.trialAttend ?? 75 },
        joiners,
        wishlists.data ?? null
      )
    : [];
  // Alt rows start hidden (Kat, 2026-09-15), and nobody but officers reads them.
  const teamAlts = useTeamAlts(team.id, officer);
  const [showAlts, setShowAlts] = useState(false);
  const alts =
    officer && teamAlts.isSuccess
      ? altsByPlayer(players, teamAlts.data.personByMember, teamAlts.data.characters)
      : null;
  // Which memberships the viewer can tell are current: every one on the team
  // for its officers, their own for anyone else, so a departed member's Name
  // never shows as if they were still here.
  const { user } = useSession();
  const access = useAccess();
  const ownMember =
    user && access.isSuccess ? access.data.teams.find((t) => t.teamId === team.id)?.teamMemberId : undefined;
  const current = officer
    ? teamAlts.isSuccess
      ? teamAlts.data.currentMembers
      : null
    : ownMember !== undefined
      ? new Set([ownMember])
      : null;
  // The accounts line under each member (#1360 part 4): only whoever can
  // edit the roster, the one check team_member_accounts() answers (#1484;
  // fresh review on PR #1863: any other officer tool met "Not authorized").
  const pageCan = usePageCan();
  const seesAccounts = !!user && !pageCan.loading && pageCan.can('editRoster');
  const accountLinks = useAccountLinks(team.id, seesAccounts);
  // The watch-closely note on someone let back in (#1500), the same audience.
  const welcomeBack = useWelcomeBack(team.id, seesAccounts);
  // Who is on leave (#1860), beside the raider for officers.
  // Read by the same people who may change it: the attendance permission (fresh review, PR #1987).
  const teamLeave = useTeamLeave(team.id, !!user && !pageCan.loading && pageCan.can('manageAttendance'));
  const leaves = teamLeave.isSuccess ? leaveByMember(teamLeave.data, easternToday()) : null;
  // Quick Claim is for someone who holds no Name on the team yet; signed out,
  // that is unknown, and the link starts sign-in.
  const holdsName = ownMember !== undefined && names.some((n) => n.team_member_id === ownMember);
  const nameRows = [...unclaimed, ...nameOnlyRows(names, players, current)].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  // Characters with no spec yet (#1724), with the Name-only rows below the groups.
  const noSpec = noSpecRows(players, names);
  const [filter, setFilter] = useState<Filter>('All');
  const summary = summarize(groups);
  const shown = filter === 'All' ? groups : groups.filter((g) => g.role === filter);
  // Name-only rows have no role, so a role tab (Tanks/Healers/...) has nothing
  // to show them under; they only fold into the unfiltered Everyone view.
  const shownNameRows = filter === 'All' ? nameRows : [];
  const shownNoSpec = filter === 'All' ? noSpec : [];

  // Player settings (#1360) steps through the rows in the order they show.
  const settingsOrder = [
    ...shown.flatMap((g) =>
      g.raiders.flatMap((r) => (r.playerId !== null ? [{ playerId: r.playerId, name: r.name }] : []))
    ),
    ...shownNoSpec.map((r) => ({ playerId: r.playerId, name: r.name }))
  ];

  // The filter sits above both columns, so the summary panel starts level with
  // the table rather than with the filter (Kat, 2026-09-14).
  const page = (
    <div className="roster-current">
      {/* Everything waiting on an officer (#1360), main swaps (#631) included. */}
      {officer && <NeedsALook teamId={team.id} lines={lookLines} />}
      {namesQuery.isError && (
        <DataState query={namesQuery} label="the team's Names">
          {() => null}
        </DataState>
      )}
      {/* Bare Names (#1355): officers add one ahead of a raider having an
          account, optionally with a role guess so it sits under that tab. */}
      {officer && <CreateNameForm teamId={team.id} />}
      {/* On the team with no Member of their own (#1355): claim theirs from the
          list, or make one rather than wait for an officer. */}
      {ownMember !== undefined && namesQuery.isSuccess && !holdsName && <OwnNameForm teamId={team.id} />}
      {groups.length === 0 && nameRows.length === 0 && noSpec.length === 0 ? (
        <div className="card placeholder">
          <p>No one is on this team’s roster yet.</p>
        </div>
      ) : (
        <>
          <div className="role-filter" role="group" aria-label="Show role">
            {(['All', ...ROLE_ORDER] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                className="role-filter-option"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === 'All' ? 'Everyone' : ROLE_LABELS[f]}
              </button>
            ))}
          </div>
          {officer && (
            <div className="alts-toggle">
              <div className="role-filter" role="group" aria-label="Alts">
                <button
                  type="button"
                  className="role-filter-option"
                  aria-pressed={showAlts}
                  onClick={() => setShowAlts(true)}
                >
                  Show alts
                </button>
                <button
                  type="button"
                  className="role-filter-option"
                  aria-pressed={!showAlts}
                  onClick={() => setShowAlts(false)}
                >
                  Hide alts
                </button>
              </div>
              <span>Only officers see this switch and the rows under a raider.</span>
            </div>
          )}
          {officer && officerData.isError && (
            <DataState query={officerData} label="attendance and items">
              {() => null}
            </DataState>
          )}
          {seesAccounts && accountLinks.isError && (
            <DataState query={accountLinks} label="connected accounts">
              {() => null}
            </DataState>
          )}
          {officer && teamAlts.isError && (
            <DataState query={teamAlts} label="alts">
              {() => null}
            </DataState>
          )}
          <div className="roster-layout">
            <div className="roster-main">
              <RosterTable
                groups={shown}
                caption="Current roster"
                details
                profileLink={profileLink}
                stats={stats}
                alts={alts}
                showAlts={showAlts}
                teamId={team.id}
                officer={officer}
                nameRows={shownNameRows}
                noSpecRows={shownNoSpec}
                accounts={accountLinks.data ?? null}
                watchNotes={welcomeBack.data ?? null}
                leaves={leaves}
                quickClaim={!holdsName}
                ownMember={ownMember}
              />
            </div>
            <RosterSummaryPanel summary={summary} />
          </div>
        </>
      )}
    </div>
  );
  return officer ? (
    <PlayerSettingsProvider teamId={team.id} order={settingsOrder}>
      {page}
    </PlayerSettingsProvider>
  ) : (
    page
  );
}

// Officer: a bare Name, with an optional raid role guess so it can sit under
// that tab before it has a character (#1355).
function CreateNameForm({ teamId }: { teamId: number }) {
  const id = useId();
  const [label, setLabel] = useState('');
  const [role, setRole] = useState('');
  const create = useCreateName(teamId);
  const { announce } = useStatus();
  // Back in the field after a save: the button it was pressed from is disabled
  // again once the field clears.
  const inputRef = useRef<HTMLInputElement>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    create.mutate(
      { label: trimmed, role: role || null },
      {
        onSuccess: () => {
          announce('success', `${trimmed} added.`);
          setLabel('');
          setRole('');
          inputRef.current?.focus();
        }
      }
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="create-name-form">
      <div className="field">
        <label className="field-label" htmlFor={`${id}-label`}>
          Add a Member
        </label>
        <input
          id={`${id}-label`}
          ref={inputRef}
          className="input"
          type="text"
          placeholder="Raider's display name"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-role`}>
          Role
        </label>
        <select id={`${id}-role`} className="input" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Not sure yet</option>
          {ROLE_ORDER.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      {create.isError && (
        <p className="form-error" role="alert">
          That did not save: {create.error.message}
        </p>
      )}
      <button type="submit" className="button" disabled={create.isPending || !label.trim()}>
        {create.isPending ? 'Adding…' : 'Add Member'}
      </button>
    </form>
  );
}

const NO_IDS = new Set<number>();

function RosterTable({
  groups,
  caption,
  details,
  profileLink = () => null,
  stats = null,
  alts = null,
  showAlts = false,
  teamId,
  officer = false,
  nameRows = [],
  noSpecRows = [],
  accounts = null,
  watchNotes = null,
  leaves = null,
  quickClaim = false,
  ownMember
}: {
  groups: RoleGroup[];
  caption: string;
  details: boolean;
  profileLink?: (raider: Raider) => string | null;
  stats?: Map<number, OfficerStats> | null;
  // Officers only: each row's alts, and whether their rows are showing.
  alts?: Map<number, SavedCharacter[]> | null;
  showAlts?: boolean;
  // Names with no character or role of their own (#1355), bare or claimed --
  // shown as an extra group below the role groups. Needs teamId/officer for
  // the row actions; the incoming-roster table (no Names) never passes these.
  teamId?: number | undefined;
  officer?: boolean;
  nameRows?: NameRow[];
  // Characters with no spec yet (#1724), listed with the Name-only rows.
  noSpecRows?: NoSpecRow[];
  // Officers: each member's connected accounts (#1360 part 4).
  accounts?: Map<number, AccountLinks> | null;
  // Officers: who the guild let back in with a note to watch (#1500).
  watchNotes?: Map<number, WelcomeBackMark> | null;
  leaves?: Map<number, Leave> | null;
  // Whether unclaimed rows offer Claim under the name.
  quickClaim?: boolean;
  // The signed-in person's membership on this team, for "+ Add" (#1464).
  ownMember?: number | undefined;
}) {
  const columns = details ? (stats ? 6 : 4) : 1;
  // Raiders whose "2 alts" an officer pressed (#2079): their alts show while
  // Hide alts is on, or hide while Show alts is on. Flipping the switch
  // clears them, by remembering which switch setting they were picked under.
  const [picked, setPicked] = useState({ under: showAlts, ids: new Set<number>() });
  const pickedIds = picked.under === showAlts ? picked.ids : NO_IDS;
  const toggleAlts = (playerId: number) => {
    const ids = new Set(pickedIds);
    if (!ids.delete(playerId)) ids.add(playerId);
    setPicked({ under: showAlts, ids });
  };
  return (
    // Focusable, so the table can be scrolled from the keyboard when it is wider
    // than the screen (axe: scrollable-region-focusable).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="card roster-table-wrap" tabIndex={0} role="region" aria-label={caption}>
      <table className="roster-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Raider</th>
            {details && (
              <>
                <th scope="col" className="col-num">
                  Item level
                </th>
                <th scope="col">Tier</th>
                {stats && (
                  <>
                    <th scope="col" className="col-num">
                      Attendance
                    </th>
                    <th scope="col" className="col-num">
                      <abbr title="Items awarded this season">Items</abbr>
                    </th>
                  </>
                )}
                <th scope="col">
                  <span className="visually-hidden">Status</span>
                </th>
              </>
            )}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.role}>
            <tr className="role-row">
              <th scope="rowgroup" colSpan={columns}>
                <span className="role-name">{group.label}</span>{' '}
                <span className="role-count num">{group.raiders.length}</span>
              </th>
            </tr>
            {group.raiders.map((raider) => {
              const raiderAlts = raider.playerId !== null ? (alts?.get(raider.playerId) ?? []) : [];
              const altsOpen = raider.playerId !== null && showAlts !== pickedIds.has(raider.playerId);
              return (
                <Fragment key={raider.key}>
                  <RosterRow
                    raider={raider}
                    details={details}
                    href={profileLink(raider)}
                    stats={stats ? (raider.playerId !== null ? (stats.get(raider.playerId) ?? null) : null) : undefined}
                    altCount={raiderAlts.length}
                    altsOpen={altsOpen}
                    onToggleAlts={raider.playerId !== null ? () => toggleAlts(raider.playerId!) : undefined}
                    teamId={teamId}
                    officer={officer}
                    links={raider.teamMemberId != null ? (accounts?.get(raider.teamMemberId) ?? null) : null}
                    watchNote={
                      raider.teamMemberId != null ? (watchNotes?.get(raider.teamMemberId)?.watch_note ?? null) : null
                    }
                    quickClaim={quickClaim}
                    leave={raider.teamMemberId != null ? (leaves?.get(raider.teamMemberId) ?? null) : null}
                  />
                  {altsOpen &&
                    raiderAlts.map((alt) => (
                      <AltRow key={`alt-${alt.id}`} alt={alt} of={raider.name} withStats={stats !== null} />
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        ))}
        {(nameRows.length > 0 || noSpecRows.length > 0) && teamId !== undefined && (
          <tbody>
            {noSpecRows.map((r) => (
              <NoSpecRowView
                key={`nospec-${r.playerId}`}
                teamId={teamId}
                officer={officer}
                row={r}
                details={details}
                withStats={stats !== null}
                links={r.teamMemberId !== null ? (accounts?.get(r.teamMemberId) ?? null) : null}
                own={r.teamMemberId !== null && r.teamMemberId === ownMember}
              />
            ))}
            {nameRows.map((n) => (
              <NameOnlyRow
                key={`name-${n.id}`}
                teamId={teamId}
                officer={officer}
                name={n}
                details={details}
                withStats={stats !== null}
                links={n.team_member_id !== null ? (accounts?.get(n.team_member_id) ?? null) : null}
                quickClaim={quickClaim}
                ownMember={ownMember}
              />
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}

function RosterRow({
  raider,
  details,
  href,
  stats,
  altCount = 0,
  altsOpen = false,
  onToggleAlts,
  teamId,
  officer = false,
  links = null,
  watchNote = null,
  quickClaim = false,
  leave = null
}: {
  raider: Raider;
  details: boolean;
  href: string | null;
  // Officers only: how many alts the raider listed.
  altCount?: number;
  // Whether those alts' rows show, and the "2 alts" button that flips it (#2079).
  altsOpen?: boolean;
  onToggleAlts?: (() => void) | undefined;
  // Undefined when the columns are not shown; null for a row with no numbers.
  stats?: OfficerStats | null | undefined;
  // For this row's claimed-Name actions (#1355); undefined on the
  // incoming-roster table, which carries no Names.
  teamId?: number | undefined;
  officer?: boolean;
  links?: AccountLinks | null;
  watchNote?: string | null;
  // A bare Name with a role guess sits in a role group (#1355) and gets
  // Claim under it like any other unclaimed Member.
  quickClaim?: boolean;
  // This raider's leave, running or coming (#1860); officers only.
  leave?: Leave | null;
}) {
  const icon = specIcon(raider.className, raider.spec);
  const claimable = quickClaim && teamId !== undefined && raider.nameId != null && raider.teamMemberId == null;
  return (
    <tr>
      {/* A row with Claim under it is named by the label alone, as an
          unclaimed row is. */}
      <th scope="row" className="raider-cell" aria-label={claimable ? raider.name : undefined}>
        {/* Decorative: the spec is written out below the name. */}
        {icon && <img className="spec-icon" src={icon} alt="" width={20} height={20} loading="lazy" />}
        {href ? (
          <Link to={href} relative="path" className="raider-name" style={{ color: classColor(raider.className) }}>
            {raider.name}
          </Link>
        ) : (
          <span className="raider-name" style={{ color: classColor(raider.className) }}>
            {raider.name}
          </span>
        )}
        {raider.character && <span className="raider-character">{raider.character}</span>}
        {altCount > 0 &&
          (onToggleAlts ? (
            <button type="button" className="alt-count" aria-expanded={altsOpen} onClick={onToggleAlts}>
              {altCountLabel(altCount)}
              <span className="visually-hidden"> of {raider.name}</span>
            </button>
          ) : (
            <span className="alt-count">{altCountLabel(altCount)}</span>
          ))}
        {/* A bare Name with only a role guess has no class/spec yet (#1355). */}
        {(raider.spec || raider.className) && (
          <span className="raider-spec">
            {raider.spec} {raider.className}
          </span>
        )}
        {watchNote && <span className="watch-note">Watch closely: {watchNote}</span>}
        {links && <AccountsLine links={links} />}
        {claimable && <QuickClaim teamId={teamId} nameId={raider.nameId!} label={raider.name} />}
      </th>
      {details && (
        <>
          <td className="col-num num">
            {raider.itemLevel === null ? (
              <span className="text-dim" title="No gear synced from Blizzard yet">
                <span aria-hidden="true">–</span>
                <span className="visually-hidden">Not synced</span>
              </span>
            ) : (
              raider.itemLevel.toFixed(1)
            )}
          </td>
          <td>
            <TierPieces count={raider.tierPieces} />
          </td>
          {stats !== undefined && (
            <>
              <td className="col-num num roster-attendance">{stats ? `${stats.attendancePct.toFixed(1)}%` : '–'}</td>
              <td className="col-num num roster-items">{stats ? stats.items : '–'}</td>
            </>
          )}
          <td className="status-cell">
            <div className="status-line">
              {raider.statuses.map((s) => (
                <span key={s} className={`status-tag status-${s.toLowerCase()}`}>
                  {s}
                </span>
              ))}
              {leave && <LeaveTag leave={leave} />}
              <span className="row-actions" data-officer={officer || undefined}>
                {/* The menu is on any row with a Name, and for officers on any
                    row with a membership, so Archive Member never needs a Name. */}
                {teamId !== undefined && (raider.nameId != null || (officer && raider.teamMemberId != null)) && (
                  <NameRowActions
                    teamId={teamId}
                    officer={officer}
                    nameId={raider.nameId ?? null}
                    label={raider.name}
                    role={raider.role}
                    teamMemberId={raider.teamMemberId ?? null}
                    hasCharacter={raider.playerId !== null}
                  />
                )}
                {/* Officers: one click to this player's settings, never buried in
                    the menu, always the row's rightmost button (Kat, 2026-10-07
                    and #2046). */}
                {officer && raider.playerId !== null && (
                  <SettingsRowButton playerId={raider.playerId} name={raider.name} />
                )}
              </span>
            </div>
          </td>
        </>
      )}
    </tr>
  );
}

// A Name with no character (#1355), so no gear, tier or attendance: a bare
// one, with Claim for anyone signed in, or a claimed one whose member has no
// character yet, tagged as Kat's decision on #1355 asks. Officer actions on
// both.
function NameOnlyRow({
  teamId,
  officer,
  name,
  details,
  withStats,
  links,
  quickClaim,
  ownMember
}: {
  teamId: number;
  officer: boolean;
  name: NameRow;
  details: boolean;
  withStats: boolean;
  links: AccountLinks | null;
  quickClaim: boolean;
  ownMember?: number | undefined;
}) {
  const claimed = name.team_member_id !== null;
  const none = (
    <>
      <span aria-hidden="true">–</span>
      <span className="visually-hidden">{claimed ? 'No character yet' : 'Not yet claimed'}</span>
    </>
  );
  return (
    <tr className={claimed ? 'name-only-row' : 'unclaimed-row'}>
      {/* Named by the label alone: the Claim and accounts under it are
          controls and details, not what the row is called. */}
      <th scope="row" className="raider-cell" aria-label={name.label}>
        <span className="raider-name">{name.label}</span>
        {links && <AccountsLine links={links} />}
        {!claimed && quickClaim && <QuickClaim teamId={teamId} nameId={name.id} label={name.label} />}
      </th>
      {details && (
        <>
          <td className="col-num text-dim">{none}</td>
          <td className="text-dim">{none}</td>
          {withStats && (
            <>
              <td className="col-num text-dim">{none}</td>
              <td className="col-num text-dim">{none}</td>
            </>
          )}
          <td className="status-cell">
            <div className="status-line">
              {claimed && <span className="status-tag">No characters yet</span>}
              <span className="row-actions" data-officer={officer || undefined}>
                <NameRowActions
                  teamId={teamId}
                  officer={officer}
                  nameId={name.id}
                  label={name.label}
                  role={name.role}
                  teamMemberId={name.team_member_id}
                  canAdd={claimed && name.team_member_id === ownMember}
                />
              </span>
            </div>
          </td>
        </>
      )}
    </tr>
  );
}

// A character on the roster with no spec yet (#1724), so no role group and
// nothing synced: named, tagged "No spec yet" with the character, so the
// raider sees they're on. Officers set the spec in Player settings; the
// raider picks it on their own row, once.
function NoSpecRowView({
  teamId,
  officer,
  row,
  details,
  withStats,
  links,
  own
}: {
  teamId: number;
  officer: boolean;
  row: NoSpecRow;
  details: boolean;
  withStats: boolean;
  links: AccountLinks | null;
  own: boolean;
}) {
  const none = (
    <>
      <span aria-hidden="true">–</span>
      <span className="visually-hidden">None</span>
    </>
  );
  return (
    <tr className="name-only-row">
      <th scope="row" className="raider-cell" aria-label={row.name}>
        <span className="raider-name">{row.name}</span>
        {row.character !== row.name && <span className="raider-character">{row.character}</span>}
        {links && <AccountsLine links={links} />}
        {own && !officer && <OwnSpecPicker teamId={teamId} playerId={row.playerId} name={row.character} />}
      </th>
      {details && (
        <>
          <td className="col-num text-dim">{none}</td>
          <td className="text-dim">{none}</td>
          {withStats && (
            <>
              <td className="col-num text-dim">{none}</td>
              <td className="col-num text-dim">{none}</td>
            </>
          )}
          <td className="status-cell">
            <div className="status-line">
              <span className="status-tag">No spec yet</span>
              <span className="row-actions" data-officer={officer || undefined}>
                {(row.nameId != null || (officer && row.teamMemberId != null)) && (
                  <NameRowActions
                    teamId={teamId}
                    officer={officer}
                    nameId={row.nameId}
                    label={row.name}
                    role={NO_ROLE_GUESS}
                    teamMemberId={row.teamMemberId}
                    hasCharacter
                  />
                )}
                {officer && <SettingsRowButton playerId={row.playerId} name={row.name} />}
              </span>
            </div>
          </td>
        </>
      )}
    </tr>
  );
}

// A claimed Member's role guess no longer counts (#1355), so a no-spec row has none.
const NO_ROLE_GUESS: string | null = null;

// The raider's own spec, picked once (#1724). After it saves the character
// moves into its role group and this is gone.
function OwnSpecPicker({ teamId, playerId, name }: { teamId: number; playerId: number; name: string }) {
  const id = useId();
  const specs = useClassSpecs();
  const save = useSetOwnSpec(teamId);
  const { announce } = useStatus();
  const { game } = useTeam();
  const classes = specs.isSuccess ? groupByClass(specs.data, game) : [];
  return (
    <div className="field own-spec-picker">
      <label className="field-label" htmlFor={`${id}-spec`}>
        Pick {name}’s spec
      </label>
      <select
        id={`${id}-spec`}
        className="input"
        value=""
        disabled={!specs.isSuccess || save.isPending}
        onChange={(e) => {
          const to = Number(e.target.value);
          const picked = specs.data?.find((s) => s.id === to);
          if (!picked) return;
          save.mutate(
            { playerId, classSpecId: to },
            { onSuccess: () => announce('success', `${name} is now ${picked.spec} ${picked.class}.`) }
          );
        }}
      >
        <option value="">Choose a spec</option>
        {classes.map(([cls, list]) => (
          <optgroup key={cls} label={cls}>
            {list.map((s) => (
              <option key={s.id} value={s.id}>
                {s.spec} {s.class}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="field-hint">You can set this once. After that, an officer changes it.</p>
      {save.isError && (
        <p className="form-error" role="alert">
          That did not save: {save.error.message}
        </p>
      )}
    </div>
  );
}

// An alt under its raider, for officers. No tier, attendance or items: alts
// earn none of them (#942).
function AltRow({ alt, of, withStats }: { alt: SavedCharacter; of: string; withStats: boolean }) {
  const none = (
    <>
      <span aria-hidden="true">–</span>
      <span className="visually-hidden">None</span>
    </>
  );
  return (
    <tr className="alt-row">
      <th scope="row" className="raider-cell">
        <CharacterIcon className={alt.class_name} spec={alt.spec_name} size={20} />
        <span className="raider-name" style={{ color: alt.class_name ? classColor(alt.class_name) : undefined }}>
          {alt.name}
        </span>
        <span className="visually-hidden">, alt of {of}</span>
        <span className="raider-spec">{[alt.spec_name, alt.realm].filter(Boolean).join(' · ')}</span>
      </th>
      <td className="col-num num text-muted">{alt.item_level ?? none}</td>
      <td className="text-dim">{none}</td>
      {withStats && (
        <>
          <td className="col-num text-dim">{none}</td>
          <td className="col-num text-dim">{none}</td>
        </>
      )}
      <td className="status-cell">
        <span className="status-tag">Alt</span>
      </td>
    </tr>
  );
}

// Pips for the look, the number for everyone (#442: never color alone).
function TierPieces({ count }: { count: number | null }) {
  if (count === null) {
    return (
      <span className="text-dim">
        <span aria-hidden="true">–</span>
        <span className="visually-hidden">Not synced</span>
      </span>
    );
  }
  return (
    <span className="tier">
      <span className="tier-pips" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i < count ? 'tier-pip on' : 'tier-pip'} />
        ))}
      </span>
      <span className="num tier-count">{count}/5</span>
    </span>
  );
}

function RosterSummaryPanel({ summary }: { summary: RosterSummary }) {
  const compositionId = useId();
  const itemLevelId = useId();
  const armorId = useId();
  return (
    <aside className="roster-side" aria-label="Roster summary">
      <section className="card side-card" aria-labelledby={compositionId}>
        <h2 id={compositionId} className="side-title">
          Composition
        </h2>
        <dl className="side-list">
          {summary.roles.map((r) => (
            <div key={r.role}>
              <dt>{r.label}</dt>
              <dd className="num">{r.count}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card side-card" aria-labelledby={itemLevelId}>
        <h2 id={itemLevelId} className="side-title">
          Item level
        </h2>
        {summary.averageItemLevel === null ? (
          <p className="text-muted side-note">No gear synced yet.</p>
        ) : (
          <dl className="side-list">
            <div>
              <dt>Average</dt>
              <dd className="num">{summary.averageItemLevel.toFixed(1)}</dd>
            </div>
            {summary.lowest && (
              <div>
                <dt>Lowest, {summary.lowest.name}</dt>
                <dd className="num">{summary.lowest.itemLevel.toFixed(1)}</dd>
              </div>
            )}
            {summary.withoutGear > 0 && (
              <div>
                <dt>Not synced</dt>
                <dd className="num">{summary.withoutGear}</dd>
              </div>
            )}
          </dl>
        )}
      </section>
      <section className="card side-card" aria-labelledby={armorId}>
        <h2 id={armorId} className="side-title">
          Armor types
        </h2>
        <dl className="side-list">
          {summary.armor.map((a) => (
            <div key={a.type}>
              <dt>{a.type}</dt>
              <dd className="num">{a.count}</dd>
            </div>
          ))}
        </dl>
      </section>
    </aside>
  );
}
