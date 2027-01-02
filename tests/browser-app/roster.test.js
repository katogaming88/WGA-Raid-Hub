import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { asMember, launchBrowser, openApp, startApp, storedSession } from './harness.js';
import {
  SCENARIO,
  SIGNUP_SEASON_APP_ROW,
  EXPECTED_CURRENT,
  EXPECTED_INCOMING,
  withoutCounts
} from '../behavior/roster.js';

// The new app's Roster page against the behavior recorded from the current
// site's Roster tab (tests/browser/roster-recorded.test.js, #1102 step 1).

const ROSTER_TABLES = {
  players: SCENARIO.players,
  incoming_roster: SCENARIO.incoming,
  team_seasons: [SIGNUP_SEASON_APP_ROW]
};

const STATE = asMember({
  path: '/g/wga/t/phoenix/roster',
  sentinel: 'table.roster-table',
  tables: ROSTER_TABLES
});

// The shape tests/behavior/roster.js describes, read from the new markup.
function readTable(table) {
  return table.evaluate((root) => {
    const groups = [];
    for (const body of root.querySelectorAll('tbody')) {
      const heading = body.querySelector('.role-row th');
      // The rows below the role groups: Members with no character, and
      // characters with no spec yet (#1724), which the current site hides.
      if (!heading) continue;
      const group = {
        label: heading.querySelector('.role-name').textContent.trim(),
        count: Number(heading.querySelector('.role-count').textContent),
        rows: []
      };
      for (const tr of body.querySelectorAll('tr:not(.role-row)')) {
        group.rows.push({
          name: tr.querySelector('.raider-name').textContent.trim(),
          character: tr.querySelector('.raider-character')?.textContent.trim() ?? null,
          // "Frost Mage": the spec is the words before the class.
          spec: tr.querySelector('.raider-spec').textContent.trim().split(' ')[0]
        });
      }
      groups.push(group);
    }
    return { groups };
  });
}

let server;
let browser;

beforeAll(async () => {
  server = await startApp();
  browser = await launchBrowser();
});

afterAll(async () => {
  if (browser) await browser.close();
  if (server) await server.close();
});

describe('Roster page (new app), checked against the current site', () => {
  let opened;

  beforeAll(async () => {
    opened = await openApp(browser, server.port, STATE);
  });

  afterAll(async () => {
    if (opened) await opened.context.close();
  });

  it('groups the roster by role and sorts each group by the name shown', async () => {
    const table = opened.page.getByRole('table', { name: 'Current roster' });
    expect(withoutCounts(await readTable(table))).toEqual(EXPECTED_CURRENT);
    expect(opened.pageErrors).toEqual([]);
    expect(opened.unexpected).toEqual([]);
  });

  it('offers next season’s roster, named for the signup season, with its approved signups', async () => {
    // The current site still says "Roster (Tentative)"; the new app says "Projected Roster".
    const tab = opened.page.getByRole('tab', { name: `${SCENARIO.signupSeasonName} Projected Roster` });
    await tab.click();
    // The new app counts who has signed up (#1342); the current site's
    // "Pending Raiders" title is the same number.
    const signedUp = EXPECTED_INCOMING.groups.reduce((n, g) => n + g.count, 0);
    const heading = opened.page.getByRole('main').getByRole('heading', { level: 2, name: `${signedUp} signed up` });
    await expect(heading.count()).resolves.toBe(1);
    const table = opened.page.getByRole('table', { name: 'Projected roster' });
    expect(await readTable(table)).toEqual({ groups: EXPECTED_INCOMING.groups });
  });
});

describe('Roster page (new app) layout', () => {
  it('puts the summary above the roster table', async () => {
    const opened = await openApp(browser, server.port, STATE);
    try {
      const top = (selector) => opened.page.locator(selector).evaluate((el) => el.getBoundingClientRect().top);
      expect(await top('#roster-panel-current .roster-summary')).toBeLessThan(
        await top('#roster-panel-current .roster-table-wrap')
      );
    } finally {
      await opened.context.close();
    }
  });
});

describe('Projected Roster (new app), officer checkboxes', () => {
  it('centers each checkbox under its heading (#1872)', async () => {
    const opened = await openApp(browser, server.port, {
      ...STATE,
      session: storedSession({ battlenet: 'Kato#1499', discord: 'Phoenix Officer' }),
      who: 'officer',
      tables: {
        ...ROSTER_TABLES,
        season_signups: SCENARIO.incoming.map((r) => ({
          id: r.signup_id,
          is_trial: null,
          is_backup_tank: false,
          is_backup_healer: false
        }))
      }
    });
    try {
      await opened.page.getByRole('tab', { name: `${SCENARIO.signupSeasonName} Projected Roster` }).click();
      const centers = await opened.page.getByRole('table', { name: 'Projected roster' }).evaluate((table) => {
        const mid = (el) => {
          const r = el.getBoundingClientRect();
          return r.left + r.width / 2;
        };
        const heads = [...table.querySelectorAll('thead th.col-check')];
        const box = table.querySelector('tbody td.col-check input');
        const cell = box.closest('td');
        return { head: mid(heads[0]), box: mid(box), cell: mid(cell) };
      });
      expect(Math.abs(centers.box - centers.head)).toBeLessThan(2);
    } finally {
      await opened.context.close();
    }
  });
});

describe('Roster page (new app), without approved signups', () => {
  it('shows no next-season tab', async () => {
    const opened = await openApp(browser, server.port, { ...STATE, tables: { ...ROSTER_TABLES, incoming_roster: [] } });
    try {
      await expect(opened.page.getByRole('tablist').count()).resolves.toBe(0);
    } finally {
      await opened.context.close();
    }
  });
});

describe('Roster page (new app), with no tier open for signups', () => {
  it('calls the tab Next Season Roster', async () => {
    const opened = await openApp(browser, server.port, {
      ...STATE,
      tables: { ...ROSTER_TABLES, team_seasons: [] }
    });
    try {
      await expect(opened.page.getByRole('tab', { name: 'Next Season Projected Roster' }).count()).resolves.toBe(1);
    } finally {
      await opened.context.close();
    }
  });
});

describe('Roster page (new app), spec icons', () => {
  it('shows each raider’s spec icon, loaded from the app', async () => {
    const opened = await openApp(browser, server.port, STATE);
    try {
      const table = opened.page.getByRole('table', { name: 'Current roster' });
      await table.locator('img.spec-icon').first().waitFor();
      // A character with no spec yet (#1724) has no icon to show.
      const icons = await table.locator('tbody tr:not(.role-row):not(.name-only-row)').evaluateAll((rows) =>
        rows.map((tr) => {
          const img = tr.querySelector('img.spec-icon');
          return img && img.complete && img.naturalWidth > 0 && img.getAttribute('alt') === '';
        })
      );
      expect(icons.length).toBeGreaterThan(0);
      expect(icons.every(Boolean)).toBe(true);
      expect(opened.unexpected).toEqual([]);
    } finally {
      await opened.context.close();
    }
  });
});

// #2046: only the first raider has a membership with a Name, so only their row
// has the "..." menu (Archive Member moved into the cog's panel, #2199); the cog
// still lines up down the table.
export const MIXED_ACTIONS = {
  ...ROSTER_TABLES,
  team_settings: [{}],
  players: SCENARIO.players.map((p, i) => (i === 0 ? { ...p, team_member_id: 900 } : p)),
  team_members: [{ id: 900, person_id: 1900, archived_at: null }],
  names: [{ id: 900, label: 'Claimed Raider', team_member_id: 900, role: null }]
};

describe('Roster page (new app), row actions', () => {
  it('puts the cog in one column, rightmost, whether or not a row has the "..." menu', async () => {
    const opened = await openApp(browser, server.port, {
      ...STATE,
      tables: MIXED_ACTIONS,
      session: storedSession({ battlenet: 'Kato#1499', discord: 'Phoenix Officer' }),
      who: 'officer',
      sentinel: 'table.roster-table .settings-row-button'
    });
    try {
      const page = opened.page;
      await expect(page.locator('table.roster-table .name-actions').count()).resolves.toBeGreaterThan(0);
      const rights = await page
        .locator('table.roster-table .settings-row-button')
        .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().right)));
      expect(rights.length).toBeGreaterThan(1);
      expect(new Set(rights).size).toBe(1);
      // The cog is always the rightmost button.
      const order = await page
        .locator('table.roster-table .row-actions')
        .evaluateAll((els) =>
          els
            .filter((el) => el.querySelector('.name-actions') && el.querySelector('.settings-row-button'))
            .map(
              (el) =>
                el.querySelector('.name-actions').getBoundingClientRect().right <=
                el.querySelector('.settings-row-button').getBoundingClientRect().left
            )
        );
      expect(order.length).toBeGreaterThan(0);
      expect(order.every(Boolean)).toBe(true);
    } finally {
      await opened.context.close();
    }
  });
});

describe('Roster page (new app), attendance and items awarded', () => {
  const OFFICER_TABLES = {
    ...ROSTER_TABLES,
    team_settings: [{}],
    // The window the officer columns count over (#1269): the tier, starting
    // on this team's first raid night, which the rpc answers below.
    seasons: [
      {
        code: 'MID2',
        display_name: 'Midnight Season 2',
        starts_at: '2026-07-18',
        ends_at: '2026-12-31'
      }
    ],
    attendance: SCENARIO.players.slice(0, 1).flatMap((p) => [
      { player_id: p.id, raid_date: '2026-08-12', status: 'Present', report_excluded: false },
      { player_id: p.id, raid_date: '2026-08-14', status: 'No Show', report_excluded: false }
    ]),
    rclc_loot: [
      {
        id: 1,
        player_id: SCENARIO.players[0].id,
        track: 'Hero',
        season: 'MID2',
        awarded_at: '2026-08-20T18:00:00Z',
        items: { name: 'X' }
      }
    ]
  };
  const columns = (page) => page.getByRole('table', { name: 'Current roster' }).locator('thead th').allTextContents();

  it('are shown to an officer', async () => {
    const opened = await openApp(browser, server.port, {
      ...STATE,
      tables: OFFICER_TABLES,
      session: storedSession({ battlenet: 'Kato#1499', discord: 'Phoenix Officer' }),
      who: 'officer',
      sentinel: 'table.roster-table .roster-attendance'
    });
    try {
      expect((await columns(opened.page)).map((c) => c.trim())).toEqual(
        expect.arrayContaining(['Attendance', 'Items'])
      );
      const first = opened.page.locator('table.roster-table tbody tr', {
        has: opened.page.locator('.raider-name', {
          hasText: SCENARIO.players[0].nickname || SCENARIO.players[0].name_realm.split('-')[0]
        })
      });
      await expect(first.locator('.roster-attendance').textContent()).resolves.toBe('50.0%');
      await expect(first.locator('.roster-items').textContent()).resolves.toBe('1');
      expect(opened.unexpected).toEqual([]);
    } finally {
      await opened.context.close();
    }
  });

  it('are not shown to a raider, who never reads them', async () => {
    const reads = [];
    const opened = await openApp(browser, server.port, { ...STATE, tables: OFFICER_TABLES });
    opened.page.on('request', (r) => reads.push(new URL(r.url()).pathname));
    try {
      await opened.page.waitForLoadState('networkidle');
      expect((await columns(opened.page)).map((c) => c.trim())).not.toContain('Attendance');
      await expect(opened.page.locator('.roster-attendance').count()).resolves.toBe(0);
      expect(reads.some((path) => path.endsWith('/rest/v1/attendance') || path.endsWith('/rest/v1/rclc_loot'))).toBe(
        false
      );
    } finally {
      await opened.context.close();
    }
  });
});

describe('Archived tab (#2407)', () => {
  // A member with two archived characters, then someone with one.
  const archived = (player, id, teamMemberId, archivedAt) => ({
    ...player,
    id,
    name_realm: `Archived${id}-Illidan`,
    nickname: null,
    team_member_id: teamMemberId,
    archived_at: archivedAt
  });

  for (const width of [1280, 390]) {
    it(`indents a member’s characters under their header, and nobody else, at ${width}px`, async () => {
      const opened = await openApp(browser, server.port, {
        ...STATE,
        viewport: { width, height: 844 },
        tables: {
          ...ROSTER_TABLES,
          players: [
            ...SCENARIO.players,
            archived(SCENARIO.players[0], 90, 900, '2026-09-20T23:30:00Z'),
            archived(SCENARIO.players[1], 92, 900, '2026-09-10T23:30:00Z'),
            archived(SCENARIO.players[1], 91, null, '2026-09-01T23:30:00Z')
          ]
        },
        session: storedSession({ battlenet: 'Kato#1499', discord: 'Phoenix Officer' }),
        who: 'officer'
      });
      try {
        await opened.page.getByRole('tab', { name: 'Archived (2)' }).click();
        const table = opened.page.getByRole('table', { name: 'Archived', exact: true });
        await table.waitFor();
        const lefts = (selector) =>
          table.locator(selector).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));
        const grouped = await lefts('.archived-char .spec-icon');
        const single = await lefts('tbody tr:not(.archived-char) .spec-icon');
        expect(grouped).toHaveLength(2);
        expect(single).toHaveLength(1);
        for (const left of grouped) expect(left).toBeGreaterThanOrEqual(single[0] + 10);
      } finally {
        await opened.context.close();
      }
    });
  }
});
