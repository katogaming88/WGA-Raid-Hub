import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { matchRoutes } from 'react-router';
import { routes } from '../routes';
import { renderApp } from '../test/renderApp';
import { asMember, seededHandlers } from '../test/fakeSupabase';
import { oldAddress } from './oldLinks';

const move = (address: string) => {
  const url = new URL(address, 'https://wgaraidhub.com');
  return oldAddress(url.pathname, url.search, url.hash);
};
const P = '/g/wga/t/phoenix';

// Every kind of address the old site used or the bot posted (#1105).
const MOVED: [string, string][] = [
  ['/index.html', '/'],
  ['/?team=hellfire', '/g/wga/t/hellfire'],
  ['/index.html?team=phoenix', P],
  ['/index.html?team=phoenix#roster', `${P}/roster`],
  ['/index.html?team=phoenix#history', `${P}/history`],
  ['/index.html?team=phoenix#signup', `${P}/signup`],
  ['/index.html?team=phoenix#about', `${P}/officers`],
  ['/index.html?team=phoenix#streams', '/g/wga/streams'],
  ['/index.html?team=phoenix#news', '/news'],
  ['/index.html?team=phoenix#help', '/help'],
  ['/index.html?team=immolation#boe', '/g/wga/boe'],
  ['/#signup', '/my-team/signup'],
  ['/#roster', '/my-team/roster'],
  ['/#profile/K%C3%A4t/wishlist', '/old-profile?name=K%C3%A4t&tab=wishlist'],
  ['/#profile/Kat', '/old-profile?name=Kat&tab='],
  ['/index.html?team=phoenix#profile/Kat/gear', '/old-profile?name=Kat&tab=gear'],
  ['/calendar.html?date=2026-12-29', `${P}/calendar?date=2026-12-29`],
  ['/calendar.html?date=2026-12-29&team=immolation', '/g/wga/t/immolation/calendar?date=2026-12-29'],
  ['/calendar.html?team=immolation', '/g/wga/t/immolation/calendar'],
  ['/calendar.html', '/my-team/calendar'],
  ['/officer.html', '/my-team/roster'],
  ['/officer.html?tab=signups', '/my-team/roster'],
  ['/officer?tab=signups&team=hellfire', '/g/wga/t/hellfire/roster'],
  ['/officer.html?team=phoenix&tab=nonsense', `${P}/roster`],
  ['/officer.html?team=phoenix&tab=constructor', `${P}/roster`],
  ...(
    [
      ['loot', 'officer/import'],
      ['priority', 'officer/priority'],
      ['bis', 'officer/reviews'],
      ['attendance', 'officer/attendance'],
      ['scoring', 'officer/priority'],
      ['mplus', 'officer/attendance'],
      ['requests', 'officer/reviews'],
      ['schedule', 'calendar'],
      ['season', 'officer/settings/season'],
      ['bios', 'officers'],
      ['audit', 'officer/settings/audit-log'],
      ['reports', 'officer/reports/loot-fairness'],
      ['admin', 'officer/settings']
    ] as const
  ).map(([tab, to]): [string, string] => [`/officer.html?team=phoenix&tab=${tab}`, `${P}/${to}`]),
  ['/officer.html?team=phoenix&tab=help', '/help'],
  ['/officer.html?tab=boe', '/g/wga/boe'],
  ['/guild.html', '/g/wga'],
  ['/guild', '/g/wga'],
  ['/guild.html#teams', '/g/wga'],
  ['/guild.html#streams', '/g/wga/streams'],
  ['/guild.html#news', '/news'],
  ['/guild.html#about', '/g/wga/officers'],
  ['/guild.html#boe', '/g/wga/boe'],
  ['/boe.html?team=phoenix', '/g/wga/boe'],
  ['/admin.html', '/site-admin']
];

describe('old addresses', () => {
  it.each(MOVED)('%s opens %s', (from, to) => {
    expect(move(from)).toBe(to);
    // The new address is a real page, and is not itself moved again.
    const { pathname } = new URL(to, 'https://wgaraidhub.com');
    expect(matchRoutes(routes, pathname)?.at(-1)?.route.path).not.toBe('*');
    expect(move(to)).toBeNull();
  });

  it.each([
    '/',
    '/#top',
    '/?code=abc',
    '/?error=access_denied',
    '/#constructor',
    '/g/wga',
    `${P}/calendar?date=2026-12-29`,
    '/news',
    '/news/welcome?team=phoenix',
    '/join/phoenix-abc'
  ])('leaves %s alone', (address) => {
    expect(move(address)).toBeNull();
  });

  it('keeps an odd team name inside its own part of the address', () => {
    expect(move('/?team=..%2F..%2Fnews')).toBe('/g/wga/t/..%2F..%2Fnews');
  });
});

describe('an old link that named no team', () => {
  it("opens the page on the reader's own team", async () => {
    const base = seededHandlers();
    const { router } = renderApp(
      '/my-team/signup',
      asMember({
        ...base,
        from: (read) =>
          read.table === 'teams' && read.columns?.includes('guilds(')
            ? { data: [{ id: 1, slug: 'phoenix', guilds: { url_key: 'wga' } }] }
            : base.from!(read)
      })
    );
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/signup`));
  });

  it('asks someone signed out to sign in, staying on the address', async () => {
    const { router } = renderApp('/my-team/roster');
    expect(await screen.findByText('Sign in to open this page on your team.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/my-team/roster');
  });
});
