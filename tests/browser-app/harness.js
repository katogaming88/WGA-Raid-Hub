import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../browser/static-server.js';

// Browser tests for the new app in app/ (#1101 part 4). The current site's
// suite in tests/browser/ reads fixtures shaped for js/; the app reads through
// supabase-js with a different set of calls, so it gets its own small harness
// with the same two rules: serve the built app over http, and answer every
// request from here, recording anything unexpected so a new network call
// fails a test instead of reaching the internet.

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, '..', '..', 'app');
export const DIST = join(APP, 'dist');

export const DESKTOP = { width: 1280, height: 800 };
export const NARROW = { width: 480, height: 800 };

// The build inlines the hosted project from app/.env.production, so that is
// the host the page calls.
function supabaseHost() {
  const env = readFileSync(join(APP, '.env.production'), 'utf8');
  const url = /^VITE_SUPABASE_URL=(.+)$/m.exec(env)?.[1]?.trim();
  if (!url) throw new Error('app/.env.production has no VITE_SUPABASE_URL');
  return new URL(url);
}

// The headers app/public/_headers gives every page (#1412), with the content
// policy enforced rather than report-only, so a page that breaks it fails here
// before it reaches a report.
export function appHeaders(file = join(DIST, '_headers')) {
  const headers = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s+([\w-]+):\s*(.+)$/.exec(line);
    if (match) headers[match[1].replace(/-Report-Only$/, '')] = match[2];
  }
  return headers;
}

export async function startApp() {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('app/dist is missing. Build the app first: cd app && npm run build');
  }
  return startServer(DIST, { spaFallback: true, headers: appHeaders() });
}

export function launchBrowser() {
  return chromium.launch();
}

const TEAMS = [
  { id: 1, name: 'Phoenix', slug: 'phoenix', archived_at: null },
  { id: 2, name: 'Hellfire Rollers', slug: 'hellfire', archived_at: null }
];

// Who the signed-in states are. resolve_person()'s shape (#941).
// What every news-pictures address answers with: a flat 16:9 picture.
const NEWS_PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#3a4a63"/></svg>';

// Boss art linked from Warcraft Logs (#1681): a square in the boss's own
// color, from its fight id, so the headings tell apart in a screenshot.
const bossArt = (id) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="hsl(${(id * 47) % 360} 45% 40%)"/><circle cx="32" cy="26" r="13" fill="hsl(${(id * 47) % 360} 50% 65%)"/></svg>`;

const NEWS_TALL_PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#3a4a63"/></svg>';

export const PEOPLE = {
  officer: {
    discordId: 'discord-officer-1',
    person: {
      site_admin: false,
      guild_officer: false,
      boe_manager: false,
      teams: [
        {
          team_id: 1,
          team_member_id: 1,
          role: 'officer',
          characters: [{ player_id: 1, name_realm: 'Seedofficer-Illidan', url_code: 'abcd1234', archived_at: null }]
        }
      ]
    }
  },
  // A raider on team 1 with no character, so nothing is marked as theirs: guild pages are for members only (#1264).
  member: {
    discordId: 'discord-member-1',
    person: {
      site_admin: false,
      guild_officer: false,
      boe_manager: false,
      teams: [
        {
          team_id: 1,
          team_member_id: 900,
          role: 'raider',
          characters: []
        }
      ]
    }
  },
  // An Assistant on team 1 (#1649): the roster, calendar, attendance and report tools, no loot import.
  assistant: {
    discordId: 'discord-assistant-1',
    person: {
      site_admin: false,
      guild_officer: false,
      boe_manager: false,
      teams: [
        {
          team_id: 1,
          team_member_id: 901,
          role: 'assistant',
          characters: [{ player_id: 2, name_realm: 'Seedassistant-Illidan', url_code: 'efgh5678', archived_at: null }]
        }
      ]
    }
  },
  battlenetOnly: { discordId: null, person: null }
};

// What each rank has on a team and a guild, from the default grids the ranks
// migration seeds (#1645, #1647). The real my_permissions() reads the grids;
// here a state's person stands in for them.
const RAIDER_GRID = ['own_character', 'edit_own_wishlist'];
const ASSISTANT_GRID = [
  ...RAIDER_GRID,
  'edit_roster',
  'edit_schedule',
  'see_rsvps',
  'attendance',
  'manage_signups',
  'view_reports',
  'view_loot'
];
const OFFICER_GRID = [
  ...ASSISTANT_GRID,
  'manage_loot',
  'pay_boe_cuts',
  'promote_assistants',
  'view_team_audit_log',
  'change_discord_settings',
  'change_viserio_settings',
  'edit_recruiting'
];
const ADMIN_GRID = [
  'edit_boe_settings',
  'create_teams',
  'rename_archive_teams',
  'change_team_owner',
  'edit_guild_profile',
  'edit_own_bio',
  'edit_all_bios',
  'record_boe',
  'pay_any_boe',
  'view_every_team',
  'manage_recruiters'
];

function permissionsOf(person, teamId) {
  const role = person?.teams?.find((t) => t.team_id === teamId)?.role;
  const team = { officer: OFFICER_GRID, team_leader: OFFICER_GRID, assistant: ASSISTANT_GRID, raider: RAIDER_GRID }[
    role
  ];
  return { team: team ?? [], guild: person?.guild_officer ? ADMIN_GRID : [] };
}

// A session as supabase-js stores it. The token only has to look like a JWT
// that has not expired, so the client reads it from storage without calling
// the auth server.
export function storedSession({ battlenet, discord, providerToken }) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const identities = [];
  if (battlenet) {
    identities.push({ provider: 'custom:battlenet', identity_data: { custom_claims: { battletag: battlenet } } });
  }
  if (discord) {
    identities.push({
      provider: 'discord',
      identity_data: { full_name: discord, custom_claims: { global_name: discord } }
    });
  }
  return {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'user-1', exp, role: 'authenticated' })}.sig`,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    // The Battle.net access token a round trip leaves behind (#942 step 5b).
    ...(providerToken ? { provider_token: providerToken } : {}),
    user: { id: 'user-1', aud: 'authenticated', role: 'authenticated', identities, app_metadata: {}, user_metadata: {} }
  };
}

function json(body, headers = {}) {
  return { status: 200, contentType: 'application/json; charset=utf-8', headers, body: JSON.stringify(body) };
}

/**
 * Opens the app at `path` in a fresh context.
 *
 * @param {import('playwright').Browser} browser
 * @param {number} port
 * @param {{ path: string, viewport?: {width:number,height:number}, session?: object, who?: keyof PEOPLE,
 *           reducedMotion?: 'reduce'|'no-preference', colorScheme?: 'light'|'dark', sentinel?: string,
 *           tables?: Record<string, unknown[]>, person?: { discordId: string|null, person: object|null },
 *           click?: string, hideStreams?: boolean, afterClick?: string, touch?: boolean, rpc?: Record<string, unknown>, functions?: string[],
 *           functionAnswers?: Record<string, unknown>, sessionStorage?: Record<string, string>,
 *           clock?: string, teams?: object[], newsSeen?: string }} state
 */
export async function openApp(browser, port, state) {
  const host = supabaseHost();
  const context = await browser.newContext({
    viewport: state.viewport ?? DESKTOP,
    reducedMotion: state.reducedMotion ?? 'no-preference',
    // Pixels per CSS pixel: 2 for Help's guide pictures, so they stay sharp
    // shrunk into the guide panel on a high-density screen.
    deviceScaleFactor: state.scale ?? 1,
    colorScheme: state.colorScheme ?? 'dark',
    // A phone: a touch screen as the main pointer, so (pointer: coarse) matches.
    ...(state.touch ? { hasTouch: true, isMobile: true } : {})
  });
  // A page that reads "today", like Home's calendar, sees this date instead.
  if (state.clock) await context.clock.setFixedTime(new Date(state.clock));
  const page = await context.newPage();
  const unexpected = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err?.message ?? err)));
  // A load the content policy refused (#1412) counts as a page error.
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) pageErrors.push(message.text());
  });

  // What the app read on its way back from Battle.net or Discord (#942 step 5b).
  if (state.sessionStorage) {
    await context.addInitScript((entries) => {
      for (const [key, value] of entries) window.sessionStorage.setItem(key, value);
    }, Object.entries(state.sessionStorage));
  }
  // The app starts dark regardless of what the computer is set to (#2376), so a light
  // state is someone who picked light mode.
  if (state.colorScheme === 'light') {
    await context.addInitScript(() => window.localStorage.setItem('wga-theme', 'light'));
  }
  // The newest news post this browser has seen (#1102, #1230): its version, else its address.
  if (state.newsSeen) {
    await context.addInitScript((v) => window.localStorage.setItem('wga_news_last_seen', v), state.newsSeen);
  }
  if (state.session) {
    const key = `sb-${host.hostname.split('.')[0]}-auth-token`;
    await context.addInitScript(([k, v]) => window.localStorage.setItem(k, v), [key, JSON.stringify(state.session)]);
  }
  // `person` describes someone inline, for pages that need a particular raider.
  const who = state.person ?? (state.who ? PEOPLE[state.who] : null);
  // Rows per table for the pages that read them, answered whatever the filters.
  // characters and team_members are the alts reads (#942 step 5b): empty
  // unless a state lists them, like the other tables here.
  const tables = {
    players: [],
    player_equipped_gear: [],
    incoming_roster: [],
    // Bare/claimed roster Names (#1355): empty unless a state lists them.
    names: [],
    team_settings: [],
    // Each team's rank grid (#1645), which Settings > Ranks describes.
    team_rank_permissions: [],
    // The guild's grid and each permission's defaults (#1652).
    guild_rank_permissions: [],
    rank_permissions: [],
    // The per-tier switches (#939): empty means everything closed.
    team_seasons: [],
    characters: [],
    team_members: [],
    // The reports the progression sync has read (#1473): none unless a state lists them.
    team_raid_reports: [],
    // Main swap requests and the spec list they are asked with (#631): empty
    // unless a state lists them.
    main_swap_requests: [],
    // An officer's note on a character (#1360's player settings): none unless
    // a state lists one.
    player_officer_notes: [],
    // A raider's sims (#1443), read by the Wishlist tab: none unless a state lists them.
    character_sims: [],
    classes_specs: [],
    // Home (#1102): the loot feed, raid progression, the calendar, and the
    // stream widget every team page carries.
    rclc_loot: [],
    team_raid_progress: [],
    raid_schedule: [],
    raid_schedule_exceptions: [],
    // A title for one raid date (#1478).
    raid_night_titles: [],
    // The team default difficulty a raid night follows (#1361).
    team_schedule_settings: [],
    raid_rsvps: [],
    // M+ Groups (#1529), read by the Calendar's month and the M+ groups page: none unless a state lists them.
    mplus_groups: [],
    mplus_group_members: [],
    season_mplus_dungeons: [],
    // The boss lineup on a night (#1216): the season's bosses, each boss's
    // usual group, and the night's plan.
    seasons: [],
    raid_encounters: [],
    boss_groups: [],
    raid_night_bosses: [],
    raid_night_lineups: [],
    team_lineup_settings: [],
    team_boss_role_targets: [],
    team_raider_order: [],
    streamers: [],
    // News posts (#1230): empty unless a state lists them.
    news_posts: [],
    // Guild home (#1102): the guild officers, and what waits on an officer.
    site_settings: [],
    self_received_requests: [],
    season_signups: [],
    boe_items: [],
    // An expired team invite link (#2050): none.
    team_invite_links: [],
    // Attendance Manage and Scores (#1354): per-night status rows and the
    // Scoring table Commit writes to.
    attendance: [],
    scoring: [],
    // Who was in a night's log but not on the roster (#1846).
    attendance_log_names: [],
    // A team's shares for each mark (#1525): none, so the starting numbers.
    team_attendance_shares: [],
    // Officer Settings (#1357): season/raid catalog reads and the WCL
    // performance-baseline count, empty unless a state lists them.
    raid_zones: [],
    player_wcl_season_perf: [],
    // The audit page and My profile's week card (#1639): empty unless a state lists them.
    character_weeks: [],
    season_enchant_slots: [],
    season_enchants: [],
    season_gems: [],
    season_raid_bosses: [],
    mplus_dungeons: [],
    // Nobody on leave unless a state says so (#1860).
    team_leave: [],
    ...state.tables
  };

  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === '127.0.0.1' && url.port === String(port)) {
      return route.continue();
    }
    // The stream widget's Twitch players. axe does not look inside a
    // cross-origin frame, so the document only has to exist.
    if (url.hostname.endsWith('twitch.tv') || url.hostname.endsWith('ttvnw.net')) {
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stream</title>' });
    }
    // Wowhead's tooltip script and item icons: answered empty, never fetched.
    if (url.hostname.endsWith('zamimg.com') || url.hostname.endsWith('wowhead.com')) {
      return route.fulfill({ status: 200, body: '' });
    }
    // A crash is reported to Sentry (#1477); accepted here, never sent.
    if (url.hostname.endsWith('.sentry.io')) return route.fulfill({ status: 200, body: '' });
    if (url.hostname === 'assets.rpglogs.com') {
      const id = Number(url.pathname.match(/(\d+)-icon\.jpg$/)?.[1] ?? 0);
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: bossArt(id) });
    }

    if (url.host === host.host) {
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
      // A picture from the news-pictures bucket (#1230): a plain 16:9 image.
      if (url.pathname.startsWith('/storage/v1/object/public/news-pictures/')) {
        // A name starting "tall" is a portrait picture, to check nothing is cropped.
        const tall = url.pathname.split('/').pop().startsWith('tall');
        return route.fulfill({
          status: 200,
          contentType: 'image/svg+xml',
          body: tall ? NEWS_TALL_PICTURE : NEWS_PICTURE
        });
      }
      const rest = url.pathname.split('/rest/v1/')[1];
      if (rest === 'rpc/resolve_address') {
        // A guild page's address names no team, so none comes back.
        const teamKey = request.postDataJSON()?.p_team_key ?? null;
        return route.fulfill(
          json([
            {
              guild_id: 1,
              guild_key: 'wga',
              team_id: teamKey ? 1 : null,
              team_key: teamKey ? 'phoenix' : null,
              player_id: null,
              player_code: null,
              is_canonical: true
            }
          ])
        );
      }
      // The guild a public apply page names (#2328).
      if (rest === 'rpc/guild_public_name') return route.fulfill(json([{ guild_key: 'wga', name: 'We Go Again' }]));
      if (rest === 'rpc/current_discord_id') return route.fulfill(json(who?.discordId ?? null));
      // Earlier characters whose loot counts toward a raider's total (#942
      // step 5b): none unless the state says otherwise.
      if (rest === 'rpc/earlier_characters' && !state.rpc?.earlier_characters) return route.fulfill(json([]));
      if (rest === 'rpc/also_on_teams') return route.fulfill(json([]));
      // Nobody marked not welcome back (#1500) unless the state says otherwise.
      if (rest === 'rpc/team_welcome_back' && !state.rpc?.team_welcome_back) return route.fulfill(json([]));
      // Nobody on the team without a Member (#2367) unless the state says otherwise.
      if (rest === 'rpc/team_unnamed_members' && !state.rpc?.team_unnamed_members) return route.fulfill(json([]));
      // The live season, the first the state lists (#1531: its raids are raid_zones).
      if (rest === 'rpc/current_season' && !state.rpc?.current_season)
        return route.fulfill(json(state.tables?.seasons?.[0]?.code ?? null));
      if (rest === 'rpc/guild_welcome_back' && !state.rpc?.guild_welcome_back) return route.fulfill(json([]));
      // Each member's accounts, for the Roster's accounts line (#1360,
      // #1484): from the state's team_members, Discord by its id, no
      // Battle.net and no names, unless the state says otherwise.
      if (rest === 'rpc/team_member_accounts' && !state.rpc?.team_member_accounts) {
        const members = (state.tables?.team_members ?? []).filter((m) => !m.archived_at);
        return route.fulfill(
          json(
            members.map((m) => ({
              team_member_id: m.id,
              battlenet: false,
              battletag: null,
              discord: !!m.discord_id,
              discord_username: null
            }))
          )
        );
      }
      // The team's first raid night in the tier (#1269): none unless the
      // state says otherwise, which reads as the tier's own start.
      if (rest === 'rpc/team_season_start' && !state.rpc?.team_season_start) return route.fulfill(json(null));
      if (rest === 'rpc/resolve_person') return route.fulfill(json(who?.person ?? null));
      if (rest === 'rpc/my_permissions' && !state.rpc?.my_permissions) {
        return route.fulfill(json(permissionsOf(who?.person, request.postDataJSON()?.p_team_id ?? null)));
      }
      if (rest === 'rpc/my_permission_team_ids' && !state.rpc?.my_permission_team_ids) {
        const perm = request.postDataJSON()?.p_permission;
        const ids = (who?.person?.teams ?? [])
          .map((t) => t.team_id)
          .filter((id) => permissionsOf(who.person, id).team.includes(perm));
        return route.fulfill(json(ids));
      }
      // The signed-in raider's signup, which My profile reads for a character
      // not on the roster yet (#1609): none unless the state says otherwise.
      if (rest === 'rpc/get_own_signup' && !state.rpc?.get_own_signup) return route.fulfill(json([]));
      // The sidebar asks for the signed-in person's applications (#1547).
      if (rest === 'rpc/my_applications' && !state.rpc?.my_applications) return route.fulfill(json([]));
      // Linked devices on your own profile (#1452): none unless a state says.
      if (rest === 'rpc/my_sync_devices' && !state.rpc?.my_sync_devices) return route.fulfill(json([]));
      // The boss tip's Recommended setup (#1935): not on the team plan unless a state says so.
      if (rest === 'rpc/team_boss_setups' && !state.rpc?.team_boss_setups) {
        return route.fulfill(json({ team_plan: false, setups: [] }));
      }
      // Not a recruiter unless a state says so (#1550).
      if (rest === 'rpc/my_recruiter_code' && !state.rpc?.my_recruiter_code) return route.fulfill(json(null));
      if (rest === 'rpc/my_recruits' && !state.rpc?.my_recruits) return route.fulfill(json([]));
      // The Members tab's Recruiter column: no recruiters unless a state says so.
      if (rest === 'rpc/guild_recruiter_list' && !state.rpc?.guild_recruiter_list) return route.fulfill(json([]));
      // The sidebar counts the recruits waiting on officers for anyone who may
      // open the Recruits page (#1549): nobody, unless the state says otherwise.
      if (rest === 'rpc/team_recruits' && !state.rpc?.team_recruits) {
        return route.fulfill(json({ access: 'manage', min_item_level: null, needs: [], recruits: [] }));
      }
      // The sidebar counts attendance items needing a look for anyone who may
      // set them (#1846): none, unless the state says otherwise. So are the
      // RSVPs the list's reason lines read.
      if (rest === 'rpc/attendance_items_waiting' && !state.rpc?.attendance_items_waiting) {
        return route.fulfill(json(0));
      }
      if (rest === 'rpc/attendance_rsvps_before_start' && !state.rpc?.attendance_rsvps_before_start) {
        return route.fulfill(json([]));
      }
      // Guild creation is off unless the state says otherwise (#1226).
      if (rest === 'rpc/guild_creation_open' && !state.rpc?.guild_creation_open) return route.fulfill(json(false));
      // A night nobody has filled (#1933) shows nothing unless a state says so, and the fill before a save is a no-op.
      if (rest === 'rpc/raid_night_from_groups' && !state.rpc?.raid_night_from_groups) {
        return route.fulfill(json({ bosses: [], places: [] }));
      }
      if (rest === 'rpc/plan_raid_night' && !state.rpc?.plan_raid_night) return route.fulfill(json(0));
      // A team with no pull order of its own (#2058).
      if (rest === 'rpc/team_pull_order' && !state.rpc?.team_pull_order) return route.fulfill(json([]));
      // A team with no Viserio key: Boss Lineup shows no Send to Viserio (#1514).
      if (rest === 'rpc/team_sends_lineups_to_viserio' && !state.rpc?.team_sends_lineups_to_viserio) {
        return route.fulfill(json(false));
      }
      // A character's places in the priority lists (#1699), counted from the
      // state's priority_order as the function counts them.
      if (rest === 'rpc/player_priority_places' && !state.rpc?.player_priority_places) {
        const { p_player_id: player, p_season: season } = request.postDataJSON();
        const rows = (tables.priority_order ?? []).filter((r) => r.season === season);
        return route.fulfill(
          json(
            rows
              .filter((r) => r.player_id === player)
              .map((r) => {
                const list = rows.filter((o) => o.item_id === r.item_id && o.track === r.track);
                const place = list.filter((o) => o.rank <= r.rank).length;
                return { item_id: r.item_id, track: r.track, place, total: list.length };
              })
          )
        );
      }
      // Other RPCs a state expects, like a form's submit.
      if (rest?.startsWith('rpc/') && state.rpc && rest.slice(4) in state.rpc) {
        return route.fulfill(json(state.rpc[rest.slice(4)]));
      }
      // Edge Functions a state expects, like the Discord notice.
      const fn = url.pathname.split('/functions/v1/')[1];
      if (fn && state.functionAnswers && fn in state.functionAnswers) {
        return route.fulfill(json(state.functionAnswers[fn]));
      }
      if (fn && state.functions?.includes(fn)) return route.fulfill(json({ ok: true }));
      if (rest === 'guilds') {
        // The one guild; a state's guilds row adds to it, as its officer bios (#1647).
        const guild = { id: 1, name: 'We Go Again', url_key: 'wga', region: 'us', realm: 'Tichondrius' };
        return route.fulfill(json({ ...guild, ...tables.guilds?.[0] }));
      }
      if (rest === 'teams') return route.fulfill(json(state.teams ?? TEAMS));
      if (rest === 'account_preferences') return route.fulfill(json(null));
      if (rest in tables) {
        // A read of one row by its id (a panel opening on one player, #1360)
        // gets that row, as PostgREST filters it, where the state's rows carry
        // ids (site_settings' don't); every other read is answered whatever
        // its filters.
        const byId = url.searchParams.get('id')?.match(/^eq\.(\d+)$/)?.[1];
        const all = tables[rest];
        let rows = byId && all.some((r) => 'id' in r) ? all.filter((r) => String(r.id) === byId) : all;
        // So are is.null and not.is.null, so one players list answers both the
        // roster and the Archived tab (#1360); a row without the column reads
        // as null.
        for (const [column, value] of url.searchParams) {
          if (value === 'is.null' || value === 'not.is.null') {
            rows = rows.filter((r) => (r?.[column] == null) === (value === 'is.null'));
          }
        }
        // A count with no rows (Guild home's officer panel): the total is in
        // the Content-Range header.
        if (request.method() === 'HEAD') {
          return route.fulfill({
            status: 200,
            headers: {
              'content-range': `*/${rows.length}`,
              'access-control-allow-origin': '*',
              'access-control-expose-headers': 'Content-Range'
            },
            body: ''
          });
        }
        const single = /vnd\.pgrst\.object/.test(request.headers()['accept'] ?? '');
        return route.fulfill(json(single ? (rows[0] ?? null) : rows));
      }
    }

    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });

  await page.goto(`http://127.0.0.1:${port}${state.path}`, { waitUntil: 'load' });
  await page.waitForSelector(state.sentinel ?? 'main h1', { timeout: 20000 });
  // The fixed Streams panel covers the last content at a short window; a click
  // into that corner can opt out of it (#1344).
  if (state.hideStreams) await page.addStyleTag({ content: '.stream-widget { display: none }' });
  // A state reached by clicking once the page is there, like a tab.
  if (state.click) await page.click(state.click);
  // What the click opens, when it loads data of its own first.
  if (state.afterClick) await page.waitForSelector(state.afterClick, { timeout: 20000 });
  return { context, page, unexpected, pageErrors };
}

// Guild pages are for members only (#1264): a state that opens a /g/ page
// without signing anyone in opens it as a raider on team 1 instead.
export function asMember(state) {
  if (!state.path?.startsWith('/g/') || state.session || state.who || state.person) return state;
  return { ...state, session: storedSession({ battlenet: 'Member#1', discord: 'Member' }), who: 'member' };
}
