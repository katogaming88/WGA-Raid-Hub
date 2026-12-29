import type { ReactElement } from 'react';
import { Navigate, useLocation, type RouteObject } from 'react-router';
import { RosterPage } from './roster/RosterPage';
import { MyProfilePage, PlayerProfilePage } from './profile/ProfilePage';
import { OldProfileLink } from './profile/OldProfileLink';
import { AppShell } from './layout/AppShell';
import { HomePage } from './home/HomePage';
import { CalendarPage } from './calendar/CalendarPage';
import { MplusPage } from './mplus/MplusPage';
import { BossGroupsPage } from './calendar/BossGroupsPage';
import { AttendanceManagePage } from './attendance/AttendanceManagePage';
import { BenchFairnessPage, LootFairnessPage } from './reports/FairnessPages';
import { PerformancePage } from './reports/PerformancePage';
import { RaidNightsPage, TierSetsPage } from './reports/TableReports';
import { BisDemandPage, LootPacePage, PriorityHealthPage } from './reports/SeasonReports';
import { LineupReportPage } from './reports/LineupReport';
import { UnclaimedPage, WishlistCompletenessPage } from './reports/RosterReports';
import { PriorityPage } from './priority/PriorityPage';
import { GeneralSettingsPage } from './settings/GeneralSettingsPage';
import { SeasonSettingsPage } from './settings/SeasonSettingsPage';
import { LootSettingsPage } from './settings/LootSettingsPage';
import { SimsSettingsPage } from './settings/SimsSettingsPage';
import { DiscordSettingsPage } from './settings/DiscordSettingsPage';
import { DiscordServerReturnPage } from './settings/DiscordServerReturnPage';
import { ViserioSettingsPage } from './settings/ViserioSettingsPage';
import { AuditPage } from './audit/AuditPage';
import { AuditLogPage } from './settings/AuditLogPage';
import { DangerZonePage } from './settings/DangerZonePage';
import { GuildHomePage } from './guild/GuildHomePage';
import { BoePage } from './boe/BoePage';
import { NewsEditorPage } from './news/NewsEditorPage';
import { NewsPage } from './news/NewsPage';
import { NewsPostPage } from './news/NewsPostPage';
import { StreamsPage } from './streams/StreamsPage';
import { HelpPage } from './help/HelpPage';
import { AboutPage } from './about/AboutPage';
import { CookiesPage, PrivacyPage, TermsPage } from './legal/LegalPages';
import { BossPullsPage } from './progression/BossPullsPage';
import { HistoryPage } from './history/HistoryPage';
import { LootHistoryPage } from './loot/LootHistoryPage';
import { SignUpPage } from './signup/SignUpPage';
import { GuildOfficersPage } from './officers/GuildOfficersPage';
import { GuildSettingsIndex, GuildSettingsPage } from './guildsettings/GuildSettingsPage';
import { TeamOfficersPage } from './officers/TeamOfficersPage';
import { SiteAdminPage } from './siteadmin/SiteAdminPage';
import { StaffInvitePage } from './siteadmin/StaffInvitePage';
import { CreateGuildPage } from './front/CreateGuildPage';
import { FrontPage } from './front/FrontPage';
import { JoinRoute } from './join/JoinRoute';
import { SyncLinkPage } from './sync/SyncLinkPage';
import { GuildApplyPage, TeamApplyPage } from './apply/ApplyPages';
import { RecruitingSettingsPage } from './recruiting/RecruitingSettingsPage';
import { RecruitsPage } from './recruiting/RecruitsPage';
import { MyRecruitsPage } from './recruiting/MyRecruitsPage';
import { ApplyFormPage } from './apply/ApplyFormPage';
import { ApplicationPage, DiscordReturnPage, MyApplicationsPage } from './apply/ApplicationPages';
import { ImportLootPage } from './loot/ImportLootPage';
import { ReviewsPage } from './loot/ReviewsPage';
import { ReassignPage } from './loot/ReassignPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ErrorPage } from './pages/ErrorPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RequireAbility } from './auth/RequireAbility';
import { GUILD_PAGES, SITE_PAGES, TEAM_PAGES, officerAbility } from './layout/nav';

export type RouteHandle = { title: string };

// Team pages rebuilt so far (#1102). Every other page in TEAM_PAGES is still a
// placeholder.
const BUILT_PAGES: Record<string, ReactElement> = {
  roster: <RosterPage />,
  audit: <AuditPage />,
  'audit/gear': <AuditPage tab="gear" />,
  'audit/upgrades': <AuditPage tab="upgrades" />,
  'audit/enchants': <AuditPage tab="enchants" />,
  'audit/vault': <AuditPage tab="vault" />,
  'audit/raids': <AuditPage tab="raids" />,
  'audit/dungeons': <AuditPage tab="dungeons" />,
  'audit/crests': <AuditPage tab="crests" />,
  calendar: <CalendarPage />,
  'calendar/mplus': <MplusPage />,
  me: <MyProfilePage />,
  'officer/priority': <PriorityPage />,
  'officer/import': <ImportLootPage />,
  'officer/reviews': <ReviewsPage />,
  'officer/reassign': <ReassignPage />,
  'officer/groups': <BossGroupsPage />,
  'officer/attendance': <AttendanceManagePage />,
  'officer/reports/performance': <PerformancePage />,
  'officer/reports/loot-fairness': <LootFairnessPage />,
  'officer/reports/bench-fairness': <BenchFairnessPage />,
  'officer/reports/boss-lineups': <LineupReportPage />,
  'officer/reports/raid-nights': <RaidNightsPage />,
  'officer/reports/tier-sets': <TierSetsPage />,
  'officer/reports/bis-demand': <BisDemandPage />,
  'officer/reports/loot-pace': <LootPacePage />,
  'officer/reports/priority-health': <PriorityHealthPage />,
  'officer/reports/wishlist-completeness': <WishlistCompletenessPage />,
  'officer/reports/unclaimed': <UnclaimedPage />,
  loot: <LootHistoryPage />,
  history: <HistoryPage />,
  officers: <TeamOfficersPage />,
  signup: <SignUpPage />,
  'officer/recruiting': <RecruitsPage />,
  'officer/recruiting/settings': <RecruitingSettingsPage />,
  'officer/settings': <GeneralSettingsPage />,
  'officer/settings/ranks': <GeneralSettingsPage />,
  'officer/settings/rank-permissions': <GeneralSettingsPage />,
  'officer/settings/season': <SeasonSettingsPage />,
  'officer/settings/loot': <LootSettingsPage />,
  'officer/settings/loot/sims': <SimsSettingsPage />,
  'officer/settings/discord': <DiscordSettingsPage />,
  'officer/settings/viserio': <ViserioSettingsPage />,
  'officer/settings/audit-log': <AuditLogPage />,
  'officer/settings/danger': <DangerZonePage />
};

// Guild pages rebuilt so far (#1102), beside Guild home itself.
const BUILT_GUILD_PAGES: Record<string, ReactElement> = {
  apply: <GuildApplyPage />,
  applications: <MyApplicationsPage />,
  'me/recruits': <MyRecruitsPage />,
  boe: <BoePage />,
  streams: <StreamsPage />,
  officers: <GuildOfficersPage />,
  'settings/teams': (
    <RequireAbility ability="manageTeams" title="Guild settings" forWhom="guild officers">
      <GuildSettingsPage />
    </RequireAbility>
  ),
  'settings/members': (
    <RequireAbility ability="manageMembers" title="Guild settings" forWhom="the guild's Owner and Admins">
      <GuildSettingsPage />
    </RequireAbility>
  ),
  'settings/rank-permissions': (
    <RequireAbility ability="manageMembers" title="Guild settings" forWhom="the guild's Owner and Admins">
      <GuildSettingsPage />
    </RequireAbility>
  )
};

// The site pages (#1482), in the frame of the guild last visited.
const BUILT_SITE_PAGES: Record<string, ReactElement> = {
  news: <NewsPage />,
  about: <AboutPage />,
  help: <HelpPage />,
  terms: <TermsPage />,
  privacy: <PrivacyPage />,
  cookies: <CookiesPage />,
  'site-admin': (
    <RequireAbility ability="adminSite" title={SITE_PAGES['site-admin']!} forWhom="Staff">
      <SiteAdminPage />
    </RequireAbility>
  )
};

// An old /g/<guild>/news address, posted in Discord before #1482, keeps working.
function ToSitePage({ path }: { path: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={`/${path}${search}${hash}`} replace />;
}

// Settings pages folded into others (#1735) keep their old addresses, posted
// in Discord and the Help guides, landing on the section's new page.
const MOVED_TEAM_PAGES: Record<string, string> = {
  'officer/invite': 'officer/settings#invite-link',
  'officer/settings/signups': 'officer/settings/season#signups'
};

function ToTeamPage({ to }: { to: string }) {
  const { pathname } = useLocation();
  const team = /^(.*\/t\/[^/]+)\//.exec(pathname)?.[1] ?? '';
  return <Navigate to={`${team}/${to}`} replace />;
}

// Addresses from #1100: /g/<guild key>/t/<team key>/... for team pages,
// /g/<guild key>/... for guild-wide ones. The keys are not looked up yet; that
// arrives with the data layer (resolve_address(), #1114), along with the
// redirect for retired keys.
// A crash outside the frame, or in the frame itself, shows the crash screen
// on its own (#1477).
const standalone = (page: ReactElement) => (
  <main id="main" className="page-standalone">
    {page}
  </main>
);
const crashed = standalone(<ErrorPage />);

export const routes: RouteObject[] = [
  // Outside the guild frame, so an old link forwards for anyone, not only the
  // guild's members (#1264).
  ...Object.keys(SITE_PAGES).map((path) => ({ path: `/g/:guildKey/${path}`, element: <ToSitePage path={path} /> })),
  {
    element: <AppShell />,
    errorElement: crashed,
    children: [
      {
        errorElement: <ErrorPage siteFrame />,
        children: [
          // The site front page (#1226), inside the frame like the other site
          // pages, for everyone (Kat, 2026-10-15).
          { path: '/', element: <FrontPage />, handle: { title: 'Front page' } satisfies RouteHandle },
          {
            path: '/new-guild',
            element: <CreateGuildPage />,
            handle: { title: 'Create your guild' } satisfies RouteHandle
          },
          // An invite link (#1264), in the frame so its steps keep the sidebar.
          {
            path: '/apply/discord',
            element: <DiscordReturnPage />,
            handle: { title: 'Joining the Discord' } satisfies RouteHandle
          },
          // Back from Discord's server picker (#1728).
          {
            path: '/discord/server',
            element: <DiscordServerReturnPage />,
            handle: { title: 'Adding your Discord server' } satisfies RouteHandle
          },
          // My profile for someone with no team in the menu (#1917).
          { path: '/me', element: <OldProfileLink />, handle: { title: 'My profile' } satisfies RouteHandle },
          { path: '/my-team/*', element: <OldProfileLink />, handle: { title: 'Your team' } satisfies RouteHandle },
          { path: '/old-profile', element: <OldProfileLink />, handle: { title: 'Profile' } satisfies RouteHandle },
          // A Staff invite link (#1520).
          {
            path: '/staff-invite/:code',
            element: <StaffInvitePage />,
            handle: { title: 'Join the Staff' } satisfies RouteHandle
          },
          { path: '/join/:code', element: <JoinRoute />, handle: { title: 'Join a team' } satisfies RouteHandle },
          // The Sync app's link page (#1452): it opens this, the officer approves.
          {
            path: '/sync/link',
            element: <SyncLinkPage />,
            handle: { title: 'Link the Raid Hub Sync' } satisfies RouteHandle
          },
          ...Object.entries(SITE_PAGES).map(([path, title]) => ({
            // A guide open over the Help page has its own address, to post in
            // Discord (#1526); one route, so the page stays put as guides open.
            path: path === 'help' ? '/help/:guideId?' : `/${path}`,
            element: BUILT_SITE_PAGES[path],
            handle: { title } satisfies RouteHandle
          })),
          // A news post on its own page, and Staff's editor for one (#1230).
          // /news/new is the editor's own address, so no post is ever
          // given it.
          {
            path: '/news/new',
            element: (
              <RequireAbility ability="adminSite" title="New post" forWhom="Staff">
                <NewsEditorPage />
              </RequireAbility>
            ),
            handle: { title: 'New post' } satisfies RouteHandle
          },
          { path: '/news/:slug', element: <NewsPostPage />, handle: { title: 'News' } satisfies RouteHandle },
          {
            path: '/news/:slug/edit',
            element: (
              <RequireAbility ability="adminSite" title="Edit post" forWhom="Staff">
                <NewsEditorPage />
              </RequireAbility>
            ),
            handle: { title: 'Edit post' } satisfies RouteHandle
          }
        ]
      }
    ]
  },
  {
    path: '/g/:guildKey',
    element: <AppShell />,
    errorElement: crashed,
    children: [
      // A crash in a page shows inside the frame, so the sidebar still works.
      {
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <GuildHomePage />, handle: { title: 'Guild home' } satisfies RouteHandle },
          ...Object.entries(GUILD_PAGES).map(([path, title]) => ({
            path,
            element: BUILT_GUILD_PAGES[path] ?? <PlaceholderPage title={title} />,
            handle: { title } satisfies RouteHandle
          })),
          // The application form, an application and where Discord sends the applicant back (#1547).
          {
            path: 'apply/:applyTeam/form',
            element: <ApplyFormPage />,
            handle: { title: 'Apply' } satisfies RouteHandle
          },
          {
            path: 'applications/:applicationId',
            element: <ApplicationPage />,
            handle: { title: 'My applications' } satisfies RouteHandle
          },
          // One team's public apply page (#1546). Not :teamKey, which the shell reads
          // as a team page and would put the team's menu and streams around it.
          { path: 'apply/:applyTeam', element: <TeamApplyPage />, handle: { title: 'Join us' } satisfies RouteHandle },
          // Guild settings opens on the first tab the person can use.
          { path: 'settings', element: <GuildSettingsIndex /> },
          {
            path: 't/:teamKey',
            children: [
              { index: true, element: <HomePage />, handle: { title: 'Home' } satisfies RouteHandle },
              ...Object.entries(TEAM_PAGES).map(([path, title]) => ({
                // My profile has tabs, each with its own address (/me/gear).
                path: path === 'me' ? 'me/:tab?' : path,
                // Officer tools open only for the people who may use them (#1100: they sit under /officer/).
                element: path.startsWith('officer/') ? (
                  <RequireAbility ability={officerAbility(path)} title={title}>
                    {BUILT_PAGES[path] ?? <PlaceholderPage title={title} />}
                  </RequireAbility>
                ) : (
                  (BUILT_PAGES[path] ?? <PlaceholderPage title={title} />)
                ),
                handle: { title } satisfies RouteHandle
              })),
              // One boss's pull chart, opened from the progression card (#1474).
              {
                path: 'progression/:encounterId',
                element: <BossPullsPage />,
                handle: { title: 'Raid progression' } satisfies RouteHandle
              },
              ...Object.entries(MOVED_TEAM_PAGES).map(([path, to]) => ({ path, element: <ToTeamPage to={to} /> })),
              // A player's profile by its address code (#1100), for the raider and officers.
              {
                path: 'p/:playerCode/:tab?',
                element: <PlayerProfilePage />,
                handle: { title: 'Profile' } satisfies RouteHandle
              },
              // Here too, so a wrong team page offers the team's home.
              { path: '*', element: <NotFoundPage />, handle: { title: 'Page not found' } satisfies RouteHandle }
            ]
          },
          { path: '*', element: <NotFoundPage />, handle: { title: 'Page not found' } satisfies RouteHandle }
        ]
      }
    ]
  },
  { path: '*', element: standalone(<NotFoundPage />), errorElement: crashed }
];
