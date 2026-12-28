import { readAll, useSupabaseMutation, useSupabaseQuery } from '../data/query';
import type { Client } from '../lib/supabase';
import type { AttendanceRow, AttendanceShares, GearRow, LootRow, SeasonWindow, ShareMode, WornItem } from './profile';
import { currentSeason, DEFAULT_SHARES } from './profile';
import { countedLoot } from '../settings/useSettings';
import { UNPLACED_BOSS } from './lootPriority';
import type { CatalogItem, RankRow, SelfReceivedRow, TierTokenRow, ZoneRow } from './lootPriority';
import type { NewPick, Pick, TokenRow, WritePlan } from './wishlist';

export type ProfilePlayer = {
  id: number;
  name_realm: string;
  nickname: string | null;
  // The raider's membership, for their leave (#1860); null on a bare character.
  team_member_id?: number | null;
  url_code: string | null;
  is_trial: boolean;
  is_bench: boolean;
  is_backup_tank: boolean;
  is_backup_healer: boolean;
  wishlist_allowed: boolean;
  m_plus_excluded: boolean;
  m_plus_note: string | null;
  join_date: string | null;
  tier_pieces_equipped: number | null;
  classes_specs: { class: string; spec: string; role: string | null } | null;
};

const PLAYER_COLUMNS =
  'id, name_realm, nickname, url_code, is_trial, is_bench, is_backup_tank, is_backup_healer, wishlist_allowed, m_plus_excluded, m_plus_note, join_date, tier_pieces_equipped, team_member_id, classes_specs(class, spec, role)';

// The profile's character, by id (My profile) or by its address code (an
// officer opening someone else's). Active characters only.
export function useProfilePlayer(teamId: number, by: { id: number } | { code: string }) {
  const key = 'id' in by ? ['profile-player', teamId, 'id', by.id] : ['profile-player', teamId, 'code', by.code];
  return useSupabaseQuery<ProfilePlayer | null>(key, (client) => {
    // team-read-guard: one row: .maybeSingle() is added on the next statement
    const query = client.from('players').select(PLAYER_COLUMNS).eq('team_id', teamId).is('archived_at', null);
    return ('id' in by ? query.eq('id', by.id) : query.eq('url_code', by.code.toLowerCase())).maybeSingle();
  });
}

// The current season, which scopes attendance and loot: the tier every team
// is on (the latest seasons row whose start has passed, #938), starting on
// this team's own first raid night in it (#1269), which team_season_start()
// derives from the attendance the sync has filed. A team that has not raided
// the tier yet gets the tier's own start, which is what the database answers
// there; the end is the tier's.
export function useCurrentSeason(teamId: number) {
  return useSupabaseQuery<SeasonWindow>(['current-season', teamId], async (client) => {
    const [tiers, firstNight] = await Promise.all([
      client.from('seasons').select('code, display_name, starts_at, ends_at').order('starts_at'),
      client.rpc('team_season_start', { p_team_id: teamId })
    ]);
    if (tiers.error) return { data: null, error: tiers.error };
    if (firstNight.error) return { data: null, error: firstNight.error };
    const tier = currentSeason(tiers.data ?? []);
    return {
      data: {
        name: tier?.display_name ?? '',
        code: tier?.code ?? null,
        start: firstNight.data || tier?.starts_at || null,
        end: tier?.ends_at ?? null
      },
      error: null
    };
  });
}

export function useAttendance(playerId: number) {
  return useSupabaseQuery<AttendanceRow[]>(['attendance', playerId], (client) =>
    client.from('attendance').select('raid_date, status, report_excluded').eq('player_id', playerId).order('raid_date')
  );
}

export function useLoot(playerId: number) {
  return useSupabaseQuery<LootRow[]>(['loot', playerId], async (client) => {
    const rows = await client
      .from('rclc_loot')
      .select('id, team_id, response, track, season, awarded_at, items(name, wow_item_id, is_ptr, icon)')
      .eq('player_id', playerId)
      .order('id');
    if (rows.error) return { data: null, error: rows.error };
    return countedLoot(client, rows.data);
  });
}

// Equipped gear with each item's name and icon. The sync stores Blizzard's item id,
// which the catalog carries as wow_item_id.
export function useEquippedGear(playerId: number) {
  return useSupabaseQuery<{ rows: GearRow[]; items: Map<number, WornItem> }>(
    ['equipped-gear', playerId],
    async (client) => {
      const gear = await client
        .from('player_equipped_gear')
        .select('equipment_slot, wow_item_id, item_level, track')
        .eq('player_id', playerId);
      if (gear.error) return { data: null, error: gear.error };
      const rows = (gear.data ?? []) as GearRow[];
      const ids = [...new Set(rows.map((r) => r.wow_item_id).filter((id): id is number => id != null))];
      if (!ids.length) return { data: { rows, items: new Map() }, error: null };
      // team-read-guard: only the item ids in one player's equipped gear, 16 at most
      const items = await client.from('items').select('wow_item_id, name, icon, is_ptr').in('wow_item_id', ids);
      if (items.error) return { data: null, error: items.error };
      const byWowId = new Map(
        ((items.data ?? []) as (WornItem & { wow_item_id: number | null })[])
          .filter((i) => i.wow_item_id != null)
          .map((i) => [i.wow_item_id!, i])
      );
      return { data: { rows, items: byWowId }, error: null };
    }
  );
}

// The latest refused M+ exclusion request, read by officers and by the raider
// it belongs to (20260914201423).
export function useMplusRefusal(teamId: number, playerId: number, enabled: boolean) {
  return useSupabaseQuery<{ officer_notes: string | null } | null>(
    ['mplus-refusal', teamId, playerId],
    (client) =>
      client
        .from('mplus_exclusion_requests')
        .select('officer_notes')
        .eq('team_id', teamId)
        .eq('player_id', playerId)
        .eq('status', 'rejected')
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    { enabled }
  );
}

// Loot priority reads (#868 part 2).

// A raider reads only their own wishlist and receipts; officers read the team's.
export function useWishlist(playerId: number) {
  return useWishlistOf({ playerId });
}

// Whose wishlist the editor writes: a roster character's, or a signup's before
// its character is on the roster (#1609). A signup is for one season, so its
// rows carry none and take the signup's.
export type WishlistOwner = { playerId: number } | { signupId: number; season: string };

const wishlistKey = (owner: WishlistOwner) =>
  'signupId' in owner ? ['signup-wishlist', owner.signupId] : ['wishlist', owner.playerId];

// Either owner's picks. A signup's only its signer reads (#1609).
export function useWishlistOf(owner: WishlistOwner) {
  return useSupabaseQuery<Pick[]>(wishlistKey(owner), async (client) => {
    if (!('signupId' in owner)) {
      return client
        .from('item_preferences')
        .select('id, item_id, status, slot, season, synced_bis, note')
        .eq('player_id', owner.playerId);
    }
    const { data, error } = await client
      .from('signup_item_preferences')
      .select('id, item_id, status, slot, synced_bis, note')
      .eq('signup_id', owner.signupId);
    return { data: data?.map((row) => ({ ...row, season: owner.season })) ?? null, error };
  });
}

// The item catalog, shared by every profile. Paged: it passes 1000 rows within
// a tier or two, and a truncated read looks exactly like a complete one.
export function useCatalog() {
  return useSupabaseQuery<CatalogItem[]>(['catalog'], async (client) => {
    const { data, error } = await readAll<
      Omit<CatalogItem, 'seasons' | 'bosses'> & {
        expansion: string | null;
        item_seasons: { season: string }[] | null;
        item_bosses: { boss: string }[] | null;
      }
    >((from, to) =>
      client
        .from('items')
        .select(
          'id, name, slot, wcl_zone_id, is_placeholder, armor_type, main_stats, secondary_stats, drops_myth_top, weapon_subtype, source, wow_item_id, is_ptr, icon, has_effect, has_socket, is_boe, dungeon, crafting_profession, wear_needs_profession, expansion, item_seasons(season), item_bosses(boss)'
        )
        .order('id')
        .range(from, to)
    );
    if (error || !data) return { data: null, error };
    // A crafted item is in every season of its expansion (#1335).
    const [seasons, order] = await Promise.all([
      client.from('seasons').select('code, expansion'),
      client.from('season_raid_bosses').select('name, sort_order')
    ]);
    if (seasons.error) return { data: null, error: seasons.error };
    if (order.error) return { data: null, error: order.error };
    return { data: withSeasons(withBosses(data, order.data ?? []), seasons.data ?? []), error: null };
  });
}

// Each item's bosses in the raid's order (#2222). A boss is matched by name,
// as item_bosses keeps no id.
export function withBosses<T extends { item_bosses?: { boss: string }[] | null }>(
  items: T[],
  order: { name: string; sort_order: number }[]
): (Omit<T, 'item_bosses'> & { bosses: NonNullable<CatalogItem['bosses']> })[] {
  const place = new Map(order.map((b) => [b.name, b.sort_order]));
  return items.map(({ item_bosses, ...item }) => ({
    ...item,
    bosses: (item_bosses ?? [])
      .map(({ boss }) => ({ name: boss, order: place.get(boss) ?? UNPLACED_BOSS }))
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  }));
}

export function withSeasons(
  items: (Omit<CatalogItem, 'seasons'> & { expansion: string | null; item_seasons: { season: string }[] | null })[],
  seasons: { code: string; expansion: string | null }[]
): CatalogItem[] {
  return items.map(({ item_seasons, expansion, ...item }) => ({
    ...item,
    seasons: expansion
      ? seasons.filter((s) => s.expansion === expansion).map((s) => s.code)
      : (item_seasons ?? []).map((s) => s.season)
  }));
}

export function useRaidZones() {
  return useSupabaseQuery<ZoneRow[]>(['raid-zones'], (client) =>
    client.from('raid_zones').select('wcl_zone_id, season')
  );
}

// Every saved rank for the picked items this season, so a standing can say
// "#2 of 5". Only the items asked about, since the whole table grows by a
// season's worth of rows every season.
export function useItemRanks(teamId: number, seasonCode: string | null, itemIds: number[]) {
  const ids = [...new Set(itemIds)].sort((a, b) => a - b);
  return useSupabaseQuery<RankRow[]>(
    ['item-ranks', teamId, seasonCode, ids],
    (client) =>
      readAll<RankRow>((from, to) =>
        client
          .from('priority_order')
          .select('item_id, track, rank, player_id')
          .eq('team_id', teamId)
          .eq('season', seasonCode!)
          .in('item_id', ids)
          .order('id')
          .range(from, to)
      ),
    { enabled: seasonCode !== null && ids.length > 0 }
  );
}

// Tier tokens this season, as the piece each becomes for the raider's class.
export function useTierTokens(seasonCode: string | null, className: string | null) {
  return useSupabaseQuery<TierTokenRow[]>(
    ['tier-tokens', seasonCode, className],
    (client) =>
      client
        .from('tier_token_map')
        .select('token_item_id, resolved:items!tier_token_map_resolved_item_id_fkey(name, wow_item_id, is_ptr, icon)')
        .eq('season', seasonCode!)
        .eq('class', className!),
    { enabled: seasonCode !== null && className !== null }
  );
}

export function useSelfReceived(playerId: number) {
  return useSupabaseQuery<SelfReceivedRow[]>(['self-received', playerId], (client) =>
    client
      .from('self_received_requests')
      .select('track, source, slot, updated_at, items(name)')
      .eq('player_id', playerId)
      .eq('status', 'approved')
  );
}

// Wishlist editor reads and writes (#868 part 3).

// The season an officer is planning for, if they set one (a season code, the
// form raid_zones.season holds, #933), and the tiers the team has wishlist
// editing open for (#939: one team_seasons row per tier; no row means closed).
// Their order and names come from the shared season list, useSeasons() (#1368).
export type WishlistSettings = { view: string | null; openSeasons: string[] };

export function useWishlistSettings(teamId: number) {
  return useSupabaseQuery<WishlistSettings>(['wishlist-settings', teamId], async (client) => {
    const [settings, switches] = await Promise.all([
      client.from('team_settings').select('view:config->>seasonView').eq('team_id', teamId).maybeSingle(),
      // team-read-guard: one row per season the team has, a handful
      client.from('team_seasons').select('season_code, wishlist_open').eq('team_id', teamId)
    ]);
    const error = settings.error ?? switches.error;
    if (error) return { data: null, error };
    const row = (settings.data ?? {}) as { view?: string | null };
    const rows = (switches.data ?? []) as { season_code: string; wishlist_open: boolean }[];
    return {
      data: {
        view: row.view?.trim() || null,
        openSeasons: rows.filter((r) => r.wishlist_open === true).map((r) => r.season_code)
      },
      error: null
    };
  });
}

// Every class's tier pieces for a season: the editor offers the token, not the
// piece it becomes.
export function useSeasonTierTokens(seasonCode: string | null) {
  return useSupabaseQuery<TokenRow[]>(
    ['season-tier-tokens', seasonCode],
    (client) =>
      client.from('tier_token_map').select('token_item_id, resolved_item_id, class').eq('season', seasonCode!),
    { enabled: seasonCode !== null }
  );
}

// Applies a planMark() plan, one row at a time: deletes, then the kept row,
// then a new one. The wishlist and everything read from it refresh after.
export function useMarkWishlist(owner: WishlistOwner) {
  const table = 'signupId' in owner ? 'signup_item_preferences' : 'item_preferences';
  return useSupabaseMutation<null, WritePlan>(
    async (client, plan) => {
      if (plan.deletes.length) {
        const { error } = await client.from(table).delete().in('id', plan.deletes);
        if (error) return { data: null, error };
      }
      if (plan.update) {
        const { id, status, slot } = plan.update;
        const { error } = await client.from(table).update({ status, slot, synced_bis: false }).eq('id', id);
        if (error) return { data: null, error };
      }
      if (plan.insert) {
        const row: NewPick = plan.insert;
        const { error } =
          'signupId' in owner
            ? await client.from('signup_item_preferences').insert({
                signup_id: owner.signupId,
                item_id: row.item_id,
                slot: row.slot,
                status: row.status,
                note: row.note,
                synced_bis: row.synced_bis
              })
            : await client.from('item_preferences').insert(row);
        if (error) return { data: null, error };
      }
      return { data: null, error: null };
    },
    { key: ['mark-wishlist', ...wishlistKey(owner)], refreshes: [wishlistKey(owner)] }
  );
}

// A raider's note on a marked item (#1362 part 4), written to every row that
// carries the mark. An empty note is saved as none.
export function useSaveWishlistNote(owner: WishlistOwner) {
  const table = 'signupId' in owner ? 'signup_item_preferences' : 'item_preferences';
  return useSupabaseMutation<null, { ids: number[]; note: string }>(
    async (client, { ids, note }) => {
      const { error } = await client
        .from(table)
        .update({ note: note.trim() || null })
        .in('id', ids);
      return { data: null, error };
    },
    { key: ['wishlist-note', ...wishlistKey(owner)], refreshes: [wishlistKey(owner)] }
  );
}

// Profile forms (#868 part 4).

// Whether the team takes Mark Received reports (the requests feature, on unless
// switched off) and M+ exclusion requests.
export function useRequestSettings(teamId: number) {
  return useSupabaseQuery<{ reports: boolean; mplusOpen: boolean }>(['request-settings', teamId], async (client) => {
    const { data, error } = await client
      .from('team_settings')
      .select('requests:config->features->>requests, mplusOpen:config->>mPlusExclusionsOpen')
      .eq('team_id', teamId)
      .maybeSingle();
    if (error) return { data: null, error };
    const row = (data ?? {}) as { requests?: string | null; mplusOpen?: string | null };
    return { data: { reports: row.requests !== 'false', mplusOpen: row.mplusOpen === 'true' }, error: null };
  });
}

export type Report = {
  nameRealm: string;
  itemName: string;
  slot: string;
  track: 'Myth' | 'Hero' | 'Champion';
  // The 9/6 copy of a Mythic item (#2086).
  mythTop?: boolean;
  source: string;
  note: string;
};

// A Mark Received report. Saved at once for the raider's own character unless
// it is Other or its note mentions a raid, which go to officer review;
// submit_self_received() queues the officers' Discord post for those (#962).
export function useSubmitReport(teamId: number, playerId: number) {
  return useSupabaseMutation<{ autoApproved: boolean }, Report>(
    async (client, report) => {
      const { data, error } = await client.rpc('submit_self_received', {
        p_team_id: teamId,
        p_name_realm: report.nameRealm,
        p_item_name: report.itemName,
        p_track: report.track,
        p_source: report.source,
        p_note: report.note,
        p_slot: report.slot,
        ...(report.mythTop ? { p_myth_top: true } : {})
      });
      if (error) return { data: null, error };
      const autoApproved = !!(data as { auto_approved: boolean }[] | null)?.[0]?.auto_approved;
      return { data: { autoApproved }, error: null };
    },
    { key: ['submit-report', playerId], refreshes: [['self-received', playerId]] }
  );
}

export type MplusRequest = { nameRealm: string; raiderioUrl: string; reason: string };

// submit_mplus_exclusion() queues the officers' Discord post (#962).
export function useSubmitMplusRequest(teamId: number, playerId: number) {
  return useSupabaseMutation<null, MplusRequest>(
    async (client, request) => {
      const { error } = await client.rpc('submit_mplus_exclusion', {
        p_team_id: teamId,
        p_name_realm: request.nameRealm,
        p_raiderio_url: request.raiderioUrl,
        p_reason: request.reason
      });
      if (error) return { data: null, error };
      return { data: null, error: null };
    },
    { key: ['submit-mplus', playerId], refreshes: [['mplus-refusal', teamId, playerId]] }
  );
}

export const sharesKey = (teamId: number) => ['attendance-shares', teamId] as const;

// A team's attendance shares (#1525): every set it has saved, newest first,
// and its choice of what a change does. Anyone reads them, as anyone reads
// attendance.
export function useAttendanceShares(teamId: number) {
  return useSupabaseQuery<AttendanceShares>(sharesKey(teamId), (client) => fetchAttendanceShares(client, teamId));
}

export async function fetchAttendanceShares(client: Client, teamId: number) {
  const [rows, settings] = await Promise.all([
    // team-read-guard: eight rows per saved set, a handful of sets per team
    client
      .from('team_attendance_shares')
      .select('effective_from, status, share')
      .eq('team_id', teamId)
      .order('effective_from', { ascending: false }),
    client.from('team_settings').select('mode:config->>attendanceShares').eq('team_id', teamId).maybeSingle()
  ]);
  if (rows.error) return { data: null, error: rows.error };
  if (settings.error) return { data: null, error: settings.error };
  const sets: AttendanceShares['sets'] = [];
  for (const r of rows.data ?? []) {
    let set = sets.find((s) => s.from === r.effective_from);
    if (!set) sets.push((set = { from: r.effective_from, shares: {} }));
    set.shares[r.status] = Number(r.share);
  }
  const mode = (settings.data?.mode as ShareMode | null) ?? 'recount';
  // A team with no set saved counts by the starting numbers.
  return { data: { mode, sets: sets.length ? sets : DEFAULT_SHARES.sets } as AttendanceShares, error: null };
}
