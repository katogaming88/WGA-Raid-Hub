import { useId, useState, type CSSProperties, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { usePageCan } from '../auth/access';
import { Dialog } from '../components/Dialog';
import { TipArea } from '../components/Tooltip';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { calendarDay } from '../lib/dates';
import { useTouchScreen } from '../lib/device';
import type { PlayerRow } from '../roster/roster';
import { useClassSpecs } from '../characters/useMainSwaps';
import { useRosterPlayers } from '../roster/useRoster';
import { CellStyleChoice, RaidGrid, useCellStyleChoice } from './RaidGrid';
import { useLeaveGuard } from './leaveGuard';
import { firstOfMonth, lastOfMonth, nightsBetween, shortDay, type RaidNight } from './calendar';
import {
  capLabel,
  changes,
  comingNights,
  current,
  everyoneIn,
  groupsView,
  isStaleSave,
  joinNames,
  lineupRaids,
  moveBoss,
  onRoster,
  orderChanges,
  PLAN_LABELS,
  placesFor,
  pickRows,
  picksFor,
  picksOf,
  placesOf,
  sameOrder,
  seasonOn,
  toggle,
  wholeNight,
  type ComingBossRow,
  type EncounterRow,
  type LeaverRow,
  type LineupBoss,
  type ClassSpecRow,
  type LineupRaid,
  type PickedCharacter,
  type Picks,
  type PlayLookup,
  type Places,
  type Plan,
  type RoleTargets,
  type SeasonRow,
  shortBossesLook
} from './lineup';
import { isoDate } from './nights';
import { PlanSwitch } from './PlanSwitch';
import {
  useBossGroups,
  useComingNights,
  useEncounters,
  lineupKey,
  useLineupRoleTargets,
  useRaiderOrder,
  useSaveBossGroups,
  useSaveTeamOrder,
  useSchedule,
  useScheduleChanges,
  useSeasons,
  useSetEncounterCap,
  useSetLineupRoleTargets,
  useTeamPullOrder,
  type BossSave,
  type SaveResult
} from './useCalendar';

// Boss groups' old address (#2018): Default lineup is now a tab on a raid
// night's page, so this sends officers to the next raid night's tab, which
// keeps links and the Help guide working. With no raid night ahead it shows
// Default lineup by itself and says why.
export function BossGroupsPage() {
  const team = useTeam();
  const { guild } = useAddress();
  const [today] = useState(() => new Date());
  const from = isoDate(today);
  const to = lastOfMonth(today.getFullYear(), today.getMonth() + 2);
  const schedule = useSchedule(team.id);
  const changes = useScheduleChanges(team.id, firstOfMonth(today.getFullYear(), today.getMonth()), to);
  const found = bothQueries(schedule, changes);

  return (
    <DataState query={found} label="the raid schedule">
      {([s, c]) => {
        const next = nightsBetween(s.rules, c.changes, from, to, s.teamDefault, c.titles).nights[0]?.date;
        return next ? (
          <Navigate replace to={`/g/${guild.key}/t/${team.key}/calendar?date=${next}&view=groups`} />
        ) : (
          <section className="page boss-groups-page" aria-labelledby="page-title">
            <div className="page-header">
              <h1 id="page-title">Default lineup</h1>
              <p className="text-muted page-subtitle">
                No raid night is scheduled in the next two months, so here is the default lineup by itself. Once a night
                is on the calendar, it lives on its page.
              </p>
            </div>
            <UsualGroups />
          </section>
        );
      }}
    </DataState>
  );
}

// Default lineup (#1216, a night's tab since #2018): the usual group for each
// boss. Every raid night starts as a copy of these, and a single night is
// changed on its own lineup tab.
export function UsualGroups() {
  const team = useTeam();
  const touch = useTouchScreen();
  const [today] = useState(() => isoDate(new Date()));
  // Which plan is open (#1688): the team default's until an officer switches.
  const teamDefault = useSchedule(team.id).data?.teamDefault;
  const [picked, setPicked] = useState<Plan | null>(null);
  const plan: Plan = picked ?? (teamDefault === 'heroic' ? 'heroic' : 'mythic');
  const lookups = bothQueries(useSeasons(), useEncounters());
  const saved = bothQueries(useBossGroups(team.id, plan), useComingNights(team.id, today, plan));
  const page = bothQueries(
    bothQueries(bothQueries(lookups, useRosterPlayers(team.id)), saved),
    bothQueries(useLineupRoleTargets(team.id), useTeamPullOrder(team.id))
  );

  return (
    <>
      {touch ? (
        // Officer changes need a computer (Kat, 2026-09-16), like the boss lineup.
        <p className="card calendar-note">The default lineup can be changed on a computer.</p>
      ) : (
        <DataState query={page} label="the default lineup">
          {([[[[seasons, encounters], players], [groups, coming]], [targets, pullOrder]]) => (
            <Groups
              key={plan}
              plan={plan}
              teamDefault={teamDefault === 'heroic' ? 'heroic' : 'mythic'}
              onPlan={setPicked}
              today={today}
              seasons={seasons}
              encounters={encounters}
              players={players}
              groups={groups}
              coming={coming}
              targets={targets}
              pullOrder={pullOrder}
            />
          )}
        </DataState>
      )}
    </>
  );
}

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const NO_ORDER = new Map();
const toList = (set: ReadonlySet<number>) => [...set].sort((a, b) => a - b);

function Groups({
  plan,
  teamDefault,
  onPlan,
  today,
  seasons,
  encounters,
  players,
  groups,
  coming,
  targets,
  pullOrder
}: {
  plan: Plan;
  teamDefault: Plan;
  onPlan: (plan: Plan) => void;
  today: string;
  seasons: SeasonRow[];
  encounters: EncounterRow[];
  players: PlayerRow[];
  groups: LeaverRow[];
  coming: ComingBossRow[];
  targets: RoleTargets;
  // The team's saved pull order (#2058), empty when it has none.
  pullOrder: number[];
}) {
  const team = useTeam();
  const { guild } = useAddress();
  const { can } = usePageCan();
  const { announce } = useStatus();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<ReadonlyMap<number, ReadonlySet<number>>>(new Map());
  const [editingTargets, setEditingTargets] = useState(false);
  const [capBoss, setCapBoss] = useState<LineupBoss | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [stale, setStale] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const save = useSaveBossGroups(team.id, plan);
  const saveOrder = useSaveTeamOrder(team.id);
  const [orderEdit, setOrderEdit] = useState<number[] | null>(null);
  const busy = save.isPending || saveOrder.isPending;
  // A guild Admin on another team reads the groups; edit_schedule changes them (#1703).
  const readOnly = !can('editSchedule');

  // What the database holds, and the same without anyone who has left the
  // roster: the grid and the save work on the second, the stale check on the
  // first.
  const stored = placesOf(groups);
  // Picks (#1580) are set on a night's Boss lineup; this page keeps them for
  // whoever stays in a group.
  const storedPicks = picksOf(groups);
  const saved = onRoster(stored, players);
  const places = current(saved, edits);
  const changed = changes(saved, edits);
  // The season's raids in the team's pull order, a boss with no place after,
  // in the game's order, as a night fills.
  const inOrder = (list: LineupRaid[], order: number[]) => {
    const at = (id: number) => (order.includes(id) ? order.indexOf(id) : order.length);
    return list.map((r) => ({ ...r, bosses: [...r.bosses].sort((a, b) => at(a.id) - at(b.id)) }));
  };
  const savedRaids = inOrder(
    lineupRaids(encounters, [], { fresh: true, season: seasonOn(seasons, today), plan }),
    pullOrder
  );
  const savedOrder = savedRaids.flatMap((r) => r.bosses.map((b) => b.id));
  const orderDirty = orderEdit !== null && !sameOrder(orderEdit, savedOrder);
  const raids = orderDirty ? inOrder(savedRaids, orderEdit) : savedRaids;
  const bosses = raids.flatMap((r) => r.bosses);
  const unsaved = changed.cells + (orderDirty ? orderChanges(savedRaids, raids).length : 0);
  const dirty = unsaved > 0;
  const names = (ids: number[]) => ids.map((id) => bosses.find((b) => b.id === id)?.name ?? 'A boss').join(', ');
  const leaveDialog = useLeaveGuard(dirty, unsaved, 'the boss groups');

  if (!raids.length) {
    return (
      <p className="card calendar-note">
        No bosses are loaded for this season yet. They arrive with the next Warcraft Logs sync.
      </p>
    );
  }

  const raid = raids.find((r) => r.zoneId === shown) ?? raids[0]!;
  // A raid nobody has set a group for yet starts from a prompt, not a grid of
  // everyone "in no group".
  const unset = raid.bosses.every((b) => !placesFor(saved, b.id).size && !edits.has(b.id));
  const next = coming[0]?.raid_date;

  const saveGroups = () =>
    save.mutate(
      changed.bosses.map((id): BossSave => ({
        encounterId: id,
        players: toList(placesFor(places, id)),
        expected: toList(placesFor(stored, id)),
        picks: pickRows(picksFor(storedPicks, id), placesFor(places, id)),
        expectedPicks: pickRows(picksFor(storedPicks, id), placesFor(stored, id))
      })),
      {
        onSuccess: (result: SaveResult) => {
          const done = 'Saved the boss groups. Coming nights nobody has saved for those bosses follow them now.';
          setEdits((e) => new Map([...e].filter(([id]) => !result.saved.includes(id))));
          setStale(result.stale);
          setMessage(result.stale.length ? '' : done);
          if (!result.stale.length) announce('success', done);
        }
      }
    );

  const onSave = () => {
    const rest = () => {
      if (changed.bosses.length) saveGroups();
    };
    if (!orderDirty) return rest();
    // The order first, then the groups.
    saveOrder.mutate(
      { order: orderEdit, expected: pullOrder },
      {
        onSuccess: () => {
          setOrderEdit(null);
          const done = 'Saved the pull order. Coming nights nobody has saved follow it now.';
          setMessage(done);
          announce('success', done);
          rest();
        },
        // Someone else saved an order first: theirs shows.
        onError: (e) => {
          if (!isStaleSave(e.message)) return;
          saveOrder.reset();
          setOrderEdit(null);
          void queryClient.invalidateQueries({ queryKey: lineupKey(team.id) });
          const done = 'Someone else changed the pull order while you were editing. Theirs is showing now.';
          setMessage(done);
          announce('error', done);
        }
      }
    );
  };

  const error = saveOrder.error ?? save.error;
  const barState = stale.length ? 'stale' : error ? 'error' : dirty ? 'dirty' : 'clean';
  const barTitle =
    barState === 'stale'
      ? `${names(stale)} ${stale.length === 1 ? 'wasn’t' : 'weren’t'} saved.`
      : barState === 'error'
        ? 'That did not save.'
        : dirty
          ? `${plural(unsaved, 'unsaved change')}.`
          : message ||
            (unset
              ? 'Nothing to save yet.'
              : 'No unsaved changes. Click a cell to put someone in a group or take them out. Click a name for every boss.');
  const barHelp =
    barState === 'stale'
      ? 'Someone else changed that group while you were editing, and saving yours would have undone theirs. Your other groups saved.'
      : barState === 'error'
        ? error!.message
        : orderDirty
          ? 'The pull order is shared by Heroic and Mythic. Coming nights follow, except nights an officer already saved.'
          : 'Saving changes the default lineup. Coming nights follow, except bosses an officer already saved for that night.';

  return (
    <div className="lineup">
      <div className="boss-groups-settings">
        <PlanSwitch
          legend="Plan"
          plans={['heroic', 'mythic']}
          value={plan}
          onChange={onPlan}
          disabled={dirty || busy}
          note={{
            heroic: teamDefault === 'heroic' ? '(Normal too, team default)' : '(Normal too)',
            mythic: teamDefault === 'mythic' ? '(team default)' : ''
          }}
        />
        <div className="boss-groups-top">
          {raids.length > 1 ? (
            <div className="lineup-raids" role="group" aria-label="Raid">
              {raids.map((r) => (
                <button
                  key={r.zoneId}
                  type="button"
                  className={`button${r.zoneId === raid.zoneId ? ' is-chosen' : ''}`}
                  aria-pressed={r.zoneId === raid.zoneId}
                  onClick={() => setShown(r.zoneId)}
                >
                  {r.name} · {capLabel(r.bosses)}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-muted boss-groups-raid">
              {raid.name} · {capLabel(raid.bosses)}
            </p>
          )}
        </div>

        <p className="boss-groups-targets text-muted">
          Role targets: {plural(targets.tanks, 'tank')} · {plural(targets.healers, 'healer')}{' '}
          {!readOnly && (
            <button type="button" className="link-button" onClick={() => setEditingTargets(true)}>
              Edit
            </button>
          )}
        </p>
        {next && (
          <Link className="boss-groups-next" to={`/g/${guild.key}/t/${team.key}/calendar?date=${next}&view=lineup`}>
            {calendarDay(new Date(`${next}T00:00:00`), 'weekday')}’s lineup ›
          </Link>
        )}
      </div>
      {editingTargets && <RoleTargetsDialog targets={targets} onClose={() => setEditingTargets(false)} />}
      {capBoss && <CapDialog boss={capBoss} raidCap={raid.cap} onClose={() => setCapBoss(null)} />}

      {unset && readOnly ? (
        <p className="card calendar-note">
          No boss in {raid.name} has a default {PLAN_LABELS[plan]} group yet.
        </p>
      ) : unset ? (
        <section className="card lineup-empty" aria-labelledby="groups-empty-title">
          <h2 id="groups-empty-title">
            No boss in {raid.name} has a default {PLAN_LABELS[plan]} group yet.
          </h2>
          <p className="text-muted">
            Start with everyone on the roster in (bench raiders out), take people out boss by boss, then press{' '}
            <strong>Save groups</strong>. Every {PLAN_LABELS[plan]} raid night starts from these groups after that.
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setEdits((e) => new Map([...e, ...everyoneIn(players, raid.bosses)]));
              setMessage('');
            }}
          >
            Start with everyone in
          </button>
        </section>
      ) : (
        <GroupsGrid
          today={today}
          raid={raid}
          players={players}
          places={places}
          saved={saved}
          picks={storedPicks}
          groups={groups}
          coming={coming}
          changedBosses={changed.bosses}
          targets={targets}
          // A boss's own cap is a Mythic one; Heroic is 10 to 30 on every boss.
          canEditCap={can('manageRaidReference') && plan === 'mythic'}
          busy={busy || readOnly}
          onMove={
            readOnly || busy
              ? null
              : (id, onto) => {
                  setOrderEdit(moveBoss(orderEdit ?? savedOrder, id, onto));
                  setMessage('');
                  setStale([]);
                }
          }
          onToggle={(boss, id) => {
            setEdits((e) => toggle(saved, e, boss, id));
            setMessage('');
            setStale([]);
          }}
          onWholeNight={
            readOnly
              ? null
              : (id, putIn) => {
                  setEdits((e) => wholeNight(saved, e, raid.bosses, id, putIn));
                  setMessage('');
                  setStale([]);
                }
          }
          onEditCap={setCapBoss}
        />
      )}
      {!readOnly && (
        <div className="lineup-savebar" data-state={barState} role="status">
          <p>
            <strong>{barTitle}</strong> <span className="text-muted">{barHelp}</span>
          </p>
          <div className="lineup-actions">
            {barState === 'stale' && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setEdits((e) => new Map([...e].filter(([id]) => !stale.includes(id))));
                  setStale([]);
                }}
              >
                Show their version
              </button>
            )}
            <button
              type="button"
              className="button button-quiet"
              disabled={busy || !dirty}
              onClick={() => {
                setOrderEdit(null);
                saveOrder.reset();
                setEdits(new Map());
                setStale([]);
              }}
            >
              Discard
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={busy || !dirty}
              onClick={onSave}
            >
              {busy ? 'Saving…' : 'Save groups'}
            </button>
          </div>
        </div>
      )}
      {leaveDialog}
    </div>
  );
}

function GroupsGrid({
  today,
  raid,
  players,
  places,
  saved,
  picks,
  groups,
  coming,
  changedBosses,
  targets,
  canEditCap,
  busy,
  onToggle,
  onWholeNight,
  onMove,
  onEditCap
}: {
  today: string;
  raid: LineupRaid;
  players: PlayerRow[];
  places: Places;
  saved: Places;
  picks: Picks;
  groups: LeaverRow[];
  coming: ComingBossRow[];
  changedBosses: number[];
  targets: RoleTargets;
  canEditCap: boolean;
  busy: boolean;
  onToggle: (boss: number, player: number) => void;
  onWholeNight: ((player: number, putIn: boolean) => void) | null;
  onMove: ((id: number, onto: number) => void) | null;
  onEditCap: (boss: LineupBoss) => void;
}) {
  const team = useTeam();
  const [cellStyle, pickStyle] = useCellStyleChoice();
  const raiderOrder = useRaiderOrder(team.id).data ?? NO_ORDER;
  const specs = useClassSpecs();
  // The same grid as a night's (#1884), read as no night in particular.
  const night: RaidNight = { date: today, start: null, durationMinutes: null, optional: false, extra: false, note: '' };
  // What a pick shows: the spec list, and the alts the groups name.
  const look: PlayLookup = {
    specs: new Map((specs.data ?? []).map((cs) => [cs.id, cs as ClassSpecRow])),
    characters: new Map<number, PickedCharacter>(
      groups.flatMap((r) => (r.character ? [[r.character.id, r.character] as const] : []))
    )
  };
  const view = groupsView(players, raid, places, saved, groups, targets, picks, look);
  const gaps = view.totals.filter((t) => t.problems.length);
  // One line for the short bosses, as Boss lineup says it (#1886, #2017).
  const bossLook = shortBossesLook(
    gaps.map((t) => `${raid.bosses.indexOf(t.boss) + 1}. ${t.boss.short}`),
    view.totals.length
  );
  const nights = comingNights(coming, raid.bosses, changedBosses);
  const roster = [
    ...view.leavers.map(
      (l) => `${l.name} left the roster, so ${plural(l.bosses, 'group is', 'groups are')} one short until you fill it.`
    )
  ];
  // A few names, then a count; the hover lists everyone (#2047).
  const unplaced = view.unplaced;
  const unplacedText =
    unplaced.length > 4
      ? `${unplaced.length} raiders are in no group yet: ${unplaced.slice(0, 4).join(', ')} and ${unplaced.length - 4} more.`
      : unplaced.length
        ? `${joinNames(unplaced)} ${unplaced.length === 1 ? 'is' : 'are'} in no group yet.`
        : '';

  return (
    <div className="lineup-layout" style={{ '--blg-bosses': raid.bosses.length } as CSSProperties}>
      <div className="lineup-grid-col">
        <TipArea>
          {/* It scrolls past three lines, so the keyboard has to reach it. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <section className="blg-look" tabIndex={0} aria-labelledby="needs-look-title">
            <h2 id="needs-look-title" data-clear={gaps.length === 0 && roster.length === 0 && !unplacedText}>
              Needs a look
            </h2>
            <ul>
              {bossLook && (
                <li>
                  <strong>{bossLook.head}</strong> <span className="text-muted">{bossLook.text}</span>
                </li>
              )}
              {(roster.length > 0 || unplacedText) && (
                <li>
                  <strong>Roster changes</strong>{' '}
                  {roster.map((text) => (
                    <span key={text} className="text-muted">
                      {text}{' '}
                    </span>
                  ))}
                  {unplacedText && (
                    <span className="text-muted" data-tip={unplaced.length > 4 ? unplaced.join(', ') : undefined}>
                      {unplacedText}
                    </span>
                  )}
                </li>
              )}
              {view.bench.length > 0 && (
                <li>
                  <strong>Bench</strong>{' '}
                  <span className="text-muted">
                    {joinNames(view.bench)} {view.bench.length === 1 ? 'is' : 'are'} on the bench: they start out on
                    raid nights even when they’re in a group.
                  </span>
                </li>
              )}
            </ul>
            {!gaps.length && <p className="lineup-all-clear">Every group is full and every buff is covered.</p>}
          </section>
        </TipArea>
        <div className="blg-tools">
          <CellStyleChoice value={cellStyle} onPick={pickStyle} />
        </div>
        <RaidGrid
          kind="groups"
          halfLabel={null}
          otherLooks={[]}
          raid={raid}
          night={night}
          players={players}
          answers={[]}
          places={places}
          usual={saved}
          picks={picks}
          usualPicks={picks}
          look={look}
          onPicking={null}
          targets={targets}
          cellStyle={cellStyle}
          canEdit
          busy={busy}
          onToggle={onToggle}
          onWholeNight={onWholeNight}
          onSkip={null}
          onMove={onMove}
          raiderOrder={raiderOrder}
          onRaiders={null}
          onNeeds={null}
          onEditCap={canEditCap ? onEditCap : null}
        />
      </div>

      <aside className="lineup-side" aria-label="Group checks">
        <section className="card lineup-panel" aria-labelledby="coming-title">
          <h2 id="coming-title">Coming nights</h2>
          {nights.length ? (
            <>
              <p className="text-dim lineup-buff-key">What saving here changes on nights already filled.</p>
              <ul className="lineup-gaps">
                {nights.map((n) => (
                  <li key={n.date}>
                    <span className="lineup-gap-boss">{shortDay(n.date)}</span>
                    <span className="text-muted lineup-gap-note">{n.text}</span>
                  </li>
                ))}
                <li>
                  <span className="lineup-gap-boss">Later nights</span>
                  <span className="text-muted lineup-gap-note">
                    Not filled yet. They start from the default lineup as you save it here.
                  </span>
                </li>
              </ul>
            </>
          ) : (
            <p className="text-muted lineup-gap-note">
              No coming night is filled yet. Each one starts from the default lineup about a week ahead.
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

// The "Role targets" editor: how many tanks and healers a boss's "Needs a
// look" check wants (#1244), a team's own call, defaulting to 2 and 4.
function RoleTargetsDialog({ targets, onClose }: { targets: RoleTargets; onClose: () => void }) {
  const team = useTeam();
  const { announce } = useStatus();
  const id = useId();
  const [tanks, setTanks] = useState(String(targets.tanks));
  const [healers, setHealers] = useState(String(targets.healers));
  const save = useSetLineupRoleTargets(team.id);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const t = Number(tanks);
    const h = Number(healers);
    if (!Number.isInteger(t) || !Number.isInteger(h) || t < 0 || h < 0 || t > 20 || h > 20) return;
    save.mutate(
      { tanks: t, healers: h },
      {
        onSuccess: () => {
          announce('success', `Role targets saved: ${plural(t, 'tank')} and ${plural(h, 'healer')}.`);
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title="Role targets" onClose={onClose} busy={save.isPending}>
      <form onSubmit={onSubmit} noValidate>
        <p className="text-muted">
          How many tanks and healers a boss's "Needs a look" check wants. This is your team's own call, not a rule the
          raid enforces.
        </p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-tanks`}>
            Tanks wanted
          </label>
          <input
            id={`${id}-tanks`}
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={20}
            value={tanks}
            onChange={(e) => setTanks(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-healers`}>
            Healers wanted
          </label>
          <input
            id={`${id}-healers`}
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={20}
            value={healers}
            onChange={(e) => setHealers(e.target.value)}
          />
        </div>
        {save.isError && (
          <p className="form-error" role="alert">
            That did not save: {save.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// The "Edit cap" editor, guild officers and site admins only: raid_encounters
// is shared across every team, so this changes what every team sees for that
// boss, not just this one. Clearing it (blank) goes back to the raid's own
// cap.
function CapDialog({ boss, raidCap, onClose }: { boss: LineupBoss; raidCap: number; onClose: () => void }) {
  const { announce } = useStatus();
  const id = useId();
  const [cap, setCap] = useState(boss.cap === raidCap ? '' : String(boss.cap));
  const save = useSetEncounterCap();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = cap.trim();
    const n = trimmed === '' ? null : Number(trimmed);
    if (n !== null && (!Number.isInteger(n) || n <= 0 || n > 30)) return;
    save.mutate(
      { encounterId: boss.id, cap: n },
      {
        onSuccess: () => {
          announce(
            'success',
            n === null
              ? `${boss.name}’s cap is back to the raid’s own.`
              : `${boss.name}’s cap is set to ${n}, for every team.`
          );
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title={`${boss.name}’s cap`} onClose={onClose} busy={save.isPending}>
      <form onSubmit={onSubmit} noValidate>
        <p className="text-muted">
          Overrides the raid’s own cap for this one boss, for every team -- a flex fight like Nymrissa Wavecaller or
          Kith’ix that allows more raiders than the rest of the raid. Leave it blank to use the raid’s cap.
        </p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-cap`}>
            Cap for this boss
          </label>
          <input
            id={`${id}-cap`}
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            placeholder="Raid's own cap"
            value={cap}
            onChange={(e) => setCap(e.target.value)}
          />
        </div>
        {save.isError && (
          <p className="form-error" role="alert">
            That did not save: {save.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
