import { defaultGuildKey } from './lastGuild';

// The site before go-live had one file per area, with the team in ?team= and
// the page in the hash or ?tab= (#1105, the map from #1100). Bookmarks and
// Discord posts still hold those addresses, so each becomes its new one before
// anything loads: a sign-in would drop the hash (#1656), and Cloudflare never
// sees it. officer.html also arrives as /officer, which is how it was served.
// null is not an old address: the page opens as it is.

// Below the team. The old raider page's views, by hash.
const VIEWS: Record<string, string> = {
  roster: 'roster',
  signup: 'signup',
  history: 'history',
  about: 'officers'
};

// Below the team. The old officer page's tabs.
const TABS: Record<string, string> = {
  roster: 'roster',
  signups: 'roster',
  loot: 'officer/import',
  priority: 'officer/priority',
  scoring: 'officer/priority',
  bis: 'officer/reviews',
  requests: 'officer/reviews',
  attendance: 'officer/attendance',
  mplus: 'officer/attendance',
  schedule: 'calendar',
  season: 'officer/settings/season',
  bios: 'officers',
  audit: 'officer/settings/audit-log',
  reports: 'officer/reports/loot-fairness',
  admin: 'officer/settings'
};

// An address can hold any word, 'constructor' included.
const pick = (map: Record<string, string>, key: string) => (Object.hasOwn(map, key) ? map[key] : undefined);

export function oldAddress(pathname: string, search = '', hash = ''): string | null {
  const page = /^\/(index|officer|admin|guild|boe|calendar)?(?:\.html)?\/?$/i.exec(pathname);
  if (!page) return null;
  const file = (page[1] ?? 'index').toLowerCase();
  const params = new URLSearchParams(search);
  const guild = `/g/${defaultGuildKey()}`;
  const team = params.get('team');
  const view = hash.slice(1).toLowerCase();
  // An old link that names no team is the reader's own, looked up at /my-team.
  const onTeam = (path: string) =>
    team ? `${guild}/t/${encodeURIComponent(team)}${path && `/${path}`}` : `/my-team/${path}`;

  switch (file) {
    case 'admin':
      return '/site-admin';
    case 'boe':
      return `${guild}/boe`;
    case 'guild':
      if (view === 'news') return '/news';
      return guild + (pick({ boe: '/boe', streams: '/streams', about: '/officers' }, view) ?? '');
    case 'calendar': {
      const date = params.get('date');
      if (!date) return onTeam('calendar');
      // The bot leaves the team off for Phoenix, and only for Phoenix.
      return `${guild}/t/${encodeURIComponent(team ?? 'phoenix')}/calendar?date=${encodeURIComponent(date)}`;
    }
    case 'officer': {
      const tab = params.get('tab') ?? '';
      if (tab === 'boe') return `${guild}/boe`;
      if (tab === 'help') return '/help';
      return onTeam(pick(TABS, tab) ?? 'roster');
    }
  }

  // The name arrives percent-encoded and stays so.
  const profile = /^#profile\/([^/&?]*)(?:\/([a-z]*))?/i.exec(hash);
  if (profile) return `/old-profile?name=${profile[1]}&tab=${profile[2] ?? ''}`;
  if (view === 'news' || view === 'help') return `/${view}`;
  if (view === 'boe' || view === 'streams') return `${guild}/${view}`;
  const below = pick(VIEWS, view);
  if (below) return onTeam(below);
  // The front page is the front page; its old file name still has to go.
  return team ? onTeam('') : page[1] ? '/' : null;
}
