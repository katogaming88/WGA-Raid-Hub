// blizzard-gear-sync: syncs equipped gear from the Blizzard Game Data
// Profile API's Character Equipment Summary endpoint into
// public.player_equipped_gear, so generate_priority_order() has "what's
// already equipped in this slot" data without needing a client-side fetch.
//
// Two callers, same logic, matching the two existing cron-vs-JWT function
// shapes this repo already has (twitch-live-check vs wcl-sync):
//   - Scheduled full sweep, no logged-in caller: gated on the
//     x-cron-secret header against BLIZZARD_GEAR_SYNC_SECRET (see the
//     pg_cron migration), writes with the service role, loops every team.
//   - Officer-triggered on-demand sync: forwards the caller's JWT (like
//     wcl-sync), checks has_team_permission(teamId)/is_site_admin, and syncs only
//     that team's roster -- or a single player, if playerId is passed.
// verify_jwt is off for this function in supabase/config.toml (#958), which
// the CLI reads at deploy, so a bare `supabase functions deploy` keeps it
// reachable without Supabase's own JWT gate. It does its own auth check
// either way.
//
// Unlike Raider.IO (this repo's original design for this feature, #845),
// the Blizzard API needs OAuth client-credentials (BLIZZARD_CLIENT_ID/
// BLIZZARD_CLIENT_SECRET, already used by scripts/fetch-item-stats.js) --
// that secret can't be exposed to the browser, so this sync can no longer
// run as a direct client-side fetch the way the Raider.IO tier sync
// (js/common.js's fetchRaiderIoGear) still does for class-tier detection.
// That existing tier sync is untouched -- Raider.IO stays the source for
// class-tier-set detection, only equipped-gear-track detection moved here.
//
// Track label: originally derived from an equipped item's own
// `name_description.display_string` ("Heroic"/"Mythic"/etc), but that only
// ever covered actual raid drops -- a Mythic+/crafted/delve piece carries a
// completely different descriptor (or none at all), so most of a real
// roster's gear showed no label whatsoever (confirmed live, #845). Kat
// pointed at WoWAudit/Viserio-style tools instead, which show a full
// Explorer/Adventurer/Veteran/Champion/Hero/Myth breakdown for every
// equipped item regardless of source -- that only works off a season's
// published item-level floor per track (cross-checked live against
// WoWAudit's own embedded per-season config), not any Blizzard API field.
// So for gear with no track bonus id (see loadBonusTrackMap below), `track`
// is the highest track whose floor in the current tier's season_track_floors
// rows the item's item_level clears. The floors are the tier's, the same for
// every team, and arrive with the migration that adds the tier (#1267).
//
// Kat-confirmed live: adjacent tracks' ilvl ranges genuinely overlap within
// a single track's own upgrade ranks (e.g. Champion's later ranks and
// Hero's earlier ranks land at similar item levels) -- there is no way to
// perfectly separate them at the boundary from ilvl alone. Not a bug here:
// it mirrors how WoWAudit's own single-floor-per-track display works. Ties
// resolve to the HIGHER track (descending scan, first match wins), matching
// the fairness comparison's own "already itemized at least this well"
// philosophy -- an ambiguous boundary item undercounting as a lower track
// would be the wrong direction to err in for that comparison.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { VERSION } from './version.ts';
import {
  buildOutcome,
  columnFor,
  newTally,
  noteEquipmentStatus,
  noteError,
  type Tally,
  type Trigger
} from './outcome.ts';
import { bonusStepsFromRows, buildRows, realCharacters, type BonusStep } from './rows.ts';
import { saveGear } from './save.ts';
import { loadTierFloors } from './floors.ts';
import { loadCrestStats, syncWeek, type ProfileAnswer } from './weekly.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

// The item's own bonus IDs are the real track signal, and the only one that
// can separate tracks whose item-level ranges overlap (Hero 6/6 and Myth 2/6
// are both 321). track_bonus_ids holds the mapping; see
// 20260913013949_track_bonus_ids_and_equipped_bonus_list.sql for how badly
// the item-level guess in rows.ts scored when measured against the live roster.
// A failed read stops the run before it writes: guessed tracks are worse than
// no write, since the previous run's tracks are still right.
async function loadBonusTrackMap(supabase: SupabaseClient<any>): Promise<Map<number, BonusStep>> {
  const { data, error } = await supabase.from('track_bonus_ids').select('bonus_id, track, rank, season');
  if (error) throw new Error('Failed to load track_bonus_ids: ' + error.message);
  return bonusStepsFromRows(data || []);
}

// Same realm-slug conversion as wcl-sync's realmToServerSlug (ported from
// gs/WCL.gs) -- Blizzard's own Profile API realm slugs follow the identical
// convention (apostrophe dropped not hyphenated, camelCase/digit boundaries
// hyphenated, spaces hyphenated), confirmed live against a real roster
// character's equipment endpoint (#845).
function realmSlug(realm: string): string {
  const r = String(realm || '').trim();
  if (r.indexOf("'") !== -1) {
    return r.replace(/'/g, '').toLowerCase();
  }
  return r
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])(\d)/g, '$1-$2')
    .replace(/\s+/g, '-')
    .toLowerCase();
}

async function getBlizzardToken(clientId: string, clientSecret: string): Promise<string | null> {
  const res = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(`${clientId}:${clientSecret}`),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

type EquipmentAnswer = { status: number; items: any[] | null };

// One character profile endpoint ('equipment', 'encounters/raids', ...).
async function fetchProfile(firstName: string, realm: string, endpoint: string, token: string): Promise<ProfileAnswer> {
  const url =
    'https://us.api.blizzard.com/profile/wow/character/' +
    encodeURIComponent(realmSlug(realm)) +
    '/' +
    encodeURIComponent(firstName.toLowerCase()) +
    // 'summary' is the character's own address, with no endpoint after it.
    (endpoint === 'summary' ? '' : '/' + endpoint) +
    '?namespace=profile-us&locale=en_US';
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, data: res.ok ? await res.json() : null };
}

async function fetchEquipment(firstName: string, realm: string, token: string): Promise<EquipmentAnswer> {
  const { status, data } = await fetchProfile(firstName, realm, 'equipment', token);
  return { status, items: data?.equipped_items || null };
}

// What syncRoster needs for the weekly row (#1636): the service-role client
// (only the syncs write character_weeks), the season's crest ids, and the
// characters already done this run, so a raider on two teams is read once.
type WeekContext = { db: SupabaseClient<any>; crestStats: Map<number, string>; done: Set<string> };

async function syncCharacterWeek(
  firstName: string,
  realm: string,
  nameRealm: string,
  token: string,
  week: WeekContext,
  tally: Tally
) {
  const key = nameRealm.replace(/ /g, '').toLowerCase();
  if (week.done.has(key)) return;
  week.done.add(key);
  const result = await syncWeek(
    (endpoint) => fetchProfile(firstName, realm, endpoint, token),
    week.db,
    nameRealm,
    week.crestStats,
    new Date()
  );
  for (const r of result.refused) noteEquipmentStatus(tally, r.status, nameRealm + ' (' + r.endpoint + ')');
  if (result.saveError) {
    console.error('blizzard-gear-sync: weekly row save failed for', nameRealm, result.saveError);
    noteError(tally, result.saveError);
  }
}

async function syncRoster(
  supabase: SupabaseClient<any>,
  teamId: number,
  players: Array<{ id: number; name_realm: string }>,
  thresholds: Record<string, number> | null,
  token: string,
  bonusTracks: Map<number, BonusStep>,
  week: WeekContext,
  tally: Tally
): Promise<void> {
  // The Sandbox fake raiders are left out and not counted (#2029).
  const real = realCharacters(players);
  tally.players += real.length;

  for (const player of real) {
    const parts = String(player.name_realm || '').split('-');
    const firstName = (parts[0] || '').trim();
    const realm = parts.slice(1).join('-').trim();
    if (!firstName || !realm) {
      tally.skipped++;
      continue;
    }

    // The weekly row is read alongside the gear, so the run takes no longer.
    const [answer] = await Promise.all([
      fetchEquipment(firstName, realm, token),
      syncCharacterWeek(firstName, realm, player.name_realm, token, week, tally)
    ]);
    if (!answer.items) {
      if (answer.status >= 400) noteEquipmentStatus(tally, answer.status, player.name_realm);
      tally.skipped++;
      continue;
    }
    const equippedItems = answer.items;

    const rows = buildRows(player.id, teamId, equippedItems, thresholds, bonusTracks).map((r) => ({
      ...r,
      synced_at: new Date().toISOString()
    }));
    const saveError = await saveGear(supabase, player.id, rows);
    if (saveError) {
      console.error('blizzard-gear-sync: save failed for player', player.id, saveError);
      noteError(tally, saveError);
      tally.skipped++;
      continue;
    }
    tally.synced++;
  }
}

// What the run did, on the settings row (#1174): the scheduled sweep and an
// officer's sync each keep their own column, so a sync by hand cannot refresh
// the sweep's age. A failed write is logged and never changes the response.
async function recordRun(service: SupabaseClient<any>, trigger: Trigger, startedAt: Date, tally: Tally): Promise<void> {
  try {
    const { error } = await service
      .from('site_settings')
      .update({ [columnFor(trigger)]: buildOutcome(trigger, startedAt, new Date(), tally) })
      .eq('id', 1);
    if (error) console.error('blizzard-gear-sync: failed to record the run', error.message);
  } catch (err) {
    console.error('blizzard-gear-sync: failed to record the run', err);
  }
}

async function blizzardToken(): Promise<string> {
  const clientId = Deno.env.get('BLIZZARD_CLIENT_ID');
  const clientSecret = Deno.env.get('BLIZZARD_CLIENT_SECRET');
  if (!clientId || !clientSecret) throw new Error('Blizzard credentials not configured');
  const token = await getBlizzardToken(clientId, clientSecret);
  if (!token) throw new Error('Failed to get Blizzard access token');
  return token;
}

function serviceClient(): SupabaseClient<any> {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const cronSecret = Deno.env.get('BLIZZARD_GEAR_SYNC_SECRET');
  const isCronCall = !!cronSecret && req.headers.get('x-cron-secret') === cronSecret;

  if (isCronCall) {
    // Full sweep, every team, team by team: every row names the team its
    // roster was read for (rows.ts).
    const supabase = serviceClient();
    const startedAt = new Date();
    const tally = newTally();
    try {
      const token = await blizzardToken();
      const { data: teams, error: teamsError } = await supabase.from('team_settings').select('team_id');
      if (teamsError) throw new Error(teamsError.message);

      // Loaded once for the whole sweep, not per team -- both are catalog
      // data, the same for every team.
      const bonusTracks = await loadBonusTrackMap(supabase);
      const thresholds = await loadTierFloors(supabase);
      const week: WeekContext = { db: supabase, crestStats: await loadCrestStats(supabase), done: new Set() };
      for (const team of teams || []) {
        tally.teams++;
        const { data: players, error: playersError } = await supabase
          .from('players')
          .select('id, name_realm')
          .eq('team_id', team.team_id)
          .is('archived_at', null);
        if (playersError) {
          console.error('blizzard-gear-sync: failed to load roster for team', team.team_id, playersError.message);
          noteError(tally, playersError.message);
          continue;
        }
        await syncRoster(supabase, team.team_id, players || [], thresholds, token, bonusTracks, week, tally);
      }
      return jsonResponse({ success: true, synced: tally.synced, skipped: tally.skipped });
    } catch (err) {
      console.error('blizzard-gear-sync error:', err);
      noteError(tally, err);
      return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' }, 500);
    } finally {
      await recordRun(supabase, 'cron', startedAt, tally);
    }
  }

  try {
    const token = await blizzardToken();

    // Officer-triggered, on-demand path -- forwards the caller's own JWT so
    // has_team_permission()/is_site_admin() resolve exactly as they would for a
    // direct frontend call, same reasoning wcl-sync's file header documents.
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ success: false, error: 'Not signed in' }, 401);

    const { teamId, playerId } = await req.json();
    if (!teamId) return jsonResponse({ success: false, error: 'Missing teamId' }, 400);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });

    // Gear feeds priority: the grid's "Import loot, edit priority and
    // scoring" (#1646).
    const [{ data: allowed }, { data: isSiteAdmin }] = await Promise.all([
      supabase.rpc('has_team_permission', { p_team_id: teamId, p_permission: 'manage_loot' }),
      supabase.rpc('is_site_admin')
    ]);
    const authorized = allowed === true || isSiteAdmin === true;
    if (!authorized) return jsonResponse({ success: false, error: 'Not authorized' }, 403);

    const startedAt = new Date();
    const tally = newTally();
    tally.teams = 1;
    try {
      let query = supabase.from('players').select('id, name_realm').eq('team_id', teamId).is('archived_at', null);
      if (playerId) query = query.eq('id', playerId);
      const { data: players, error: playersError } = await query;
      if (playersError) throw new Error(playersError.message);

      const bonusTracks = await loadBonusTrackMap(supabase);
      const thresholds = await loadTierFloors(supabase);
      const week: WeekContext = { db: serviceClient(), crestStats: await loadCrestStats(supabase), done: new Set() };
      await syncRoster(supabase, teamId, players || [], thresholds, token, bonusTracks, week, tally);
      return jsonResponse({ success: true, synced: tally.synced, skipped: tally.skipped });
    } catch (err) {
      noteError(tally, err);
      throw err;
    } finally {
      // The caller's client cannot write site_settings; the record goes
      // through the service role, after the authorization check above. A
      // single-raider sync is not recorded: the column is the last sync of a
      // whole team, and a one-raider record would read as one.
      if (!playerId) await recordRun(serviceClient(), 'officer', startedAt, tally);
    }
  } catch (err) {
    console.error('blizzard-gear-sync error:', err);
    return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
