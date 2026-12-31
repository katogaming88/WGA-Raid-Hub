import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { ItemLink } from '../components/ItemLink';
import { PageArt } from '../components/PageArt';
import { DataState } from '../components/DataState';
import { charactersOn, useAccess } from '../auth/access';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { useCurrentSeason } from '../profile/useProfile';
import { useRosterPlayers } from '../roster/useRoster';
import type { PlayerRow } from '../roster/roster';
import type { SeasonWindow } from '../profile/profile';
import { lootFeed, mainSpecCount, raiderCount, searchFeed, type FeedRow } from './home';
import { killDate, pullsText, raidCards, type DifficultyLine, type RaidCard } from './progression';
import { comingOf, longDay, monthCounts, nightHeading, nightsBetween, timeRange } from '../calendar/calendar';
import { calendarMonth, isoDate, raidNights, WEEKDAYS, type CalendarMonth } from '../calendar/nights';
import { useAnswers, useSchedule, useScheduleChanges } from '../calendar/useCalendar';
import { useViewer } from '../calendar/useViewer';
import { calendarDay, isoDateShort } from '../lib/dates';
import { useCalendarMonth, useRaidProgression, useSeasonLoot } from './useHome';
import { useTeamFeatures } from '../settings/features';
import { SettingsGroup } from '../settings/SettingRows';
import '../settings/settings.css';
import './home.css';
import { SignupButton } from '../signup/SignupButton';
import { OpenRosterJoin } from '../join/OpenRosterJoin';

// The team's Home page (#1102): raiders and items in the header, raid progression, this month's
// calendar, the next raid night and the recent loot feed, checked against the current site's
// landing view in tests/browser-app/home.test.js. The live stream widget sits
// in the shell, on every team page.
export function HomePage() {
  const team = useTeam();
  const season = useCurrentSeason(team.id);
  const players = useRosterPlayers(team.id);
  const loot = useSeasonLoot(team.id, season.data ?? null);
  const page = bothQueries(bothQueries(season, players), loot);
  const lootOn = useTeamFeatures(team.id).data?.loot ?? true;
  // The season, then how many raiders and items it has (#2048).
  const facts: string[] = [];
  if (season.data?.name) facts.push(season.data.name);
  if (page.isSuccess) {
    const [[seasonWindow, roster], awards] = page.data;
    facts.push(counted(raiderCount(roster), 'raider'));
    if (lootOn) facts.push(`${counted(mainSpecCount(lootFeed(awards, seasonWindow)), 'item')} this season`);
  }

  return (
    <section className="page home-page" aria-labelledby="page-title">
      {/* The art is retail's. */}
      {team.game === 'retail' && <PageArt />}
      <div className="page-header">
        <h1 id="page-title">{team.name}</h1>
        {facts.length > 0 && (
          <p className="text-muted page-subtitle home-facts">
            {facts.map((fact, i) => (
              <Fragment key={fact}>
                {i > 0 && ' · '}
                <span>{fact}</span>
              </Fragment>
            ))}
          </p>
        )}
        <SignupButton />
      </div>
      <OpenRosterJoin />

      <DataState query={page} label="the team’s season">
        {([[seasonWindow, roster], awards]) => (
          <Home season={seasonWindow} roster={roster} feed={lootFeed(awards, seasonWindow)} lootOn={lootOn} />
        )}
      </DataState>
    </section>
  );
}

const counted = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// A team with Loot switched off (#2021) shows no loot count or feed, and a WoW:
// Forever team no raid progression, which reads retail's raids.
function Home({
  season,
  roster,
  feed,
  lootOn
}: {
  season: SeasonWindow;
  roster: PlayerRow[];
  feed: FeedRow[];
  lootOn: boolean;
}) {
  const team = useTeam();
  return (
    <div className="home-grid">
      {team.game === 'retail' && <Progression />}
      <div className="home-side">
        <Calendar roster={roster} />
        <NextRaidNight roster={roster} />
      </div>
      {lootOn && (
        <div className="home-loot">
          <RecentLoot season={season} feed={feed} />
        </div>
      )}
    </div>
  );
}

// Raid progression

function Progression() {
  const team = useTeam();
  const progression = useRaidProgression(team.id);

  // No raids listed for the season: nothing to show, as today.
  if (progression.isSuccess && progression.data.raids.length === 0) return null;

  return (
    <div className="home-progression">
      <SettingsGroup title="Raid progression">
        <DataState query={progression} label="raid progression">
          {({ raids, rows }) => (
            <div className="raid-list">
              {raidCards(raids, rows).map((raid, i) => (
                <Raid key={`${i}-${raid.name}`} raid={raid} />
              ))}
            </div>
          )}
        </DataState>
      </SettingsGroup>
    </div>
  );
}

function Raid({ raid }: { raid: RaidCard }) {
  const { score, bar } = raid;
  return (
    <article className="raid">
      <header className="raid-header">
        <h3 className="raid-name">{raid.name}</h3>
        <span className="raid-scores">
          {score.heroic !== null && (
            <span className="raid-score difficulty difficulty-heroic" data-difficulty="heroic">
              Heroic{' '}
              <span className="num">
                {score.heroic}/{score.total}
              </span>
            </span>
          )}
          {score.mythic !== null && (
            <span className="raid-score difficulty difficulty-mythic" data-difficulty="mythic">
              Mythic{' '}
              <span className="num">
                {score.mythic}/{score.total}
              </span>
            </span>
          )}
        </span>
      </header>
      {/* The score above says the same in words. */}
      {bar && (
        <div className="raid-bar" aria-hidden="true">
          <div className={`raid-bar-fill raid-bar-${bar.difficulty}`} style={{ width: `${bar.pct}%` }} />
        </div>
      )}
      {raid.aotc && (
        <p className="raid-aotc">
          Ahead of the Curve <time dateTime={raid.aotc}>{killDate(raid.aotc)}</time>
        </p>
      )}
      {raid.bosses.length > 0 && (
        <table className="boss-table">
          <thead>
            <tr>
              <th scope="col" colSpan={2}>
                Boss
              </th>
              <th scope="col" className="difficulty difficulty-heroic">
                Heroic
              </th>
              <th scope="col" className="difficulty difficulty-mythic">
                Mythic
              </th>
            </tr>
          </thead>
          <tbody>
            {raid.bosses.map((boss) => (
              <tr key={boss.number} className="boss">
                <td className="boss-number num">{boss.number}</td>
                <th scope="row">
                  {boss.encounterId !== null ? (
                    <Link className="boss-name" to={`progression/${boss.encounterId}`}>
                      {boss.name}
                    </Link>
                  ) : (
                    <span className="boss-name">{boss.name}</span>
                  )}
                </th>
                <BossCell difficulty="heroic" line={boss.heroic} />
                <BossCell difficulty="mythic" line={boss.mythic} />
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}

// "Apr 2  12 pulls" once killed, "best 3.2%  17 pulls" before that.
function BossCell({ difficulty, line }: { difficulty: 'mythic' | 'heroic'; line: DifficultyLine | null }) {
  if (!line) return <td className="text-dim">–</td>;
  const pulls = pullsText(line);
  return (
    <td>
      <span className="boss-line" data-difficulty={difficulty}>
        {line.date ? (
          <span>
            <span className="visually-hidden">Killed </span>
            <time dateTime={line.date}>{isoDateShort(line.date)}</time>
          </span>
        ) : (
          line.best !== null && <span className="boss-best text-muted">best {line.best}%</span>
        )}
        {pulls &&
          (line.link ? (
            <a className="boss-pulls" href={line.link} target="_blank" rel="noopener">
              {pulls}
              <span className="visually-hidden"> (Warcraft Logs, opens in a new tab)</span>
            </a>
          ) : (
            <span className="boss-pulls">{pulls}</span>
          ))}
      </span>
    </td>
  );
}

// Calendar

function Calendar({ roster }: { roster: PlayerRow[] }) {
  const { guild } = useAddress();
  const team = useTeam();
  const access = useAccess();
  const [today] = useState(() => new Date());
  const year = today.getFullYear();
  const month = today.getMonth();

  // The reader's own characters on this team that are on the roster: their
  // answers colour the days. Signed out, there are none.
  const onRoster = roster.filter((p) => p.classes_specs?.role);
  const mine = charactersOn(access.data, team.id)
    .map((c) => c.playerId)
    .filter((id) => onRoster.some((p) => p.id === id));
  // Signed in, wait to know who the reader is rather than read the month twice.
  const knowsWho = !(access.isPending && access.fetchStatus !== 'idle');
  const calendar = useCalendarMonth(team.id, year, month, mine, knowsWho);
  const counts = { roster: onRoster.length, bench: onRoster.filter((p) => p.is_bench).length };
  const base = `/g/${guild.key}/t/${team.key}/calendar`;

  return (
    <div className="home-calendar">
      <SettingsGroup title="Calendar" note={<Link to={base}>View full calendar</Link>}>
        <DataState query={calendar} label="the raid calendar">
          {({ schedule, exceptions, mine: answers }) => (
            <MonthGrid
              month={calendarMonth(year, month, raidNights(schedule, exceptions, year, month), counts, answers, today)}
              dayHref={(date) => `${base}?date=${date}`}
            />
          )}
        </DataState>
      </SettingsGroup>
    </div>
  );
}

function MonthGrid({ month, dayHref }: { month: CalendarMonth; dayHref: (date: string) => string }) {
  return (
    <div className="cal">
      <p className="cal-month">{month.label}</p>
      <div className="cal-grid">
        {WEEKDAYS.map((d) => (
          <span key={d} className="cal-weekday" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: month.offset }, (_, i) => (
          <span key={`pad-${i}`} className="cal-pad" aria-hidden="true" />
        ))}
        {month.days.map((day) => {
          const className = `cal-day${day.raid ? ' cal-day-raid' : ''}${day.today ? ' cal-day-today' : ''}`;
          if (!day.raid) {
            return (
              <span key={day.date} className={className} aria-hidden="true">
                <span className="cal-daynum">{day.day}</span>
              </span>
            );
          }
          const [y, m, d] = day.date.split('-').map(Number);
          const label = [
            calendarDay(new Date(y!, m! - 1, d!), 'long'),
            // Straight after the date and written as shown ("18/20"), so the
            // label contains the cell's visible text in order, for voice control.
            day.raid.count ? `${day.raid.count} raiders expected` : null,
            day.today ? 'today' : null,
            day.raid.status
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <span key={day.date} className="cal-cell">
              <Link
                to={dayHref(day.date)}
                className={className}
                aria-label={label}
                aria-current={day.today ? 'date' : undefined}
              >
                <span className="cal-daynum">{day.day}</span>{' '}
                {day.raid.count && <span className="cal-count num">{day.raid.count}</span>}
                <span className={`cal-marker cal-marker-${day.raid.tone}`} title={day.raid.status} />
              </Link>
            </span>
          );
        })}
      </div>
      <ul className="cal-legend">
        {month.legend.map((item) => (
          <li key={item.label}>
            {item.tone && <span className={`cal-marker cal-marker-${item.tone}`} aria-hidden="true" />}
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Next raid night (#2048): the first night from today, counting today, within
// two weeks, as Guild home says it. How many are available reads as it does on
// the Calendar page, for whoever may see the team's answers there.

function NextRaidNight({ roster }: { roster: PlayerRow[] }) {
  const { guild } = useAddress();
  const team = useTeam();
  const [today] = useState(() => new Date());
  const from = isoDate(today);
  const to = isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14));
  const viewer = useViewer(roster);
  const schedule = useSchedule(team.id);
  const changes = useScheduleChanges(team.id, from, to);
  const answers = useAnswers(team.id, from, to, viewer.access, viewer.ready);

  return (
    <SettingsGroup title="Next raid night">
      <DataState query={bothQueries(bothQueries(schedule, changes), answers)} label="the next raid night">
        {([[weekly, { changes: dayChanges, titles }], rows]) => {
          const night = nightsBetween(weekly.rules, dayChanges, from, to, weekly.teamDefault, titles).nights[0];
          if (!night) return <p className="next-night text-muted">No raid nights in the next two weeks.</p>;
          const { title, titleClass, word, level } = nightHeading(night);
          const counts = viewer.access.kind === 'none' ? null : monthCounts(roster, night, rows);
          return (
            <div className="next-night">
              <p>
                <Link to={`/g/${guild.key}/t/${team.key}/calendar?date=${night.date}`}>{longDay(night.date)}</Link>
                {night.date === from && ' (today)'} · <span>{timeRange(night)}</span>
              </p>
              <p>
                <span className={titleClass || undefined}>{title}</span>
                {word && ` · ${word}`}
                {level && (
                  <>
                    {' · '}
                    <span className={level.className}>{level.label}</span>
                  </>
                )}
                {counts && (
                  <>
                    {' · '}
                    <span className="text-muted num">
                      {comingOf(counts.in, night).text} available
                      {counts.out ? ` · ${counts.out} out` : ''}
                    </span>
                  </>
                )}
              </p>
            </div>
          );
        }}
      </DataState>
    </SettingsGroup>
  );
}

// Recent loot

function RecentLoot({ season, feed }: { season: SeasonWindow; feed: FeedRow[] }) {
  const [query, setQuery] = useState('');
  const rows = searchFeed(feed, query);
  const searching = query.trim() !== '';

  return (
    <SettingsGroup
      title="Recent loot"
      note={
        <input
          type="search"
          className="input"
          aria-label="Search item name"
          placeholder="Search item name..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
    >
      {/* What the list is showing right now, announced when a search changes it. */}
      <p className="text-dim home-loot-note" role="status">
        {!feed.length
          ? `No loot recorded${season.name ? ` in ${season.name}` : ''} yet.`
          : searching
            ? rows.length
              ? `${rows.length} matching ${rows.length === 1 ? 'item' : 'items'}.`
              : 'No matching items.'
            : `The ${rows.length} newest awards${season.name ? ` in ${season.name}` : ''}.`}
      </p>

      {rows.length > 0 && (
        <div className="home-loot-table-wrap">
          <table className="home-loot-table">
            <caption className="visually-hidden">
              {searching ? 'Matching items, newest first' : 'The newest items awarded, newest first'}
            </caption>
            <thead>
              <tr>
                <th scope="col">Raider</th>
                <th scope="col">Item</th>
                <th scope="col">Difficulty</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="loot-player">
                    {row.player}
                  </th>
                  <td className="loot-item">
                    <span className="loot-name">
                      <ItemLink link={row.link}>{row.item}</ItemLink>
                    </span>
                    {row.offSpec && (
                      <span className="loot-offspec" title="Its response counts as Off spec, so it is not counted">
                        Off spec
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`difficulty difficulty-${row.difficulty.toLowerCase()}`}>{row.difficulty}</span>
                  </td>
                  <td className="loot-date">{row.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SettingsGroup>
  );
}
