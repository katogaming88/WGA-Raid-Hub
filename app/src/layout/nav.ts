import type { Ability } from '../auth/access';
import type { IconName } from '../components/Icon';

// `end`: current only on its exact address. Home needs it, since every team
// page sits below it; My profile must not have it, so its tabs keep it current.
// `mark`: a dot saying there is something new behind the item (News).
// `note`: quiet text after the label (the version on News, #1314).
// `live`: a count of who is live behind the item (Streams); nothing when 0.
// `pages`: the item is a group that opens to show these links (the Officer menu, #869).
// `tabs`: the page is one of several reports shown as tabs on one page; the
// item stays current on any of them.
export type NavPage = { label: string; to: string; danger?: boolean; tabs?: NavPage[]; count?: number };
export type NavItem = {
  label: string;
  icon: IconName;
  to: string;
  end?: boolean;
  mark?: boolean;
  note?: string;
  live?: number;
  // A count behind a group, shown while it is shut (Recruiting's waiting).
  count?: number;
  pages?: NavPage[];
  // Links always shown indented under the item, which stays a link itself.
  under?: NavPage[];
};
export type NavGroup = { heading: string; items: NavItem[] };

// Sidebar groups from the 2026-09-13 mockups, in one order on every page so
// nothing moves under the pointer when a link changes the page (#1228). Team
// pages hang off /g/<guild>/t/<team>, guild-wide ones off /g/<guild>, and
// officer tools sit under /officer/ (#1100).
export function navGroups(
  base: { team: string; guild: string },
  show: {
    // What the signed-in person's rank may do here (#1649): the Officer menu
    // keeps only the pages its rank has the permission for.
    can: (ability: Ability) => boolean;
    guildSettings?: boolean;
    // Left out on the preview for anyone limited to the test team (#1676).
    hideBoe?: boolean;
    siteAdmin?: boolean;
    newsUnread?: boolean;
    liveCount?: number;
    council?: boolean;
    // Recruits waiting on officers (#1549), on the Recruits page and its group.
    recruitsWaiting?: number;
    // Attendance items needing an officer's look (#1846), on Manage and its group.
    attendanceWaiting?: number;
    // Main swap requests waiting on officers (#1908), on Roster.
    swapsWaiting?: number;
    // Someone with no team and no guild rank here (#1546): the apply pages
    // are all the guild offers them, so the rest of the menu is left out.
    visitor?: boolean;
    // The person has sent an application (#1547): My applications, under You.
    applied?: boolean;
    // The person is a recruiter in this guild (#1550): My recruits, under You.
    recruiter?: boolean;
    // Their people waiting on officers, the count beside it.
    myRecruitsWaiting?: number;
    // A page the team switched off (#2021), by its path below the team: left
    // out with its tabs.
    pageOff?: (path: string) => boolean;
    // A WoW: Forever team plans no boss lineup (#2052).
    forever?: boolean;
  }
): NavGroup[] {
  // Default lineup sits under Calendar (#2052, #2093) for whoever may see it.
  const underCalendar =
    show.can('viewGroups') && !show.forever
      ? [{ label: 'Default lineup', to: `${base.team}/officer/groups` }]
      : undefined;
  const groups: NavGroup[] = [
    {
      heading: 'Guild',
      items: [
        { label: 'Guild home', icon: 'home', to: base.guild, end: true },
        // The public apply pages (#1546); the label may become "Apply" (Kat's call).
        { label: 'Join us', icon: 'user', to: `${base.guild}/apply` },
        ...(show.hideBoe ? [] : [{ label: 'BoE sales', icon: 'coin' as const, to: `${base.guild}/boe` }]),
        { label: 'Streams', icon: 'tv', to: `${base.guild}/streams`, live: show.liveCount ?? 0 },
        { label: 'Guild officers', icon: 'shield', to: `${base.guild}/officers` },
        // For guild officers only (#1644). Each tab of it has its own address.
        ...(show.guildSettings
          ? [{ label: 'Guild settings', icon: 'gear' as const, to: `${base.guild}/settings` }]
          : [])
      ]
    },
    {
      heading: 'You',
      items: [
        { label: 'My profile', icon: 'user', to: `${base.team}/me` },
        ...(show.applied
          ? [{ label: 'My applications', icon: 'list' as const, to: `${base.guild}/applications` }]
          : []),
        ...(show.recruiter
          ? [
              {
                label: 'My recruits',
                icon: 'user' as const,
                to: `${base.guild}/me/recruits`,
                count: show.myRecruitsWaiting ?? 0
              }
            ]
          : [])
      ]
    },
    {
      heading: 'Team',
      items: [
        { label: 'Home', icon: 'home', to: base.team, end: true },
        { label: 'Roster', icon: 'roster', to: `${base.team}/roster`, count: show.swapsWaiting ?? 0 },
        { label: 'Audit', icon: 'chart', to: `${base.team}/audit` },
        {
          label: 'Calendar',
          icon: 'calendar',
          to: `${base.team}/calendar`,
          ...(underCalendar && { under: underCalendar })
        },
        { label: 'Loot history', icon: 'loot', to: `${base.team}/loot` },
        { label: 'History', icon: 'clock', to: `${base.team}/history` },
        { label: 'Team officers', icon: 'shield', to: `${base.team}/officers` }
      ]
    },
    {
      heading: 'Officer',
      items: officerMenu(
        `${base.team}/officer`,
        show.council ?? false,
        show.can,
        show.recruitsWaiting ?? 0,
        show.attendanceWaiting ?? 0
      )
    },
    {
      heading: 'Site',
      // News is about the site itself, not one guild (Kat, 2026-10-07), so
      // these pages have site addresses (#1482).
      items: [
        // The version this build is, for a bug report (#1314, Kat: on News).
        { label: 'News', icon: 'news', to: '/news', mark: show.newsUnread ?? false, note: `v${__APP_VERSION__}` },
        { label: 'About', icon: 'info', to: '/about' },
        { label: 'Help', icon: 'help', to: '/help' },
        // Last in Site, for Staff only (Kat, 2026-10-14, #1364).
        ...(show.siteAdmin ? [{ label: 'Site admin', icon: 'gear' as const, to: '/site-admin' }] : [])
      ]
    }
  ];
  if (show.visitor) {
    return groups
      .filter((g) => g.heading === 'Guild' || g.heading === 'Site' || (g.heading === 'You' && show.applied))
      .map((g) =>
        g.heading === 'Guild'
          ? { ...g, items: g.items.filter((i) => i.label === 'Join us') }
          : g.heading === 'You'
            ? { ...g, items: g.items.filter((i) => i.label === 'My applications') }
            : g
      );
  }
  // The Officer group is only for people who can open one of those pages.
  return (show.pageOff ? withoutPages(groups, base.team, show.pageOff) : groups).filter(
    (g) => g.heading !== 'Officer' || g.items.length > 0
  );
}

function withoutPages(groups: NavGroup[], team: string, off: (path: string) => boolean): NavGroup[] {
  const shown = (p: { to: string }) => !p.to.startsWith(`${team}/`) || !off(p.to.slice(team.length + 1));
  return groups.map((g) => ({
    ...g,
    items: g.items
      .filter(shown)
      .map((i) => {
        if (!i.pages) return i;
        const pages = i.pages.filter(shown).map((p) => (p.tabs ? { ...p, tabs: p.tabs.filter(shown) } : p));
        return { ...i, pages, to: pages[0]?.to ?? i.to };
      })
      .filter((i) => !i.pages || i.pages.length > 0)
  }));
}

const REPORT_TABS = {
  loot: [
    ['Fairness', 'loot-fairness'],
    ['Nights since last item', 'raid-nights'],
    ['BiS demand', 'bis-demand'],
    ['Loot pace', 'loot-pace'],
    ['Priority order health', 'priority-health'],
    ['Wishlist completeness', 'wishlist-completeness'],
    ['Tier sets', 'tier-sets']
  ],
  bench: [
    ['Bench fairness', 'bench-fairness'],
    ['Boss lineups', 'boss-lineups']
  ]
} as const;

export type ReportKind = keyof typeof REPORT_TABS;
export const REPORT_KINDS = Object.keys(REPORT_TABS) as ReportKind[];

// Reports read from wishlists and priority orders, left out for a Loot
// council team (#1563), which uses neither.
const WISHLIST_REPORTS: string[] = ['bis-demand', 'priority-health', 'wishlist-completeness'];

export function reportTabs(o: string, kind: ReportKind, council = false): NavPage[] {
  return REPORT_TABS[kind]
    .filter(([, path]) => !council || !WISHLIST_REPORTS.includes(path))
    .map(([label, path]) => ({ label, to: `${o}/reports/${path}` }));
}

// The page a sidebar page item stands for, when the address is it or one of its tabs.
export const pageHolds = (page: NavPage, pathname: string) =>
  page.to === pathname || !!page.tabs?.some((t) => t.to === pathname);

// The officer menu from the #869 decision: similar pages in one group, one
// group open at a time. Anything that changes the team as a whole is a setting.
// A Loot council team (#1563) has no Priority page.
function officerMenu(
  o: string,
  council: boolean,
  can: (ability: Ability) => boolean,
  recruitsWaiting: number,
  attendanceWaiting: number
): NavItem[] {
  const allowed = (page: NavPage) => canAny(can, officerAbility(page.to));
  return allMenu(o, council, recruitsWaiting, attendanceWaiting)
    .map((item) => {
      const pages = (item.pages ?? []).filter(allowed);
      return { ...item, pages, to: pages[0]?.to ?? item.to };
    })
    .filter((item) => item.pages.length > 0);
}

// What each officer page needs, by its path below the team (#1649). A page
// the rank has no permission for is left out of the menu and closed on its
// address; the database refuses it either way. Settings have no permission of
// their own on the grid, so they ask 'manageTeam'. A page listing several opens
// for any of them: General holds the team basics, the invite link and the
// ranks, each section shown to whoever may use it (#1735).
const OFFICER_ABILITY: Record<string, Ability | readonly Ability[]> = {
  'officer/priority': 'viewLoot',
  'officer/reviews': 'viewLoot',
  'officer/import': 'manageLoot',
  'officer/reassign': 'manageLoot',
  // A wishlist read the rank's loot permission lets through (#1344): without
  // it every raider would read as not started.
  'officer/reports/wishlist-completeness': 'viewLoot',
  'officer/attendance': 'viewAttendance',
  'officer/attendance/scores': 'viewAttendance',
  'officer/groups': 'viewGroups',
  'officer/settings': ['manageTeam', 'editRoster', 'promoteAssistants'],
  'officer/settings/ranks': 'promoteAssistants',
  'officer/settings/rank-permissions': 'promoteAssistants',
  'officer/settings/audit-log': 'viewAuditLog',
  'officer/settings/discord': 'manageDiscord',
  'officer/settings/viserio': 'manageViserio',
  'officer/recruiting': 'seeRecruits',
  'officer/recruiting/settings': 'editRecruiting'
};

export function officerAbility(path: string): Ability | readonly Ability[] {
  const key = /(?:\/t\/[^/]+\/|^\/?)(officer\/.*)$/.exec(path)?.[1] ?? path;
  return OFFICER_ABILITY[key] ?? (key.startsWith('officer/reports/') ? 'viewReports' : 'manageTeam');
}

// Whether someone may open a page needing one ability, or any of several.
export const canAny = (can: (ability: Ability) => boolean, need: Ability | readonly Ability[]) =>
  typeof need === 'string' ? can(need) : need.some(can);

function allMenu(
  o: string,
  council: boolean,
  recruitsWaiting: number,
  attendanceWaiting: number
): (NavItem & { pages: NavPage[] })[] {
  return [
    {
      label: 'Loot',
      icon: 'loot',
      to: council ? `${o}/import` : `${o}/priority`,
      pages: [
        ...(council ? [] : [{ label: 'Priority', to: `${o}/priority` }]),
        { label: 'Import', to: `${o}/import` },
        { label: 'Reviews', to: `${o}/reviews` },
        { label: 'Reassign', to: `${o}/reassign` }
      ]
    },
    {
      label: 'Attendance',
      icon: 'chart',
      to: `${o}/attendance`,
      count: attendanceWaiting,
      pages: [
        { label: 'Manage', to: `${o}/attendance`, count: attendanceWaiting },
        { label: 'Scores', to: `${o}/attendance/scores` }
      ]
    },
    {
      label: 'Reports',
      icon: 'news',
      to: `${o}/reports/loot-fairness`,
      // Reports of a kind share one item, each a tab on its page, so the
      // sidebar stays short (Kat, 2026-10-18). Each keeps its own address.
      pages: [
        { label: 'Loot', to: `${o}/reports/loot-fairness`, tabs: reportTabs(o, 'loot', council) },
        { label: 'Bench and lineups', to: `${o}/reports/bench-fairness`, tabs: reportTabs(o, 'bench') },
        { label: 'Unclaimed', to: `${o}/reports/unclaimed` },
        // A placeholder until #1503 decides what it shows (Kat, 2026-10-11).
        { label: 'Performance trends', to: `${o}/reports/performance` }
      ]
    },
    {
      label: 'Recruiting',
      icon: 'mail',
      to: `${o}/recruiting/settings`,
      count: recruitsWaiting,
      pages: [
        { label: 'Recruits', to: `${o}/recruiting`, count: recruitsWaiting },
        { label: 'Settings', to: `${o}/recruiting/settings` }
      ]
    },
    {
      label: 'Settings',
      icon: 'gear',
      to: `${o}/settings`,
      pages: [
        // #1735: team setup on General (with the invite link and ranks), then
        // Discord and Loot, and everything about seasons on Season.
        {
          label: 'General',
          to: `${o}/settings`,
          tabs: GENERAL_SETTINGS_TABS.map((t) => ({ label: t.label, to: `${o}/${t.to.replace(/^officer\//, '')}` }))
        },
        { label: 'Discord', to: `${o}/settings/discord` },
        { label: 'Viserio', to: `${o}/settings/viserio` },
        {
          label: 'Loot',
          to: `${o}/settings/loot`,
          tabs: [
            { label: 'Loot', to: `${o}/settings/loot` },
            { label: 'Sims', to: `${o}/settings/loot/sims` }
          ]
        },
        { label: 'Season', to: `${o}/settings/season` },
        { label: 'Audit log', to: `${o}/settings/audit-log` },
        { label: 'Danger zone', to: `${o}/settings/danger`, danger: true }
      ]
    }
  ];
}

// Every page the shell knows about, by path below its base, so the routes and
// the page titles come from one list.
export const TEAM_PAGES: Record<string, string> = {
  roster: 'Roster',
  audit: 'Audit',
  'audit/gear': 'Audit: gear',
  'audit/upgrades': 'Audit: upgrades',
  'audit/enchants': 'Audit: enchants and gems',
  'audit/vault': 'Audit: Great Vault',
  'audit/raids': 'Audit: raids',
  'audit/dungeons': 'Audit: dungeons',
  'audit/crests': 'Audit: crests',
  calendar: 'Calendar',
  'calendar/mplus': 'M+ groups',
  loot: 'Loot history',
  me: 'My profile',
  // Linked from Guild home's team cards; the page itself is still to come.
  signup: 'Sign up',
  'officer/priority': 'Loot priority',
  'officer/import': 'Import loot',
  'officer/reviews': 'Reviews',
  'officer/reassign': 'Reassign loot',
  'officer/attendance': 'Manage attendance',
  'officer/attendance/scores': 'Attendance scores',
  'officer/groups': 'Default lineup',
  'officer/reports/loot-fairness': 'Loot fairness',
  'officer/reports/bench-fairness': 'Bench fairness',
  'officer/reports/boss-lineups': 'Boss lineups',
  'officer/reports/raid-nights': 'Raid nights since last item',
  'officer/reports/bis-demand': 'BiS demand',
  'officer/reports/loot-pace': 'Loot pace',
  'officer/reports/priority-health': 'Priority order health',
  'officer/reports/wishlist-completeness': 'Wishlist completeness',
  'officer/reports/unclaimed': 'Unclaimed',
  'officer/reports/tier-sets': 'Tier sets',
  'officer/reports/performance': 'Performance trends',
  'officer/recruiting': 'Recruits',
  'officer/recruiting/settings': 'Recruiting settings',
  'officer/settings': 'General settings',
  'officer/settings/ranks': 'Ranks',
  'officer/settings/rank-permissions': 'Rank permissions',
  'officer/settings/season': 'Season settings',
  'officer/settings/loot': 'Loot settings',
  'officer/settings/loot/sims': 'Sim settings',
  'officer/settings/discord': 'Discord settings',
  'officer/settings/viserio': 'Viserio settings',
  'officer/settings/audit-log': 'Audit log',
  'officer/settings/danger': 'Danger zone',
  history: 'History',
  officers: 'Team officers'
};

export const GUILD_PAGES: Record<string, string> = {
  apply: 'Join us',
  applications: 'My applications',
  'me/recruits': 'My recruits',
  boe: 'BoE sales',
  streams: 'Streams',
  officers: 'Guild officers',
  'settings/teams': 'Guild settings',
  'settings/members': 'Guild settings',
  'settings/rank-permissions': 'Guild settings'
};

// The tabs of Settings > General (#1824), one address each (under officer/), shown to those who can open
// them. The first tab opens for any of its abilities.
export const GENERAL_SETTINGS_TABS: { label: string; to: string; abilities: readonly Ability[] }[] = [
  { label: 'General', to: 'officer/settings', abilities: ['manageTeam', 'editRoster'] },
  { label: 'Ranks', to: 'officer/settings/ranks', abilities: ['promoteAssistants'] },
  { label: 'Rank Permissions', to: 'officer/settings/rank-permissions', abilities: ['promoteAssistants'] }
];

// The tabs of Guild settings (#1644), one address each, shown to those who can
// open them: the guild grid can leave a rank with some and not others (#1652).
export const GUILD_SETTINGS_TABS: (NavPage & { ability: Ability })[] = [
  { label: 'Teams', to: 'settings/teams', ability: 'manageTeams' },
  { label: 'Members', to: 'settings/members', ability: 'manageMembers' },
  { label: 'Rank permissions', to: 'settings/rank-permissions', ability: 'manageMembers' }
];

// Pages about the site itself, at /<path> with no guild in the address (#1482).
// Their old /g/<guild>/<path> addresses forward here.
export const SITE_PAGES: Record<string, string> = {
  news: 'News',
  about: 'About',
  help: 'Help',
  'site-admin': 'Site admin',
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  cookies: 'Cookies'
};
