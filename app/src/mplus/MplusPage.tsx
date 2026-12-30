import { useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { charactersOn, useAccess, usePageCan } from '../auth/access';
import { DiscordAccountNote } from '../auth/DiscordAccountNote';
import { DISCORD, useSession } from '../auth/session';
import { useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { localTimeZoneNote } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { classColor, type PlayerRow } from '../roster/roster';
import { useRosterPlayers } from '../roster/useRoster';
import {
  ARMORS,
  MAX_NEEDED,
  ROLES,
  GROUP_SIZE,
  armorOf,
  averageItemLevel,
  instantOfLocal,
  keyLabel,
  memberCount,
  neededLabel,
  placesOpen,
  roleOfSpec,
  usualPlaces,
  whenLabel,
  REMIND_DEFAULT,
  REMIND_MINUTES,
  remindLabel,
  type Armor,
  type GroupRow,
  type MemberRow,
  type MplusRole
} from './mplus';
import {
  useAddMember,
  useAnswerRequest,
  useAskToJoin,
  useCheckDm,
  useDeleteGroup,
  useDmState,
  useDungeonNames,
  useGroupGear,
  useMplusGroups,
  useRemoveMember,
  useSeasonDungeons,
  useSetReminder,
  useStartGroup,
  type Dungeon
} from './useMplus';
import '../reports/reports.css';
import { useTeamFeatures } from '../settings/features';
import './mplus.css';

// M+ Groups (#1529), under Calendar: a raider starts a Mythic+ group or asks
// to join one, and the leader answers. Times show in the viewer's own zone.

const useCalendarRoot = () => useLocation().pathname.replace(/\/calendar(\/mplus)?\/?$/, '/calendar');

// The Calendar's two views, as links so each has its own address.
// No tabs for a team with M+ switched off (#2021): Raid nights is all there is.
export function CalendarTabs({ current }: { current: 'nights' | 'mplus' }) {
  const root = useCalendarRoot();
  const team = useTeam();
  if (useTeamFeatures(team.id).data?.mplus === false) return null;
  return (
    <nav className="report-tabs" aria-label="Calendar views">
      <Link to={root} aria-current={current === 'nights' ? 'page' : undefined}>
        Raid nights
      </Link>
      <Link to={`${root}/mplus`} aria-current={current === 'mplus' ? 'page' : undefined}>
        M+ groups
      </Link>
    </nav>
  );
}

const nameOf = (p: PlayerRow | undefined) => (p ? (p.nickname || p.name_realm.split('-')[0]!).trim() : 'Someone');
const specLine = (p: PlayerRow | undefined) =>
  p?.classes_specs ? `${p.classes_specs.spec} ${p.classes_specs.class}` : '';

export function MplusPage() {
  const team = useTeam();
  const { user } = useSession();
  const access = useAccess();
  const permissions = usePageCan();
  const roster = useRosterPlayers(team.id);
  const groups = useMplusGroups(team.id);
  const dungeons = useSeasonDungeons();
  const names = useDungeonNames();
  const [starting, setStarting] = useState(false);

  const mine = charactersOn(access.data, team.id);
  const page = bothQueries(bothQueries(roster, groups), bothQueries(dungeons, names));

  return (
    <section className="page mplus-page" aria-labelledby="page-title">
      <div className="calendar-head">
        <div className="page-header">
          <h1 id="page-title">Calendar</h1>
          <p className="text-muted page-subtitle">
            Mythic+ groups your team is putting together. {localTimeZoneNote()}
          </p>
        </div>
      </div>
      <CalendarTabs current="mplus" />
      {!user && <p className="calendar-note">Sign in to start a group or ask to join one.</p>}
      {user && access.isSuccess && mine.length === 0 && (
        <p className="calendar-note">You need a character on this team to start a group or ask to join one.</p>
      )}
      {mine.length > 0 && (
        <div className="mplus-actions">
          <button type="button" className="button button-primary" onClick={() => setStarting(true)}>
            Start a group
          </button>
        </div>
      )}
      <DataState query={page} label="the M+ groups">
        {([[players, found], [, dungeonNames]]) => (
          <GroupList
            players={players}
            groups={found.groups}
            members={found.members}
            dungeonNames={dungeonNames}
            myIds={mine.map((c) => c.playerId)}
            mayDeleteAny={permissions.can('editSchedule')}
            signedIn={!!user}
          />
        )}
      </DataState>
      {starting && roster.data && (
        <StartDialog
          players={roster.data.filter((p) => mine.some((c) => c.playerId === p.id))}
          dungeons={dungeons.data ?? []}
          onClose={() => setStarting(false)}
        />
      )}
    </section>
  );
}

function GroupList({
  players,
  groups,
  members,
  dungeonNames,
  myIds,
  mayDeleteAny,
  signedIn
}: {
  players: PlayerRow[];
  groups: GroupRow[];
  members: MemberRow[];
  dungeonNames: Map<number, string>;
  myIds: number[];
  mayDeleteAny: boolean;
  signedIn: boolean;
}) {
  const team = useTeam();
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const gear = useGroupGear(team.id, [...new Set(members.map((m) => m.player_id))]);
  const itemLevel = (playerId: number) =>
    averageItemLevel((gear.data ?? []).filter((g) => g.player_id === playerId).map((g) => g.item_level));

  if (!groups.length) {
    return <p className="calendar-note">No M+ groups yet. Start one and your team can ask to join.</p>;
  }
  return (
    <ul className="mplus-list" aria-label="Upcoming M+ groups">
      {groups.map((g) => (
        <li key={g.id} id={`group-${g.id}`}>
          <GroupCard
            group={g}
            members={members.filter((m) => m.group_id === g.id)}
            byId={byId}
            dungeonNames={dungeonNames}
            myIds={myIds}
            mayDeleteAny={mayDeleteAny}
            signedIn={signedIn}
            itemLevel={itemLevel}
          />
        </li>
      ))}
    </ul>
  );
}

function Who({ player, role }: { player: PlayerRow | undefined; role?: MplusRole }) {
  const armor = armorOf(player);
  return (
    <span className="mplus-who">
      <b style={player?.classes_specs ? { color: classColor(player.classes_specs.class) } : undefined}>
        {nameOf(player)}
      </b>{' '}
      <span className="text-muted">{[specLine(player), role, armor].filter(Boolean).join(' · ')}</span>
    </span>
  );
}

function GroupCard({
  group,
  members,
  byId,
  dungeonNames,
  myIds,
  mayDeleteAny,
  signedIn,
  itemLevel
}: {
  group: GroupRow;
  members: MemberRow[];
  byId: Map<number, PlayerRow>;
  dungeonNames: Map<number, string>;
  myIds: number[];
  mayDeleteAny: boolean;
  signedIn: boolean;
  itemLevel: (playerId: number) => number | null;
}) {
  const team = useTeam();
  const { announce } = useStatus();
  const answer = useAnswerRequest(team.id);
  const remove = useRemoveMember(team.id);
  const del = useDeleteGroup(team.id);
  const saveReminder = useSetReminder(team.id);
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const leader = byId.get(group.leader_player_id);
  const isLeader = myIds.includes(group.leader_player_id);
  const inGroup = members.filter((m) => m.status === 'member');
  const waiting = members.filter((m) => m.status === 'requested');
  const open = placesOpen(group, members);
  const wanted = neededLabel(open);
  const full = memberCount(members) >= GROUP_SIZE;
  const myRows = members.filter((m) => myIds.includes(m.player_id));
  const iAmIn = myRows.some((m) => m.status === 'member');
  const canAsk = signedIn && myIds.length > 0 && !full && !iAmIn;

  const fail = (error: Error) => announce('error', error.message);
  const onAnswer = (playerId: number, accept: boolean) =>
    answer.mutate(
      { groupId: group.id, playerId, accept },
      { onSuccess: () => announce('success', accept ? 'Accepted.' : 'Declined.'), onError: fail }
    );
  const onRemove = (playerId: number, message: string) =>
    remove.mutate({ groupId: group.id, playerId }, { onSuccess: () => announce('success', message), onError: fail });
  const busy = answer.isPending || remove.isPending || del.isPending;

  return (
    <article className="mplus-card" aria-labelledby={`group-${group.id}-title`}>
      <header className="mplus-head">
        <h2 id={`group-${group.id}-title`}>{whenLabel(group.starts_at)}</h2>
        <p className="mplus-line">
          <b>{group.dungeon_id ? (dungeonNames.get(group.dungeon_id) ?? 'A dungeon') : 'Any dungeon'}</b>
          {' · '}
          {keyLabel(group)}
          {group.armor_type ? ` · ${group.armor_type} preferred` : ''}
        </p>
        <p className="mplus-line text-muted">
          Led by {nameOf(leader)} · <span className="num">{memberCount(members)}</span> of {GROUP_SIZE}
          {wanted ? ` · needs ${wanted}` : full ? ' · full' : ''}
        </p>
        {group.note && <p className="mplus-note">{group.note}</p>}
      </header>

      <ul className="mplus-members" aria-label="Who is in this group">
        {inGroup.map((m) => (
          <li key={m.player_id}>
            <Who player={byId.get(m.player_id)} role={m.role} />
            {m.player_id === group.leader_player_id && <span className="text-dim"> · leader</span>}
            {isLeader && m.player_id !== group.leader_player_id && (
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => onRemove(m.player_id, `Removed ${nameOf(byId.get(m.player_id))}.`)}
              >
                Remove
              </button>
            )}
            {!isLeader && m.player_id !== group.leader_player_id && myIds.includes(m.player_id) && (
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => onRemove(m.player_id, 'You left.')}
              >
                Leave
              </button>
            )}
          </li>
        ))}
      </ul>

      {isLeader && waiting.length > 0 && (
        <div className="mplus-requests">
          <h3 className="eyebrow">Asked to join</h3>
          <ul>
            {waiting.map((m) => {
              const p = byId.get(m.player_id);
              const ilvl = itemLevel(m.player_id);
              return (
                <li key={m.player_id}>
                  <Who player={p} role={m.role} />
                  {ilvl != null && <span className="text-muted num"> · item level {ilvl}</span>}
                  <span className="mplus-request-actions">
                    <button
                      type="button"
                      className="button"
                      disabled={busy || full}
                      onClick={() => onAnswer(m.player_id, true)}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="button"
                      disabled={busy}
                      onClick={() => onAnswer(m.player_id, false)}
                    >
                      Decline
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {full && <p className="text-muted">The group is full, so nobody else can be accepted.</p>}
        </div>
      )}

      {myRows
        .filter((m) => m.status !== 'member' && !(isLeader && m.player_id === group.leader_player_id))
        .map((m) => (
          <p key={m.player_id} className="mplus-mine">
            {m.status === 'requested' ? (
              <>
                You asked to join with <b>{nameOf(byId.get(m.player_id))}</b> as {m.role}. Waiting for {nameOf(leader)}.{' '}
                <button
                  type="button"
                  className="link-button"
                  disabled={busy}
                  onClick={() => onRemove(m.player_id, 'Request withdrawn.')}
                >
                  Withdraw
                </button>
              </>
            ) : (
              <>
                {nameOf(leader)} declined {nameOf(byId.get(m.player_id))}.
              </>
            )}
          </p>
        ))}

      {myRows
        .filter((m) => m.status !== 'declined')
        .map((m) => (
          <RemindField
            key={m.player_id}
            minutes={m.remind_minutes}
            forName={myRows.length > 1 ? nameOf(byId.get(m.player_id)) : undefined}
            waiting={m.status === 'requested'}
            busy={saveReminder.isPending}
            onChange={(minutes) =>
              saveReminder.mutate(
                { groupId: group.id, playerId: m.player_id, minutes },
                {
                  onSuccess: () =>
                    announce('success', minutes ? `Reminder set for ${remindLabel(minutes)} before.` : 'Reminder off.'),
                  onError: fail
                }
              )
            }
          />
        ))}

      <div className="mplus-card-actions">
        {canAsk && (
          <button type="button" className="button" onClick={() => setAsking(true)}>
            Ask to join
          </button>
        )}
        {isLeader && !full && (
          <button type="button" className="button" onClick={() => setAdding(true)}>
            Add someone
          </button>
        )}
        <span className="grow" />
        {(isLeader || mayDeleteAny) && (
          <button type="button" className="button-link danger" disabled={busy} onClick={() => setDeleting(true)}>
            Delete group
          </button>
        )}
      </div>

      {asking && (
        <AskDialog
          group={group}
          players={myIds.map((id) => byId.get(id)).filter((p): p is PlayerRow => !!p)}
          taken={myRows.filter((m) => m.status === 'requested' || m.status === 'member').map((m) => m.player_id)}
          onClose={() => setAsking(false)}
        />
      )}
      {adding && (
        <AddDialog
          group={group}
          candidates={[...byId.values()].filter((p) => !inGroup.some((m) => m.player_id === p.id))}
          onClose={() => setAdding(false)}
        />
      )}
      {deleting && (
        <Dialog title="Delete this group?" onClose={() => setDeleting(false)} busy={del.isPending}>
          <p>
            {whenLabel(group.starts_at)}, {keyLabel(group)}. Everyone in it, and anyone who asked to join, is dropped.
          </p>
          {del.isError && (
            <p className="form-error" role="alert">
              That did not delete: {del.error.message}
            </p>
          )}
          <div className="dialog-actions">
            <span className="grow" />
            <button type="button" className="button" disabled={del.isPending} onClick={() => setDeleting(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={del.isPending}
              onClick={() =>
                del.mutate(
                  { groupId: group.id },
                  { onSuccess: () => announce('success', 'Group deleted.'), onError: () => undefined }
                )
              }
            >
              {del.isPending ? 'Deleting…' : 'Delete group'}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}

// A character to bring and the role it plays, shared by Ask to join and Add.
function RolePick({ id, role, onRole }: { id: string; role: MplusRole; onRole: (role: MplusRole) => void }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={`${id}-role`}>
        Role
      </label>
      <select id={`${id}-role`} className="select" value={role} onChange={(e) => onRole(e.target.value as MplusRole)}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
    </div>
  );
}

// "Remind me on Discord" and how long before (#1889), saved by whoever shows
// it. Ticking it finds out whether the bot can message this person, so a
// reminder that could not arrive says so here.
function RemindField({
  minutes,
  onChange,
  waiting = false,
  forName,
  busy = false
}: {
  minutes: number | null;
  onChange: (minutes: number | null) => void;
  // Asked to join and not answered yet: the reminder waits on a yes.
  waiting?: boolean;
  forName?: string | undefined;
  busy?: boolean;
}) {
  const dm = useDmState();
  const { connect } = useSession();
  const { announce } = useStatus();
  const check = useCheckDm();
  const state = dm.data;
  const on = minutes !== null;
  const tick = (checked: boolean) => {
    onChange(checked ? REMIND_DEFAULT : null);
    if (checked && state !== 'open') check.mutate();
  };
  return (
    <div className="mplus-remind">
      <label className="checkbox">
        <input
          type="checkbox"
          checked={on}
          disabled={busy || (state === 'unlinked' && !on)}
          onChange={(e) => tick(e.target.checked)}
        />
        <span>
          Remind me on Discord{forName ? ` (${forName})` : ''}
          {waiting && on ? ', if I’m accepted' : ''}
        </span>
      </label>
      {on && (
        <select
          className="select"
          aria-label="How long before"
          value={minutes}
          disabled={busy}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {REMIND_MINUTES.map((m) => (
            <option key={m} value={m}>
              {remindLabel(m)} before
            </option>
          ))}
        </select>
      )}
      {state === 'unlinked' && (
        <p className="text-muted">
          The bot can’t message you until your Discord account is connected. <DiscordAccountNote />{' '}
          <button
            type="button"
            className="link-button"
            onClick={() =>
              void connect(DISCORD).catch((error: unknown) =>
                announce('error', `Could not connect Discord: ${errorMessage(error)}`)
              )
            }
          >
            Connect Discord
          </button>
        </p>
      )}
      {state === 'closed' && on && (
        <p className="mplus-remind-problem" role="status">
          The bot can’t message you, so this reminder won’t reach you. In Discord, open your server’s Privacy Settings
          and turn on Direct Messages.{' '}
          <button type="button" className="link-button" disabled={check.isPending} onClick={() => check.mutate()}>
            {check.isPending ? 'Checking…' : 'Check again'}
          </button>
        </p>
      )}
    </div>
  );
}

function AskDialog({
  group,
  players,
  taken,
  onClose
}: {
  group: GroupRow;
  players: PlayerRow[];
  taken: number[];
  onClose: () => void;
}) {
  const team = useTeam();
  const { announce } = useStatus();
  const ask = useAskToJoin(team.id);
  const id = useId();
  const free = players.filter((p) => !taken.includes(p.id));
  const [playerId, setPlayerId] = useState<number>(free[0]?.id ?? 0);
  const chosen = players.find((p) => p.id === playerId);
  const [role, setRole] = useState<MplusRole>(roleOfSpec(free[0]?.classes_specs?.role));
  const [remind, setRemind] = useState<number | null>(null);

  const pick = (value: number) => {
    setPlayerId(value);
    setRole(roleOfSpec(players.find((p) => p.id === value)?.classes_specs?.role));
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!playerId) return;
    ask.mutate(
      { groupId: group.id, playerId, role, remind },
      {
        onSuccess: () => {
          announce('success', `Asked to join with ${nameOf(chosen)}.`);
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title="Ask to join" onClose={onClose} busy={ask.isPending}>
      <form className="mplus-form" onSubmit={onSubmit} noValidate>
        <p className="text-muted">
          {whenLabel(group.starts_at)}, {keyLabel(group)}. The leader sees your character’s class, spec, role, armor
          type and item level.
        </p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-char`}>
            Character
          </label>
          <select id={`${id}-char`} className="select" value={playerId} onChange={(e) => pick(Number(e.target.value))}>
            {free.map((p) => (
              <option key={p.id} value={p.id}>
                {nameOf(p)} ({specLine(p)})
              </option>
            ))}
          </select>
        </div>
        <RolePick id={id} role={role} onRole={setRole} />
        <RemindField minutes={remind} onChange={setRemind} waiting />
        {!free.length && <p className="text-muted">Every one of your characters is already in this group.</p>}
        {ask.isError && (
          <p className="form-error" role="alert">
            That did not send: {ask.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={ask.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={ask.isPending || !free.length}>
            {ask.isPending ? 'Sending…' : 'Ask to join'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function AddDialog({ group, candidates, onClose }: { group: GroupRow; candidates: PlayerRow[]; onClose: () => void }) {
  const team = useTeam();
  const { announce } = useStatus();
  const add = useAddMember(team.id);
  const id = useId();
  const sorted = useMemo(() => [...candidates].sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [candidates]);
  const [playerId, setPlayerId] = useState<number>(sorted[0]?.id ?? 0);
  const [role, setRole] = useState<MplusRole>(roleOfSpec(sorted[0]?.classes_specs?.role));
  const pick = (value: number) => {
    setPlayerId(value);
    setRole(roleOfSpec(sorted.find((p) => p.id === value)?.classes_specs?.role));
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!playerId) return;
    add.mutate(
      { groupId: group.id, playerId, role },
      {
        onSuccess: () => {
          announce('success', `Added ${nameOf(sorted.find((p) => p.id === playerId))}.`);
          onClose();
        }
      }
    );
  };
  return (
    <Dialog title="Add someone to the group" onClose={onClose} busy={add.isPending}>
      <form className="mplus-form" onSubmit={onSubmit} noValidate>
        <p className="text-muted">For when it is already agreed. They are in at once, with no request to answer.</p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-char`}>
            Character
          </label>
          <select id={`${id}-char`} className="select" value={playerId} onChange={(e) => pick(Number(e.target.value))}>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {nameOf(p)} ({specLine(p)})
              </option>
            ))}
          </select>
        </div>
        <RolePick id={id} role={role} onRole={setRole} />
        {add.isError && (
          <p className="form-error" role="alert">
            That did not save: {add.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={add.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={add.isPending || !sorted.length}>
            {add.isPending ? 'Adding…' : 'Add to group'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const ANY = '';

function StartDialog({
  players,
  dungeons,
  onClose
}: {
  players: PlayerRow[];
  dungeons: Dungeon[];
  onClose: () => void;
}) {
  const team = useTeam();
  const { announce } = useStatus();
  const start = useStartGroup(team.id);
  const id = useId();
  const [playerId, setPlayerId] = useState<number>(players[0]?.id ?? 0);
  const [role, setRole] = useState<MplusRole>(roleOfSpec(players[0]?.classes_specs?.role));
  const [when, setWhen] = useState('');
  const [dungeon, setDungeon] = useState(ANY);
  const [keyMin, setKeyMin] = useState('10');
  const [keyMax, setKeyMax] = useState('');
  const first = usualPlaces(roleOfSpec(players[0]?.classes_specs?.role));
  const [tank, setTankValue] = useState(String(first.tank));
  const [healer, setHealerValue] = useState(String(first.healer));
  const [dps, setDpsValue] = useState(String(first.dps));
  // The places follow the role until the leader sets one by hand.
  const [placesEdited, setPlacesEdited] = useState(false);
  const edited = (set: (v: string) => void) => (value: string) => {
    setPlacesEdited(true);
    set(value);
  };
  const setTank = edited(setTankValue);
  const setHealer = edited(setHealerValue);
  const setDps = edited(setDpsValue);
  const changeRole = (next: MplusRole) => {
    setRole(next);
    if (placesEdited) return;
    const usual = usualPlaces(next);
    setTankValue(String(usual.tank));
    setHealerValue(String(usual.healer));
    setDpsValue(String(usual.dps));
  };
  const [armor, setArmor] = useState<Armor | ''>('');
  const [note, setNote] = useState('');
  const [remind, setRemind] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const pickCharacter = (value: number) => {
    setPlayerId(value);
    changeRole(roleOfSpec(players.find((p) => p.id === value)?.classes_specs?.role));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const startsAt = instantOfLocal(when);
    const min = Number(keyMin);
    const max = keyMax === '' ? null : Number(keyMax);
    const needs = [Number(tank), Number(healer), Number(dps)];
    if (!playerId) return setProblem('Choose your character.');
    if (!startsAt) return setProblem('Choose a date and start time.');
    if (new Date(startsAt) <= new Date()) return setProblem('A group starts in the future.');
    if (!Number.isInteger(min) || min < 2 || min > 40) return setProblem('Choose a key level from 2 to 40.');
    if (max !== null && (!Number.isInteger(max) || max < min || max > 40))
      return setProblem('The top of the range must be at least the key level, and no more than 40.');
    if (needs.some((n) => !Number.isInteger(n) || n < 0) || needs.reduce((a, b) => a + b, 0) > MAX_NEEDED)
      return setProblem(`A group of ${GROUP_SIZE} has at most ${MAX_NEEDED} places to fill beside you.`);
    setProblem(null);
    start.mutate(
      {
        playerId,
        role,
        startsAt,
        dungeonId: dungeon === ANY ? null : Number(dungeon),
        keyMin: min,
        keyMax: max && max !== min ? max : null,
        needTank: needs[0]!,
        needHealer: needs[1]!,
        needDps: needs[2]!,
        armor: armor || null,
        note: note.trim(),
        remind
      },
      {
        onSuccess: () => {
          announce('success', 'Group started.');
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title="Start a group" onClose={onClose} busy={start.isPending}>
      <form className="mplus-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-char`}>
            Your character
          </label>
          <select
            id={`${id}-char`}
            className="select"
            value={playerId}
            onChange={(e) => pickCharacter(Number(e.target.value))}
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {nameOf(p)} ({specLine(p)})
              </option>
            ))}
          </select>
        </div>
        <RolePick id={id} role={role} onRole={changeRole} />
        <div className="field">
          <label className="field-label" htmlFor={`${id}-when`}>
            Date and start time (your time zone)
          </label>
          <input
            id={`${id}-when`}
            className="input"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-dungeon`}>
            Dungeon
          </label>
          <select id={`${id}-dungeon`} className="select" value={dungeon} onChange={(e) => setDungeon(e.target.value)}>
            <option value={ANY}>Any</option>
            {dungeons.map((d) => (
              <option key={d.dungeon_id} value={d.dungeon_id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mplus-pair">
          <div className="field">
            <label className="field-label" htmlFor={`${id}-min`}>
              Key level
            </label>
            <input
              id={`${id}-min`}
              className="input"
              type="number"
              inputMode="numeric"
              min={2}
              max={40}
              value={keyMin}
              onChange={(e) => setKeyMin(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${id}-max`}>
              Up to (optional)
            </label>
            <input
              id={`${id}-max`}
              className="input"
              type="number"
              inputMode="numeric"
              min={2}
              max={40}
              value={keyMax}
              onChange={(e) => setKeyMax(e.target.value)}
            />
          </div>
        </div>
        <fieldset className="mplus-needs">
          <legend className="field-label">Places you still want to fill (up to {MAX_NEEDED})</legend>
          <div className="mplus-triple">
            {[
              ['Tanks', tank, setTank],
              ['Healers', healer, setHealer],
              ['DPS', dps, setDps]
            ].map(([label, value, set]) => (
              <label key={label as string} className="mplus-need">
                <span>{label as string}</span>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_NEEDED}
                  value={value as string}
                  onChange={(e) => (set as (v: string) => void)(e.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-armor`}>
            Armor type you would like to fill with (optional)
          </label>
          <select
            id={`${id}-armor`}
            className="select"
            value={armor}
            onChange={(e) => setArmor(e.target.value as Armor | '')}
          >
            <option value="">No preference</option>
            {ARMORS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-note`}>
            Note (optional)
          </label>
          <input
            id={`${id}-note`}
            className="input"
            maxLength={200}
            value={note}
            placeholder="For example, timing it, or a chill vault run"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <RemindField minutes={remind} onChange={setRemind} />
        {(problem || start.isError) && (
          <p className="form-error" role="alert">
            {problem ?? `That did not save: ${start.error!.message}`}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={start.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={start.isPending}>
            {start.isPending ? 'Starting…' : 'Start group'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
