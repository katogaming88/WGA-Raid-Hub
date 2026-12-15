import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLootCouncil } from '../settings/useSettings';
import { flushSync } from 'react-dom';
import { Link, Navigate, NavLink, Outlet, useLocation, useMatches, useParams } from 'react-router';
import { Icon, LogoMark } from '../components/Icon';
import { DataState } from '../components/DataState';
import { useTheme } from '../theme/theme';
import { defaultTeamKey, previewTeamKeys, SUPPORT_DISCORD_URL } from '../config';
import {
  AddressProvider,
  canonicalPath,
  useGuild,
  useGuildTeams,
  useResolvedAddress,
  type Address
} from '../data/address';
import { FeatureOffPage, NotFoundPage, NotInTestPage, wayOn } from '../pages/NotFoundPage';
import { featureOffFor, useTeamFeatures } from '../settings/features';
import { AccountPanel } from '../auth/AccountPanel';
import { useTeamMainSwaps } from '../characters/useMainSwaps';
import { ConnectPrompt } from '../auth/ConnectPrompt';
import { AltsPickerProvider } from '../characters/AltsPicker';
import { SignupBanner } from '../signup/SignupButton';
import { useAccess, useCan, usePreviewTeams } from '../auth/access';
import { guidesFor } from '../help/guide';
import { HelpPanel, PageHelpContext, helpTo } from '../help/HelpPanel';
import { useSession } from '../auth/session';
import { useMyApplications } from '../apply/useApplyForm';
import { navGroups, pageHolds, type NavGroup, type NavItem } from './nav';
import { defaultGuildKey, forgetGuild, lastGuildKey, lastTeamKey, rememberGuild, rememberTeam } from './lastGuild';
import { TeamSwitcher } from './TeamSwitcher';
import { StreamWidget } from '../streams/StreamWidget';
import { hasUnread } from '../news/news';
import { liveCount } from '../streams/directory';
import { needsOfficers } from '../recruiting/myRecruits';
import { useMyRecruiterCode, useMyRecruits } from '../recruiting/useMyRecruits';
import { waitingOnOfficers } from '../recruiting/recruits';
import { useAttendanceWaiting } from '../attendance/useAttendance';
import { useTeamRecruits } from '../recruiting/useRecruits';
import { useGuildStreamers } from '../streams/StreamWidget';
import { useNews, useNewsSeen, useNow } from '../news/useNews';
import type { RouteHandle } from '../routes';
import { NewVersionBar } from './NewVersionBar';
import './layout.css';

export function AppShell() {
  const params = useParams();
  const { teamKey } = params;
  // A site page (/news) has no guild in its address: its frame is the guild
  // this browser was last on (#1482). A remembered guild that no longer
  // resolves falls back to the default one.
  const sitePage = params.guildKey === undefined;
  const [siteGuild, setSiteGuild] = useState(lastGuildKey);
  const guildKey = params.guildKey ?? siteGuild;
  useEffect(() => {
    if (params.guildKey) rememberGuild(params.guildKey);
  }, [params.guildKey]);
  const location = useLocation();
  const [theme, setTheme] = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(location.pathname);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  const resolvedQuery = useResolvedAddress(guildKey, teamKey);
  const resolved = resolvedQuery.data ?? null;
  // A new address is looked up again, so remember the guild meanwhile: without
  // it the sidebar lost its Officer group for a moment on every page change
  // (#1228).
  const [knownGuild, setKnownGuild] = useState<{ key: string; id: number } | null>(null);
  if (resolved && (knownGuild?.key !== guildKey || knownGuild.id !== resolved.guildId)) {
    setKnownGuild({ key: guildKey, id: resolved.guildId });
  }
  const guildId = resolved?.guildId ?? (knownGuild?.key === guildKey ? knownGuild.id : undefined);
  const guildQuery = useGuild(guildId);
  const teamsQuery = useGuildTeams(guildId);

  const { user } = useSession();
  const access = useAccess();
  // On the preview, everyone but a site admin sees only the test team (#1676).
  const preview = usePreviewTeams();
  const limited = preview !== null;
  // An unlisted team (#1644) is left out for anyone not on it, guild officers
  // included, but still opens by its address, so the team being viewed stays.
  const onTeamIds = new Set((access.data?.teams ?? []).map((t) => t.teamId));
  const teams = (teamsQuery.data ?? [])
    .filter((t) => !t.unlisted || onTeamIds.has(t.id) || t.id === resolved?.teamId)
    .filter((t) => !limited || preview?.has(t.slug))
    .map((t) => ({
      id: t.id,
      key: t.slug,
      name: t.name,
      archived: t.archived_at !== null,
      game: t.game === 'forever' ? ('forever' as const) : ('retail' as const),
      ruleset: t.ruleset ?? null,
      openRoster: t.open_roster ?? false
    }));
  const currentTeam = resolved?.teamId ? teams.find((t) => t.id === resolved.teamId) : undefined;
  const currentTeamKey = currentTeam?.key;
  useEffect(() => {
    if (currentTeamKey) rememberTeam(guildKey, currentTeamKey);
  }, [guildKey, currentTeamKey]);

  const matches = useMatches();
  const pageTitle = (matches.at(-1)?.handle as RouteHandle | undefined)?.title ?? '';
  const news = useNews();
  const newsNow = useNow();
  const [newsSeen] = useNewsSeen();
  // Read from the build setting, so the links are right while access loads.
  const testKey = limited ? previewTeamKeys()?.[0] : undefined;
  // On a guild or site page: the team last visited in this guild, else the first
  // team the person is on, else the default team, else any team (#1725). The
  // default team is skipped where the guild has none, so no link says Phoenix
  // in a guild without it.
  const remembered = lastTeamKey(guildKey);
  const hasTeam = (key: string | null) => teams.length === 0 || teams.some((t) => t.key === key);
  const navTeamKey =
    teamKey ??
    testKey ??
    (remembered && hasTeam(remembered) ? remembered : null) ??
    teams.find((t) => onTeamIds.has(t.id))?.key ??
    (hasTeam(defaultTeamKey()) ? defaultTeamKey() : (teams[0]?.key ?? defaultTeamKey()));
  // A guild page has no team of its own, so its team links and Officer group
  // follow the team those links go to.
  const navTeam = currentTeam ?? teams.find((t) => t.key === navTeamKey);
  // The same cached read as the Streams page and the floating panel.
  const teamIds = teams.map((t) => t.id);
  const streamers = useGuildStreamers(teamIds);
  // Where the sidebar's links point; a Help guide's "Take me there" reads it
  // from the outlet.
  const base = { team: `/g/${guildKey}/t/${navTeamKey}`, guild: `/g/${guildKey}` };
  const council = useLootCouncil(navTeam?.id ?? 0);
  // What the team switched off (#2021): out of the menu, and closed on its address.
  const features = useTeamFeatures(navTeam?.id);
  const offPage = (path: string) => !!features.data && featureOffFor(path, features.data) !== null;
  // My applications shows under You once the person has applied (#1547).
  const myApplications = useMyApplications(!!user);
  // My recruits shows under You for a recruiter (#1550); the read answers null for anyone else.
  const myRecruiterCode = useMyRecruiterCode(guildId, !!user);
  const myRecruits = useMyRecruits(!!user && !!myRecruiterCode.data);
  const permissions = useCan(navTeam?.id, guildId);
  const { can, hasGuildRank } = permissions;
  // The guides for this page, which its Help link and the sidebar's Help open
  // beside it (#1972); officer guides only for officers.
  const pageGuides = guidesFor(location.pathname, base).filter((g) => !g.officers || can('viewOfficerTools'));
  const pageHelp = { guides: pageGuides, to: helpTo(location.pathname, location.search, pageGuides), base };
  // The Recruits page's own read, for the sidebar's count (#1549); only asked of
  // someone who may open it.
  const recruits = useTeamRecruits(navTeam?.id ?? 0, !!navTeam && can('seeRecruits'));
  // Attendance items needing a look (#1846): only for someone who can set them.
  const attendanceWaiting = useAttendanceWaiting(navTeam?.id ?? 0, !!navTeam && can('manageAttendance'));
  // Main swap requests waiting (#1908): the roster's own read, so a review
  // there clears the count. Only for someone who can answer them.
  const swaps = useTeamMainSwaps(navTeam?.id ?? 0, !!navTeam && can('editRoster'));
  // The apply pages (#1546) are open to anyone: no team or guild rank needed.
  const applyPage = /^\/g\/[^/]+\/(apply|applications)(\/|$)/.test(location.pathname);
  const visitor = !hasGuildRank && !teams.some((t) => onTeamIds.has(t.id));
  const groups = navGroups(base, {
    can,
    visitor: applyPage && visitor,
    applied: (myApplications.data?.length ?? 0) > 0,
    recruiter: !!myRecruiterCode.data,
    myRecruitsWaiting: (myRecruits.data ?? []).filter((r) => r.guild_id === guildId && needsOfficers(r)).length,
    guildSettings: (can('manageTeams') || can('manageMembers')) && !limited,
    hideBoe: limited || guildQuery.data?.boe_sales === false,
    siteAdmin: can('adminSite'),
    newsUnread: news.isSuccess && hasUnread(news.data, newsSeen, newsNow),
    liveCount: streamers.isSuccess ? liveCount(streamers.data) : 0,
    council,
    recruitsWaiting: recruits.data ? waitingOnOfficers(recruits.data.recruits) : 0,
    attendanceWaiting: attendanceWaiting.data ?? 0,
    swapsWaiting: swaps.data?.length ?? 0,
    pageOff: offPage,
    forever: navTeam?.game === 'forever'
  });

  // Officer menu: one group open at a time. On a page change the group holding
  // the new page opens itself (#869), and a group left open by hand closes when
  // the new page is outside it (Kat, 2026-10-15).
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState('');
  const holder = groups.flatMap((g) => g.items).find((i) => i.pages?.some((p) => pageHolds(p, location.pathname)));
  // The Officer group appears once access loads, so wait for a holder before
  // marking this page as handled.
  if (holder && menuAt !== location.pathname) {
    setMenuAt(location.pathname);
    setOpenMenu(holder.label);
  }
  // Leaving for a page outside every group closes whatever was open.
  const [leftFrom, setLeftFrom] = useState(location.pathname);
  if (leftFrom !== location.pathname) {
    setLeftFrom(location.pathname);
    if (!holder) setOpenMenu(null);
  }

  // The sidebar never shows a scrollbar (Kat, 2026-10-18), folding sections
  // only as far as it must, one at a time from the top (Kat, 2026-10-19):
  // level N folds the top N sections, never the open one. Site is at the
  // bottom, so it stays open whenever it can.
  // Going up a level, the overflow is measured exactly and kept for this page
  // and open group. Coming back down, the kept height (or an estimate before
  // there is one) decides. An estimate that is short steps down once,
  // overflows, and keeps the real height, so folding never loops.
  const [level, setLevel] = useState(0);
  const headings = groups.map((g) => g.heading);
  const headingsKey = headings.join('|');
  const kept = useRef<{ key: string; heights: number[] }>({ key: '', heights: [] });
  const layoutKey = `${location.pathname}|${openMenu}|${groups.length}`;
  const here = sectionOf(groups, location.pathname);
  const [openSection, setOpenSection] = useState<string | null>(here ?? 'Team');
  const [sectionAt, setSectionAt] = useState('');
  if (here && sectionAt !== location.pathname) {
    setSectionAt(location.pathname);
    setOpenSection(here);
  }
  useLayoutEffect(() => {
    const el = sidebar.current;
    if (!el) return;
    const key = `${layoutKey}|${openSection}`;
    if (kept.current.key !== key) kept.current = { key, heights: [] };
    const order = headingsKey.split('|');
    const check = () => {
      const foldable = order.filter((h) => h !== openSection).length;
      if (el.scrollHeight > el.clientHeight && level < foldable) {
        kept.current.heights[level] = el.scrollHeight;
        setLevel(level + 1);
        return;
      }
      if (level === 0) return;
      const below = level - 1;
      const height = kept.current.heights[below] ?? estimatedHeight(el, (h) => !folded(below, h, openSection, order));
      if (height <= el.clientHeight) setLevel(below);
    };
    check();
    const watch = new ResizeObserver(check);
    watch.observe(el);
    return () => watch.disconnect();
  }, [level, layoutKey, openSection, headingsKey]);

  // Following a link closes the drawer.
  if (drawerOpen && location.pathname !== openedAt) {
    setDrawerOpen(false);
  }

  const openDrawer = () => {
    setOpenedAt(location.pathname);
    setDrawerOpen(true);
  };
  // The menu button sits in the main column, which is inert while the drawer is
  // open, and a browser ignores focus() on an inert element. So the close is
  // rendered first (flushSync), and only then does focus go back. jsdom does not
  // enforce inert; the browser test in tests/browser-app/ caught this.
  const closeDrawer = () => {
    flushSync(() => setDrawerOpen(false));
    menuButton.current?.focus();
  };

  // While open on a narrow screen the drawer behaves like a dialog: focus moves
  // in, the page behind it is inert, Escape closes it, and focus returns to the
  // menu button (#1101 accessibility checklist).
  useEffect(() => {
    if (!drawerOpen) return;
    sidebar.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // What the main area shows, in order: the address lookup, then page not
  // found or a redirect to the current keys, then the guild and its teams,
  // then the page itself. A failure at any step shows its error box.
  let content;
  if (resolvedQuery.isError || resolvedQuery.isPending) {
    content = (
      <DataState query={resolvedQuery} label="this page">
        {() => null}
      </DataState>
    );
  } else if (!resolved && sitePage && guildKey !== defaultGuildKey()) {
    forgetGuild();
    setSiteGuild(defaultGuildKey());
    content = null;
  } else if (!resolved) {
    // The guild or team key does not exist, so a link back to it would land
    // here again.
    content = <NotFoundPage home={wayOn()} />;
  } else if (!sitePage && !resolved.isCanonical) {
    // A site page's address names no guild, so only guild addresses are put right.
    content = <Navigate to={canonicalPath(location.pathname, resolved) + location.search} replace />;
  } else if (guildQuery.isError || guildQuery.isPending) {
    content = (
      <DataState query={guildQuery} label="this guild">
        {() => null}
      </DataState>
    );
  } else if (teamsQuery.isError || teamsQuery.isPending) {
    content = (
      <DataState query={teamsQuery} label="this guild's teams">
        {() => null}
      </DataState>
    );
  } else if (preview === undefined || (!sitePage && user && (!access.isSuccess || permissions.loading))) {
    content = (
      <DataState query={permissions.query} label="your access">
        {() => null}
      </DataState>
    );
  } else if (!sitePage && !applyPage && !hasGuildRank && !teamsQuery.data.some((t) => onTeamIds.has(t.id))) {
    // A guild's pages are for its members (#1264): anyone without a current
    // membership on one of its teams, signed out included, gets the front
    // page, and so does Staff. Someone whose rank in this guild holds any
    // guild permission (Owner, Admin, Team Lead by default, #1649) gets in
    // without a team, as the database counts them in the guild (#1771).
    // The database still lets them read until cutover (#1699).
    content = <Navigate to="/" replace />;
  } else if (
    limited &&
    (resolved.teamKey
      ? !preview.has(resolved.teamKey.toLowerCase())
      : !sitePage && /^\/g\/[^/]+\/(boe|settings)(\/|$)/.test(location.pathname))
  ) {
    const testTeam = teamsQuery.data.find((t) => t.slug === testKey);
    content = (
      <NotInTestPage testTeam={{ to: `/g/${guildKey}/t/${testKey ?? ''}`, label: testTeam?.name ?? testKey ?? '' }} />
    );
  } else if (currentTeam && offPage(location.pathname.split('/').slice(5).join('/'))) {
    content = <FeatureOffPage name={currentTeam.name} home={`/g/${guildKey}/t/${currentTeam.key}`} />;
  } else if (guildQuery.data.boe_sales === false && /^\/g\/[^/]+\/boe(\/|$)/.test(location.pathname)) {
    content = <FeatureOffPage name={guildQuery.data.name} home={`/g/${guildKey}`} />;
  } else {
    const address: Address = {
      guild: { id: guildQuery.data.id, key: guildQuery.data.url_key, name: guildQuery.data.name },
      team: currentTeam
        ? {
            id: currentTeam.id,
            key: currentTeam.key,
            name: currentTeam.name,
            game: currentTeam.game,
            ruleset: currentTeam.ruleset,
            openRoster: currentTeam.openRoster
          }
        : null,
      teams
    };
    content = (
      <AddressProvider value={address}>
        <AltsPickerProvider>
          {/* The join steps ask for both logins themselves, so there it only
              finishes round trips and offers the switch. */}
          <ConnectPrompt cards={!location.pathname.startsWith('/join/')} />
          {currentTeam && !/\/(signup|join)(\/|$)/.test(location.pathname) && <SignupBanner />}
          <Outlet context={base} />
          {currentTeam && <StreamWidget teamId={currentTeam.id} teamIds={teamIds} />}
        </AltsPickerProvider>
      </AddressProvider>
    );
  }

  return (
    <div className="shell" data-drawer={drawerOpen ? 'open' : 'closed'}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside id="sidebar" className="sidebar" ref={sidebar} aria-label="Site">
        <div className="brand">
          {/* The title opens the site front page; there is no sidebar item for
              it (Kat, 2026-10-15, #1226). */}
          <Link to="/" className="brand-link" aria-current={location.pathname === '/' ? 'page' : undefined}>
            <span className="brand-mark">
              <LogoMark />
            </span>
            <span className="brand-text">
              <span className="brand-name">WGA Raid Hub</span>
              <span className="brand-guild">{guildQuery.data?.name ?? guildKey}</span>
            </span>
          </Link>
          <button type="button" className="drawer-close icon-button" aria-label="Close menu" onClick={closeDrawer}>
            <Icon name="close" />
          </button>
        </div>

        <TeamSwitcher
          guildKey={guildKey}
          guildId={guildId}
          canAddTeam={can('createTeams') && !limited}
          teams={teams}
          currentKey={currentTeam?.key ?? null}
          label={currentTeam?.name ?? 'Choose a team'}
        />

        <nav aria-label="Main">
          {groups.map((group) => (
            <div key={group.heading} className="nav-group">
              <h2 className="nav-heading">
                {folded(level, group.heading, openSection, headings) ||
                (group.heading === openSection && folded(level, group.heading, null, headings)) ? (
                  <button
                    type="button"
                    className="nav-section-toggle"
                    aria-expanded={openSection === group.heading}
                    aria-controls={`section-${group.heading}`}
                    onClick={() => setOpenSection(openSection === group.heading ? null : group.heading)}
                  >
                    {group.heading}
                    <Icon name="chevronRight" size={12} />
                  </button>
                ) : (
                  <span className="nav-section-label">{group.heading}</span>
                )}
              </h2>
              <ul id={`section-${group.heading}`} hidden={folded(level, group.heading, openSection, headings)}>
                {group.items.map((item) =>
                  item.pages ? (
                    <NavDisclosure
                      key={item.label}
                      item={item}
                      open={openMenu === item.label}
                      onToggle={() => {
                        setOpenMenu(openMenu === item.label ? null : item.label);
                        setOpenSection(group.heading);
                      }}
                    />
                  ) : (
                    <li key={item.to}>
                      <NavLink
                        to={item.to === '/help' ? pageHelp.to : item.to}
                        end={item.end ?? false}
                        className={({ isActive }) =>
                          // Help opens on this page's own address, so it must not light up as the page.
                          isActive && !(item.to === '/help' && pageGuides.length > 0) ? 'nav-item active' : 'nav-item'
                        }
                        aria-current={item.to === '/help' && pageGuides.length > 0 ? false : undefined}
                        aria-label={
                          // Voice control matches the shown text, version included (#1314).
                          item.mark
                            ? `${item.label}${item.note ? ` ${item.note}` : ''}, new`
                            : item.live
                              ? `${item.label}, ${item.live} live`
                              : item.count
                                ? `${item.label}, ${item.count} waiting`
                                : undefined
                        }
                      >
                        <Icon name={item.icon} />
                        <span>{item.label}</span>
                        {item.note && (
                          <>
                            {' '}
                            <span className="nav-note">{item.note}</span>
                          </>
                        )}
                        {item.mark && <span className="nav-mark" aria-hidden="true" />}
                        {/* The space keeps "Streams" and the count apart for
                            voice control: the label has to contain them in order. */}
                        {!!(item.live || item.count) && (
                          <>
                            {' '}
                            <span className="count-badge" aria-hidden="true">
                              {item.live || item.count}
                            </span>
                          </>
                        )}
                      </NavLink>
                      {item.under && (
                        <ul className="nav-sub nav-under">
                          {item.under.map((page) => (
                            <li key={page.to}>
                              <NavLink to={page.to} className="nav-item">
                                <Icon name="chevronRight" size={14} />
                                <span>{page.label}</span>
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                )}
              </ul>
            </div>
          ))}
        </nav>

        <AccountPanel teamId={currentTeam?.id ?? null} guildId={guildId ?? null} />

        {/* Help moved into the sidebar's Site group (#1102); this is the one
            link that stays outside the page list. */}
        <div className="sidebar-links">
          <a href={SUPPORT_DISCORD_URL} target="_blank" rel="noopener noreferrer">
            Support Discord<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </div>
      </aside>

      {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={closeDrawer} />}

      <div className="main-column" inert={drawerOpen}>
        <header className="topbar">
          <button
            ref={menuButton}
            type="button"
            className="menu-button icon-button"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="sidebar"
            onClick={openDrawer}
          >
            <Icon name="menu" />
          </button>
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>{currentTeam?.name ?? guildQuery.data?.name ?? guildKey}</li>
              <li aria-current="page">
                <Icon name="chevronRight" size={14} />
                {pageTitle}
              </li>
            </ol>
          </nav>
          <div className="topbar-spacer" />
          <div className="theme-toggle" role="group" aria-label="Color theme">
            <button
              type="button"
              className="icon-button"
              aria-label="Light mode"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
            >
              <Icon name="sun" size={15} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Dark mode"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              <Icon name="moon" size={15} />
            </button>
          </div>
        </header>

        <main id="main" className="content" tabIndex={-1}>
          <NewVersionBar />
          <PageHelpContext.Provider value={pageHelp}>
            {content}
            <HelpPanel />
          </PageHelpContext.Provider>
        </main>
      </div>
    </div>
  );
}

// Whether a section's links are folded away at a fold level: it is one of the
// top `level` sections, counting past the open one. A folded section's
// heading is a button that opens it, and so is the open section's when it
// would fold if closed.
function folded(level: number, heading: string, open: string | null, headings: string[]): boolean {
  if (heading === open) return false;
  return headings.filter((h) => h !== open).indexOf(heading) < level;
}

// The sidebar's height at a lower fold level, estimated: its height now, plus
// a row for each link a section folded now would show (a closed officer
// group's pages stay hidden either way).
function estimatedHeight(el: HTMLElement, shownBelow: (heading: string) => boolean): number {
  const row = el.querySelector<HTMLElement>('nav .nav-item')?.offsetHeight ?? 0;
  let hidden = 0;
  for (const ul of el.querySelectorAll<HTMLElement>('nav [id^="section-"][hidden]')) {
    if (!shownBelow(ul.id.slice('section-'.length))) continue;
    hidden += ul.querySelectorAll('.nav-item').length - ul.querySelectorAll('.nav-sub[hidden] .nav-item').length;
  }
  return el.scrollHeight + hidden * row;
}

// The sidebar section holding a page: an item's address or one below it (an
// `end` item only its own), or one of a group's pages or their tabs.
function sectionOf(groups: NavGroup[], pathname: string): string | null {
  const holds = (i: NavItem) =>
    i.pages
      ? i.pages.some((p) => pageHolds(p, pathname))
      : pathname === i.to ||
        (!i.end && pathname.startsWith(`${i.to}/`)) ||
        !!i.under?.some((p) => pageHolds(p, pathname));
  return groups.find((g) => g.items.some(holds))?.heading ?? null;
}

function NavDisclosure({ item, open, onToggle }: { item: NavItem; open: boolean; onToggle: () => void }) {
  const { pathname } = useLocation();
  const panel = `menu-${item.label}`;
  return (
    <li>
      <button
        type="button"
        className="nav-item nav-toggle"
        aria-expanded={open}
        aria-controls={panel}
        onClick={onToggle}
      >
        <Icon name={item.icon} />
        <span>{item.label}</span>
        {!!item.count && !open && (
          <>
            {' '}
            <span className="count-badge" aria-hidden="true">
              {item.count}
            </span>
          </>
        )}
        <Icon name="chevronRight" size={14} />
      </button>
      <ul id={panel} className="nav-sub" hidden={!open}>
        {item.pages?.map((page) => (
          <li key={page.to}>
            <Link
              to={page.to}
              className={page.danger ? 'nav-item nav-danger' : 'nav-item'}
              aria-current={pageHolds(page, pathname) ? 'page' : undefined}
              aria-label={page.count ? `${page.label}, ${page.count} waiting` : undefined}
            >
              <span>{page.label}</span>
              {!!page.count && (
                <>
                  {' '}
                  <span className="count-badge" aria-hidden="true">
                    {page.count}
                  </span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}
