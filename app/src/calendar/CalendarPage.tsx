import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { HelpLink } from '../help/HelpPanel';
import { Link, useSearchParams } from 'react-router';
import { DataState } from '../components/DataState';
import { formatInstant, formatInstantTime, localTimeZoneNote, monthLabel } from '../lib/dates';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { useStatus } from '../components/Status';
import { charactersOn, useAccess, usePageCan } from '../auth/access';
import { useSession } from '../auth/session';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { useTouchScreen } from '../lib/device';
import { classColor, type PlayerRow } from '../roster/roster';
import { useRosterPlayers } from '../roster/useRoster';
import { CalendarTabs } from '../mplus/MplusPage';
import { keyLabel, localDateOf, upcoming, type GroupRow } from '../mplus/mplus';
import { useMplusGroups } from '../mplus/useMplus';
import { useTeamFeatures } from '../settings/features';
import { isoDate, WEEKDAYS } from './nights';
import {
  ago,
  difficultyOf,
  offeredAnswers,
  answerLabel,
  ATTENDING,
  firstOfMonth,
  isDateParam,
  lastOfMonth,
  longDay,
  monthCounts,
  monthParam,
  nightHeading,
  comingOf,
  neighbours,
  nightsBetween,
  nightTitle,
  nightView,
  parseMonth,
  PRESENT,
  rosterOf,
  shortDay,
  startTime,
  statusFor,
  timeRange,
  type Answer,
  type CancelledNight,
  type Kind,
  type NightRow,
  type RaidNight,
  type ScheduleRule
} from './calendar';
import { BossLineup } from './BossLineup';
import { UsualGroups } from './BossGroupsPage';
import { AddNightForm, CancelledNightCard, NightOfficerBar } from './NightOfficer';
import { ScheduleEditor } from './ScheduleEditor';
import { YourBosses } from './YourBosses';
import {
  useAnswers,
  useOfficerSetAnswer,
  useRsvpOff,
  useSchedule,
  useScheduleChanges,
  useSetOwnAnswer,
  type AnswerAccess
} from './useCalendar';
import './calendar.css';

// The team's Calendar (#1102), redesigned (Kat, 2026-09-16): a month of raid
// nights, each opening its own page at ?date=YYYY-MM-DD. What it keeps from the
// current site is recorded in tests/behavior/calendar.js.
export function CalendarPage() {
  const [params] = useSearchParams();
  const date = params.get('date');
  return isDateParam(date) ? (
    <NightPage key={date} date={date} view={viewOf(params.get('view'))} />
  ) : (
    <MonthPage month={params.get('month')} />
  );
}

// A raid night's tabs (#2018): who's coming, tonight's lineup, and the
// default lineup every night starts from.
type NightTab = 'coming' | 'lineup' | 'groups';
const viewOf = (v: string | null): NightTab => (v === 'lineup' || v === 'groups' ? v : 'coming');
const viewParam = (view: NightTab) => (view === 'coming' ? '' : `&view=${view}`);

// Who is reading, and what they may see and do.
type Viewer = {
  signedIn: boolean;
  access: AnswerAccess;
  // The reader's character on this team's roster, if any.
  me: PlayerRow | null;
  officer: boolean;
  // May change the schedule: Edit schedule, which the database checks on
  // every schedule write, not the RSVP permission above.
  schedules: boolean;
  // Their membership on this team, recorded on a schedule change they make.
  teamMemberId: number | null;
  // Still finding out who a signed-in reader is.
  ready: boolean;
};

function useViewer(roster: PlayerRow[] | undefined): Viewer {
  const team = useTeam();
  const { user } = useSession();
  const access = useAccess();
  const mine = charactersOn(access.data, team.id).map((c) => c.playerId);
  const permissions = usePageCan();
  const officer = permissions.can('seeRsvps');
  const me = rosterOf(roster ?? []).find((p) => mine.includes(p.id)) ?? null;
  const ready = !user || ((access.isSuccess || access.isError) && !permissions.loading);
  return {
    signedIn: !!user,
    access: officer ? { kind: 'officer' } : mine.length ? { kind: 'raider', playerIds: mine } : { kind: 'none' },
    me,
    officer,
    schedules: permissions.can('editSchedule'),
    teamMemberId: access.data?.teams.find((t) => t.teamId === team.id)?.teamMemberId ?? null,
    ready: ready && roster !== undefined
  };
}

const useCalendarBase = () => {
  const { guild } = useAddress();
  const team = useTeam();
  return `/g/${guild.key}/t/${team.key}/calendar`;
};

function scheduleSummary(schedule: ScheduleRule[]): string {
  const regular = schedule.filter((r) => !r.is_optional);
  if (!regular.length) return 'No weekly raid nights are set.';
  const days = [...new Set(regular.map((r) => r.weekday))].map((d) => LONG_WEEKDAYS[d]);
  const list = days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0];
  const first = regular[0]!;
  return `Raids ${list}, ${timeRange({ start: first.start_time, durationMinutes: first.duration_minutes })}.`;
}

const LONG_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Status marks: each kind has its own shape as well as its colour (#442).
function Mark({ kind }: { kind: Kind }) {
  return <span className={`mark mark-${kind}`} aria-hidden="true" />;
}

function Pill({ kind, children }: { kind: Kind; children: ReactNode }) {
  return (
    <span className={`pill pill-${kind}`}>
      <Mark kind={kind} />
      {children}
    </span>
  );
}

// The month

function MonthPage({ month: monthValue }: { month: string | null }) {
  const team = useTeam();
  const base = useCalendarBase();
  const [today] = useState(() => new Date());
  const { year, month } = parseMonth(monthValue, today);
  const from = firstOfMonth(year, month);
  const to = lastOfMonth(year, month);
  const schedule = useSchedule(team.id);
  const changes = useScheduleChanges(team.id, from, to);
  const roster = useRosterPlayers(team.id);
  const viewer = useViewer(roster.data);
  const answers = useAnswers(team.id, from, to, viewer.access, viewer.ready);
  const page = bothQueries(bothQueries(schedule, changes), bothQueries(roster, answers));
  // M+ groups on their dates (#1529): a failed read leaves the raid nights as they were.
  const mplus = useMplusGroups(team.id);
  // A team with M+ switched off (#2021) shows no groups on its nights.
  const mplusOn = useTeamFeatures(team.id).data?.mplus ?? true;
  const label = monthLabel(year, month);
  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);
  const touch = useTouchScreen();
  // Officer changes need a computer (Kat, 2026-09-16).
  const officerTools = viewer.schedules && !touch;
  const [editing, setEditing] = useState(false);
  const editorId = useId();

  return (
    <section className="page calendar-page" aria-labelledby="page-title">
      <div className="calendar-head">
        <div className="page-header">
          <h1 id="page-title">Calendar</h1>
          {schedule.isSuccess && (
            <p className="text-muted page-subtitle">
              {scheduleSummary(schedule.data.rules)} <HelpLink />
            </p>
          )}
        </div>
        {officerTools && (
          <button
            type="button"
            className="button schedule-toggle"
            aria-expanded={editing}
            aria-controls={editing ? editorId : undefined}
            onClick={() => setEditing((e) => !e)}
          >
            Edit schedule
          </button>
        )}
        <nav className="month-nav" aria-label="Month">
          <Link
            className="button icon-only"
            to={`${base}?month=${monthParam(prev.getFullYear(), prev.getMonth())}`}
            aria-label={`Previous month, ${monthLabel(prev.getFullYear(), prev.getMonth())}`}
          >
            <Icon name="chevronLeft" />
          </Link>
          <h2 className="month-label" aria-live="polite">
            {label}
          </h2>
          <Link
            className="button icon-only"
            to={`${base}?month=${monthParam(next.getFullYear(), next.getMonth())}`}
            aria-label={`Next month, ${monthLabel(next.getFullYear(), next.getMonth())}`}
          >
            <Icon name="chevronRight" />
          </Link>
          <Link className="button" to={base}>
            Today
          </Link>
        </nav>
      </div>

      <CalendarTabs current="nights" />

      {officerTools && editing && <ScheduleEditor id={editorId} onClose={() => setEditing(false)} />}

      <DataState query={page} label="the calendar">
        {([[weekly, dayChanges], [players, rows]]) => (
          <Month
            officerTools={officerTools}
            year={year}
            month={month}
            today={today}
            viewer={viewer}
            players={players}
            answers={rows}
            groups={mplusOn ? (mplus.data?.groups ?? []) : []}
            {...nightsBetween(weekly.rules, dayChanges.changes, from, to, weekly.teamDefault, dayChanges.titles)}
          />
        )}
      </DataState>
    </section>
  );
}

function Month({
  officerTools,
  year,
  month,
  today,
  viewer,
  players,
  answers,
  groups,
  nights,
  cancelled
}: {
  officerTools: boolean;
  year: number;
  month: number;
  today: Date;
  viewer: Viewer;
  players: PlayerRow[];
  answers: Answer[];
  groups: GroupRow[];
  nights: RaidNight[];
  cancelled: CancelledNight[];
}) {
  const base = useCalendarBase();
  const todayIso = isoDate(today);
  const seesAnswers = viewer.access.kind !== 'none';
  const mplusShown = useTeamFeatures(useTeam().id).data?.mplus ?? true;
  const mine = (night: RaidNight) =>
    viewer.me
      ? statusFor(
          viewer.me,
          night,
          answers.find((a) => a.player_id === viewer.me!.id && a.raid_date === night.date)
        )
      : null;

  type Entry = { date: string; night: RaidNight | null; cancelled: CancelledNight | null; group: GroupRow | null };
  // The M+ groups still to come, on the viewer's own date for their start (#1529).
  const monthGroups = upcoming(groups, today).filter((g) => {
    const date = localDateOf(g.starts_at);
    return date >= isoDate(new Date(year, month, 1)) && date <= isoDate(new Date(year, month + 1, 0));
  });
  const entries: Entry[] = [
    ...nights.map((night) => ({ date: night.date, night, cancelled: null, group: null })),
    ...cancelled.map((c) => ({ date: c.date, night: null, cancelled: c, group: null })),
    ...monthGroups.map((g) => ({ date: localDateOf(g.starts_at), night: null, cancelled: null, group: g }))
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.group ? 1 : 0) - (b.group ? 1 : 0));
  const nextUp = viewer.me ? nights.find((n) => n.date >= todayIso) : undefined;

  const chip = (entry: Entry) => {
    if (entry.group) {
      const g = entry.group;
      return (
        <Link
          className="night-chip night-mplus"
          to={`${base}/mplus#group-${g.id}`}
          aria-label={`${shortDay(entry.date)}, M+ group, ${formatInstantTime(g.starts_at)}, ${keyLabel(g)}`}
        >
          <span className="night-chip-row">
            <span className="night-title">M+ group</span>{' '}
            <span className="night-time">{formatInstantTime(g.starts_at)}</span>
          </span>{' '}
          <span className="night-difficulty">{keyLabel(g)}</span>
        </Link>
      );
    }
    if (entry.cancelled) {
      return (
        <Link
          className="night-chip night-cancelled"
          to={`${base}?date=${entry.date}`}
          aria-label={`${shortDay(entry.date)}, Raid night, ${startTime(entry.cancelled)}, Cancelled`}
        >
          {/* The spaces between pieces keep their words apart for voice
              control: the label has to contain the visible words in order. */}
          <span className="night-chip-row">
            <span className="night-title">Raid night</span>{' '}
            <span className="night-time">{startTime(entry.cancelled)}</span>
          </span>{' '}
          <span className="night-cancelled-label">Cancelled</span>
        </Link>
      );
    }
    const night = entry.night!;
    const counts = seesAnswers ? monthCounts(players, night, answers) : null;
    const status = mine(night);
    const { title, titleClass, word, level } = nightHeading(night);
    const label = [
      shortDay(night.date),
      title,
      startTime(night),
      word,
      level?.label,
      counts ? `${comingOf(counts.in, night).text} available${counts.out ? `, ${counts.out} out` : ''}` : null,
      // In brackets, so the visible words stay a run the label contains.
      status ? `${status.label} (your answer)` : null
    ]
      .filter(Boolean)
      .join(', ');
    return (
      <Link
        className={`night-chip${night.optional ? ' night-optional' : night.extra ? ' night-extra' : ''}${
          night.date < todayIso ? ' night-past' : ''
        }`}
        to={`${base}?date=${night.date}`}
        aria-label={label}
        data-date={night.date}
      >
        <span className="night-chip-row">
          <span className={`night-title ${titleClass}`.trim()}>{title}</span>{' '}
          <span className="night-time">{startTime(night)}</span>
        </span>{' '}
        {word && <span className="night-difficulty">{word}</span>}{' '}
        {level && <span className={`night-difficulty ${level.className}`}>{level.label}</span>}{' '}
        {counts && (
          <span className="night-count num">
            <b className={comingOf(counts.in, night).over ? 'over-cap' : undefined}>
              {comingOf(counts.in, night).text}
            </b>{' '}
            available
            {counts.out ? ` · ${counts.out} out` : ''}
          </span>
        )}{' '}
        {status && (
          <span className="night-mine" data-status={status.label}>
            <Pill kind={status.kind}>{status.label}</Pill>
          </span>
        )}
      </Link>
    );
  };

  // The grid: the month's days under their weekdays, with the days either
  // side greyed out to fill the weeks.
  const first = new Date(year, month, 1);
  const days: { date: string; day: number; inMonth: boolean }[] = [];
  const start = new Date(year, month, 1 - first.getDay());
  const length = Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  for (let i = 0; i < length; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    days.push({ date: isoDate(d), day: d.getDate(), inMonth: d.getMonth() === month });
  }

  const nextStatus = nextUp ? mine(nextUp) : null;
  const nextCounts = nextUp && seesAnswers ? nightView(players, nextUp, answers).counts : null;

  return (
    <>
      {!viewer.signedIn && <p className="card calendar-note">Sign in to see who’s coming and to give your answer.</p>}
      {viewer.signedIn && !seesAnswers && viewer.ready && (
        <p className="card calendar-note">Only this team’s raiders and officers can see who’s coming.</p>
      )}

      {nextUp && nextStatus && (
        <section className="card next-raid" aria-labelledby="next-raid-title">
          <h2 id="next-raid-title" className="eyebrow">
            Your next raid
          </h2>
          <span className="next-raid-when">
            {shortDay(nextUp.date)} · {startTime(nextUp)}
            {difficultyOf(nextUp) && (
              <>
                {' · '}
                <span className={difficultyOf(nextUp)!.className}>{difficultyOf(nextUp)!.label}</span>
              </>
            )}
          </span>
          <Pill kind={nextStatus.kind}>{nextStatus.label}</Pill>
          {nextCounts && (
            <span className="text-muted num">
              {comingOf(nextCounts.in, nextUp).text} available
              {nextCounts.flagged ? ` (${nextCounts.flagged} late or unsure)` : ''} · {nextCounts.out} out
            </span>
          )}
          <span className="grow" />
          <Link className="button" to={`${base}?date=${nextUp.date}`}>
            Open night
          </Link>
        </section>
      )}

      <section className="card month-grid-card" aria-label={`Raid nights in ${monthLabel(year, month)}`}>
        <div className="month-weekdays" aria-hidden="true">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="month-grid">
          {days.map((d) => (
            <div
              key={d.date}
              className={`month-day${d.inMonth ? '' : ' month-day-other'}${d.date === todayIso ? ' month-day-today' : ''}`}
            >
              <span className="month-daynum num" aria-hidden="true">
                {d.day}
              </span>
              {d.date === todayIso && <span className="visually-hidden">Today</span>}
              {d.inMonth &&
                entries
                  .filter((e) => e.date === d.date)
                  .map((e, i) => (
                    <div key={i} className="month-day-night">
                      {chip(e)}
                    </div>
                  ))}
              {officerTools &&
                d.inMonth &&
                d.date >= todayIso &&
                !entries.some((e) => e.date === d.date && !e.group) && (
                  <Link
                    className="month-day-add"
                    to={`${base}?date=${d.date}`}
                    aria-label={`Add a raid night on ${shortDay(d.date)}`}
                  >
                    <Icon name="plus" size={14} />
                  </Link>
                )}
            </div>
          ))}
        </div>
      </section>

      {/* On a phone the grid is a list of the month's nights. */}
      <ol className="card month-list" aria-label={`Raid nights in ${monthLabel(year, month)}`}>
        {entries.map((e, i) => {
          const showToday = e.date >= todayIso && (i === 0 || entries[i - 1]!.date < todayIso);
          const d = new Date(`${e.date}T00:00:00`);
          return (
            <li key={`${e.date}-${i}`} className="month-list-item">
              {showToday && e.date !== todayIso && (
                <span className="month-list-today">Today, {shortDay(todayIso)}</span>
              )}
              <div className="month-list-row">
                <span className="month-list-date" aria-hidden="true">
                  <small>{WEEKDAYS[d.getDay()]}</small>
                  <b className={`num${e.date === todayIso ? ' is-today' : ''}`}>{d.getDate()}</b>
                </span>
                {chip(e)}
              </div>
            </li>
          );
        })}
        {!entries.length && <li className="text-dim month-list-empty">No raid nights this month.</li>}
      </ol>

      <ul className="calendar-legend">
        <li>
          <span className="legend-edge" aria-hidden="true" />
          Raid night
        </li>
        <li>
          <span className="legend-edge legend-optional" aria-hidden="true" />
          Optional night: say if you’re coming
        </li>
        <li>
          <span className="legend-edge legend-extra" aria-hidden="true" />
          Extra night
        </li>
        {mplusShown && (
          <li>
            <span className="legend-edge legend-mplus" aria-hidden="true" />
            M+ group
          </li>
        )}
        {seesAnswers && (
          <>
            <li>
              <Mark kind="in" />
              Present
            </li>
            <li>
              <Mark kind="flag" />
              Late, leaving early or tentative
            </li>
            <li>
              <Mark kind="out" />
              Absent
            </li>
          </>
        )}
      </ul>
    </>
  );
}

// A raid night

function NightPage({ date, view }: { date: string; view: NightTab }) {
  const team = useTeam();
  const base = useCalendarBase();
  const day = new Date(`${date}T00:00:00`);
  // A month either side, to find the previous and next raid nights.
  const from = firstOfMonth(day.getFullYear(), day.getMonth() - 1);
  const to = lastOfMonth(day.getFullYear(), day.getMonth() + 1);
  const schedule = useSchedule(team.id);
  const changes = useScheduleChanges(team.id, from, to);
  const roster = useRosterPlayers(team.id);
  const viewer = useViewer(roster.data);
  const answers = useAnswers(team.id, date, date, viewer.access, viewer.ready);
  const page = bothQueries(bothQueries(schedule, changes), bothQueries(roster, answers));

  const found =
    schedule.isSuccess && changes.isSuccess
      ? nightsBetween(
          schedule.data.rules,
          changes.data.changes,
          from,
          to,
          schedule.data.teamDefault,
          changes.data.titles
        )
      : null;
  const night = found?.nights.find((n) => n.date === date) ?? null;
  const heading = night ? nightHeading(night) : null;
  const level = heading?.level ?? null;
  const { previous, next } = neighbours(found?.nights ?? [], date);
  const touch = useTouchScreen();
  // Schedule changes (#1361): an officer on a computer, and only for today on.
  const [todayIso] = useState(() => isoDate(new Date()));
  const changesSchedule = viewer.schedules && !touch && date >= todayIso;

  return (
    <section className="page calendar-page night-page" aria-labelledby="page-title">
      <Link className="back-link" to={`${base}?month=${monthParam(day.getFullYear(), day.getMonth())}`}>
        <Icon name="chevronLeft" size={14} />
        {monthLabel(day.getFullYear(), day.getMonth())}
      </Link>
      <div className="night-head">
        <div className="page-header">
          <h1 id="page-title">{longDay(date)}</h1>
          <p className="text-muted page-subtitle">
            {night && heading && (
              <>
                {timeRange(night)} · <span className={heading.titleClass || undefined}>{heading.title}</span>
                {heading.word && ` · ${heading.word}`}
                {level && (
                  <>
                    {' · '}
                    <span className={level.className}>{level.label}</span>
                  </>
                )}
              </>
            )}
            {!night && (found ? 'No raid' : ' ')}
          </p>
        </div>
        <nav className="night-nav" aria-label="Raid nights">
          <NightStep base={base} date={previous} direction="previous" view={view} />
          <NightStep base={base} date={next} direction="next" view={view} />
        </nav>
      </div>

      <DataState query={page} label="this raid night">
        {([, [players, rows]]) => {
          if (!night) {
            const cancelled = found?.cancelled.find((c) => c.date === date);
            if (cancelled) return <CancelledNightCard cancelled={cancelled} officer={changesSchedule} />;
            return (
              <>
                <p className="card calendar-note">The team has no raid on this date.</p>
                {changesSchedule && <AddNightForm date={date} teamMemberId={viewer.teamMemberId} />}
              </>
            );
          }
          if (viewer.access.kind === 'none') {
            return (
              <p className="card calendar-note">
                {viewer.signedIn
                  ? 'Only this team’s raiders and officers can see who’s coming.'
                  : 'Sign in to see who’s coming and to give your answer.'}
              </p>
            );
          }
          return (
            <>
              {changesSchedule && <NightOfficerBar night={night} teamMemberId={viewer.teamMemberId} />}
              <Night night={night} viewer={viewer} players={players} answers={rows} view={view} />
            </>
          );
        }}
      </DataState>
    </section>
  );
}

// Stepping to another night keeps the tab: from the lineup, the next night's
// lineup.
function NightStep({
  base,
  date,
  direction,
  view
}: {
  base: string;
  date: string | null;
  direction: 'previous' | 'next';
  view: NightTab;
}) {
  const icon = <Icon name={direction === 'previous' ? 'chevronLeft' : 'chevronRight'} />;
  const word = direction === 'previous' ? 'Previous' : 'Next';
  if (!date) {
    return (
      <span className="night-step">
        <span className="button icon-only" aria-disabled="true" role="link" aria-label={`${word} raid night: none`}>
          {icon}
        </span>
      </span>
    );
  }
  return (
    <span className={`night-step night-step-${direction}`}>
      {direction === 'previous' && <span className="night-step-date">{shortDay(date)}</span>}
      <Link
        className="button icon-only"
        to={`${base}?date=${date}${viewParam(view)}`}
        aria-label={`${word} raid night: ${shortDay(date)}`}
      >
        {icon}
      </Link>
      {direction === 'next' && <span className="night-step-date">{shortDay(date)}</span>}
    </span>
  );
}

function Night({
  night,
  viewer,
  players,
  answers,
  view
}: {
  night: RaidNight;
  viewer: Viewer;
  players: PlayerRow[];
  answers: Answer[];
  view: NightTab;
}) {
  const touch = useTouchScreen();
  const base = useCalendarBase();
  // Officer changes need a computer (Kat, 2026-09-16).
  const officerTools = viewer.officer && !touch;

  // The boss lineup (#1216): officers change it on any device, the one
  // exception to edits needing a computer (#1681), and the team's raiders see
  // it read-only. A WoW: Forever night has no lineup yet (Kat, 2026-12-05):
  // its bosses aren't the retail ones the lineup lists.
  const forever = useTeam().game === 'forever';
  // Default lineup (#2018): for whoever may see Boss groups; anyone else opening
  // its address gets Who's coming.
  const seesGroups = usePageCan().can('viewGroups');
  const tab = view === 'groups' && !seesGroups ? 'coming' : view;
  if ((viewer.officer || viewer.me) && !forever) {
    return (
      <>
        <nav className="night-tabs" aria-label="Night views">
          <Link to={`${base}?date=${night.date}`} aria-current={tab === 'coming' ? 'page' : undefined}>
            Who’s coming
          </Link>
          <Link to={`${base}?date=${night.date}&view=lineup`} aria-current={tab === 'lineup' ? 'page' : undefined}>
            Tonight’s lineup
          </Link>
          {seesGroups && (
            <Link to={`${base}?date=${night.date}&view=groups`} aria-current={tab === 'groups' ? 'page' : undefined}>
              Default lineup
            </Link>
          )}
        </nav>
        {tab === 'lineup' ? (
          <BossLineup night={night} players={players} answers={answers} canEdit={viewer.officer} />
        ) : tab === 'groups' ? (
          <UsualGroups />
        ) : (
          <Coming night={night} viewer={viewer} players={players} answers={answers} officerTools={officerTools} />
        )}
      </>
    );
  }
  return <Coming night={night} viewer={viewer} players={players} answers={answers} officerTools={false} />;
}

function Coming({
  night,
  viewer,
  players,
  answers,
  officerTools
}: {
  night: RaidNight;
  viewer: Viewer;
  players: PlayerRow[];
  answers: Answer[];
  officerTools: boolean;
}) {
  const view = nightView(players, night, answers);
  const [now] = useState(() => new Date());
  const [editing, setEditing] = useState<NightRow | null>(null);
  const mine = viewer.me
    ? {
        player: viewer.me,
        answer: answers.find((a) => a.player_id === viewer.me!.id && a.raid_date === night.date) ?? null
      }
    : null;
  // The bench has nothing to answer on a normal night; the database refuses it too.
  const canAnswer = mine && !(mine.player.is_bench && !night.optional);

  const row = (r: NightRow) => (
    <li key={r.player.id} className={`night-row${r.status.kind === 'apart' ? ' night-row-apart' : ''}`}>
      <span className="night-name" style={{ color: classColor(r.player.classes_specs?.class ?? '') }}>
        {r.name}
      </span>
      {r.status.kind === 'in' && !r.status.answered ? (
        <span className="night-status" title={PRESENT}>
          <Mark kind="in" />
          <span className="visually-hidden">{PRESENT}</span>
        </span>
      ) : (
        <span className="night-status">
          <Pill kind={r.status.kind}>{r.status.label}</Pill>
        </span>
      )}
      {officerTools && <EditButton name={r.name} onClick={() => setEditing(r)} />}
    </li>
  );

  return (
    <>
      {viewer.me && <YourBosses night={night} me={viewer.me} className="your-bosses-narrow" />}
      <div className="night-layout">
        <aside className="card night-rail" aria-label="Your answer and tonight’s numbers">
          {canAnswer && mine && <OwnAnswer night={night} answer={mine.answer} />}
          <section aria-labelledby="tonight-title" className="rail-section">
            {/* The total coming heads the panel; each row below is its own
                group, so the rows add up to the roster (Kat, 2026-10-06). */}
            <div className="tonight-head">
              <h2 id="tonight-title" className="eyebrow">
                Tonight
              </h2>
              <span className="tonight-total num">
                {comingOf(view.counts.in, night).text} available
                {comingOf(view.counts.in, night).over > 0 && (
                  <span className="over-cap"> · {comingOf(view.counts.in, night).over} over the raid's size</span>
                )}
              </span>
            </div>
            <dl className="night-counts">
              <Count kind="in" label="On time" value={view.counts.in - view.counts.flagged} />
              <Count kind="flag" label="Late, leaving early or tentative" value={view.counts.flagged} />
              <Count kind="out" label="Out" value={view.counts.out} />
              <Count kind="apart" label="Bench" value={view.counts.apart} />
            </dl>
          </section>
          {view.latest.length > 0 && (
            <section aria-labelledby="latest-title" className="rail-section">
              <h2 id="latest-title" className="eyebrow">
                Latest answers
              </h2>
              <p className="text-dim">{localTimeZoneNote()}</p>
              <ul className="latest-list">
                {view.latest.map((r) => (
                  <li key={r.player.id}>
                    <span className="latest-row">
                      <span className="night-name" style={{ color: classColor(r.player.classes_specs?.class ?? '') }}>
                        {r.name}
                      </span>
                      <Pill kind={r.status.kind}>{r.status.label}</Pill>
                    </span>
                    <time className="text-dim" dateTime={r.updatedAt!} title={formatInstant(r.updatedAt)}>
                      {ago(r.updatedAt!, now)}
                    </time>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        <div className="night-main">
          {viewer.me && <YourBosses night={night} me={viewer.me} className="your-bosses-wide" />}
          <section className="card heads-up" aria-labelledby="heads-up-title">
            <h2 id="heads-up-title" className="eyebrow">
              Heads up
            </h2>
            <div className="heads-up-groups">
              <HeadsUpGroup
                title="Out"
                kind="out"
                rows={view.headsUp.out}
                officerTools={officerTools}
                onEdit={setEditing}
              />
              <HeadsUpGroup
                title="Late, leaving early or tentative"
                kind="flag"
                rows={view.headsUp.flagged}
                officerTools={officerTools}
                onEdit={setEditing}
              />
            </div>
          </section>

          <div className="role-columns">
            {view.groups.map((g) => (
              <section key={g.role} className="card role-column" aria-labelledby={`role-${g.role}`}>
                <h2 id={`role-${g.role}`} className="role-title">
                  {g.label}
                  <span className="text-muted num" aria-label={`${g.coming} of ${g.total} available`}>
                    {g.coming}/{g.total}
                  </span>
                </h2>
                <ul className="night-rows">{g.rows.map(row)}</ul>
                {g.apart.length > 0 && (
                  <>
                    <h3 className="visually-hidden">{g.label}: bench</h3>
                    <ul className="night-rows night-rows-apart">{g.apart.map(row)}</ul>
                  </>
                )}
              </section>
            ))}
          </div>
        </div>

        {editing && <OfficerDialog row={editing} night={night} onClose={() => setEditing(null)} />}
      </div>
    </>
  );
}

function Count({ kind, label, value }: { kind: Kind; label: string; value: number }) {
  return (
    <div className="night-count-row" data-kind={kind}>
      <dt>
        <Mark kind={kind} />
        {label}
      </dt>
      <dd className="num">{value}</dd>
    </div>
  );
}

function HeadsUpGroup({
  title,
  kind,
  rows,
  officerTools,
  onEdit
}: {
  title: string;
  kind: Kind;
  rows: NightRow[];
  officerTools: boolean;
  onEdit: (row: NightRow) => void;
}) {
  const id = useId();
  return (
    <div className="heads-up-group">
      <h3 id={id} className="heads-up-title">
        <Mark kind={kind} />
        {title}
        <span className="text-muted num">{rows.length}</span>
      </h3>
      {rows.length ? (
        <ul className="heads-up-list" aria-labelledby={id}>
          {rows.map((r) => (
            <li key={r.player.id} className={`heads-up-item heads-up-${kind}`}>
              <span className="heads-up-line">
                <span className="night-name" style={{ color: classColor(r.player.classes_specs?.class ?? '') }}>
                  {r.name}
                </span>
                <span className="text-dim heads-up-role">
                  {ROLE_WORD[r.role]} · {r.player.classes_specs?.spec}
                </span>
                <span className="grow" />
                <Pill kind={r.status.kind}>{r.status.label}</Pill>
                {officerTools && <EditButton name={r.name} onClick={() => onEdit(r)} />}
              </span>
              {r.note && <span className="heads-up-note">“{r.note}”</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-dim heads-up-empty">Nobody</p>
      )}
    </div>
  );
}

const ROLE_WORD = { Tank: 'Tank', Heal: 'Healer', Melee: 'Melee', Ranged: 'Ranged' } as const;

function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-button edit-button" aria-label={`Change ${name}’s answer`} onClick={onClick}>
      <Icon name="edit" size={13} />
    </button>
  );
}

// The reader's own answer. Present clears it back to the default; anything
// else needs a note so officers know why (Attending on an optional night
// does not).
function OwnAnswer({ night, answer }: { night: RaidNight; answer: Answer | null }) {
  const team = useTeam();
  const { announce } = useStatus();
  const save = useSetOwnAnswer(team.id);
  const id = useId();
  const off = useRsvpOff(team.id);
  const choices = [...(night.optional ? [ATTENDING] : [PRESENT]), ...offeredAnswers(off)];
  // #1932: an answer the team has since turned off stays saved and shown, and
  // the raider is asked to answer again rather than having it changed for them.
  const retired = answer !== null && off.includes(answer.status);
  // What the raider picked; until they pick, the saved answer, or nothing when it was turned off.
  const [picked, setPicked] = useState<string | null>(null);
  const choice = picked ?? (retired ? '' : (answer?.status ?? (night.optional ? '' : PRESENT)));
  const setChoice = setPicked;
  const [note, setNote] = useState(answer?.note ?? '');
  const [missing, setMissing] = useState(false);
  const noteNeeded = choice !== PRESENT && choice !== ATTENDING && choice !== '';
  const unchanged = choice === (answer?.status ?? (night.optional ? '' : PRESENT)) && note === (answer?.note ?? '');

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!choice || (noteNeeded && !note.trim())) {
      setMissing(true);
      return;
    }
    setMissing(false);
    const status = choice === PRESENT ? null : choice;
    save.mutate(
      { date: night.date, status, note: note.trim(), teamKey: team.key },
      {
        onSuccess: () => {
          if (status === null) setNote('');
          announce('success', `Saved: ${answerLabel(choice)} for ${shortDay(night.date)}.`);
        }
      }
    );
  };

  return (
    <form className="rail-section own-answer" onSubmit={onSubmit} noValidate>
      <fieldset>
        <legend className="eyebrow">Your answer</legend>
        {retired && (
          <p className="text-muted" role="status">
            Your answer, {answerLabel(answer.status)}, is no longer offered for this team. Please choose another.
          </p>
        )}
        <div className="answer-choices">
          {choices.map((c) => (
            <label key={c} className={`answer-choice${choice === c ? ' is-chosen' : ''}`}>
              <input
                type="radio"
                name={`${id}-answer`}
                value={c}
                checked={choice === c}
                onChange={() => setChoice(c)}
              />
              <Mark kind={c === PRESENT || c === ATTENDING ? 'in' : c === 'Absent' ? 'out' : 'flag'} />
              {answerLabel(c)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-note`}>
          {noteNeeded ? 'Note for officers (required)' : 'Note (optional)'}
        </label>
        <input
          id={`${id}-note`}
          className="input"
          value={note}
          aria-invalid={missing && noteNeeded && !note.trim()}
          disabled={choice === PRESENT}
          placeholder={noteNeeded ? 'For example, work runs late' : undefined}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      {missing && (
        <p className="form-error" role="alert">
          {choice ? 'A note is required so officers know why.' : 'Choose your answer.'}
        </p>
      )}
      {save.isError && (
        <p className="form-error" role="alert">
          That did not save: {save.error.message}
        </p>
      )}
      <button type="submit" className="button button-primary" disabled={save.isPending || unchanged}>
        {save.isPending ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}

// An officer changing a raider's answer when they forgot to.
function OfficerDialog({ row, night, onClose }: { row: NightRow; night: RaidNight; onClose: () => void }) {
  const team = useTeam();
  const { announce } = useStatus();
  const save = useOfficerSetAnswer(team.id);
  const id = useId();
  const current = row.status.answered ? row.status.label : null;
  const off = useRsvpOff(team.id);
  const choices = [...(night.optional ? [ATTENDING] : []), ...offeredAnswers(off)];
  const [choice, setChoice] = useState('');
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const run = (status: string | null) =>
    save.mutate(
      { date: night.date, playerId: row.player.id, status, note: note.trim(), teamKey: team.key },
      {
        onSuccess: () => {
          announce(
            'success',
            status === null
              ? `Cleared ${row.name}’s answer for ${shortDay(night.date)}.`
              : `Saved: ${row.name} is ${answerLabel(status)} for ${shortDay(night.date)}.`
          );
          onClose();
        }
      }
    );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!choice || !note.trim()) {
      setMissing(true);
      return;
    }
    run(choice);
  };

  return (
    <Dialog title={`Change ${row.name}’s answer`} onClose={onClose} busy={save.isPending}>
      <form className="officer-answer" onSubmit={onSubmit} noValidate>
        <p className="text-muted">
          {longDay(night.date)} · {nightTitle(night)} · {row.player.classes_specs?.spec}{' '}
          {row.player.classes_specs?.class}
        </p>
        <p className="officer-current">
          Right now: <Pill kind={row.status.kind}>{row.status.label}</Pill>
          {!current && <span className="text-dim"> (they haven’t answered)</span>}
        </p>
        <fieldset>
          <legend className="field-label">New answer</legend>
          <div className="answer-choices answer-choices-stacked">
            {choices.map((c) => (
              <label key={c} className={`answer-choice${choice === c ? ' is-chosen' : ''}`}>
                <input
                  type="radio"
                  name={`${id}-answer`}
                  value={c}
                  checked={choice === c}
                  onChange={() => setChoice(c)}
                />
                <Mark kind={c === ATTENDING ? 'in' : c === 'Absent' ? 'out' : 'flag'} />
                {answerLabel(c)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-note`}>
            Reason (required, the raider sees it)
          </label>
          <input
            id={`${id}-note`}
            className="input"
            value={note}
            aria-invalid={missing && !note.trim()}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        {missing && (
          <p className="form-error" role="alert">
            {choice ? 'A note is required so the raider knows why.' : 'Choose their new answer.'}
          </p>
        )}
        {save.isError && (
          <p className="form-error" role="alert">
            That did not save: {save.error.message}
          </p>
        )}
        <div className="dialog-actions">
          {current && (
            <button type="button" className="button" disabled={save.isPending} onClick={() => run(null)}>
              Clear their answer
            </button>
          )}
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
