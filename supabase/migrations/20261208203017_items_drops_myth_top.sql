-- #2086: The Coiled Altar and Ula'tek drop their items at Myth 9/6 on a
-- Mythic kill, and a lower, regular Mythic version (from a bonus roll) exists
-- too. Before, any Mythic copy took a raider off both priority lists and out
-- of the RCLootCouncil export. Now only the 9/6 copy does; the regular one
-- counts as Heroic (off the Heroic list only). Every other boss is unchanged.
--
-- How a 9/6 copy is known: a Mythic loot award that is not a bonus roll, a
-- Mark Received marked 9/6 (new myth_top column), or gear worn at or above
-- the season's Myth 9 step (season_track_steps).

alter table public.items add column drops_myth_top boolean not null default false;

comment on column public.items.drops_myth_top is
  'True when a Mythic kill drops this item at the special Myth 9/6 step and a lower, regular Mythic version exists (#2086). Set by migration with the season catalog.';

update public.items i
   set drops_myth_top = true
 where i.wcl_zone_id in (select z.wcl_zone_id from public.raid_zones z where z.season = 'MID2')
   and exists (
     select 1 from public.item_bosses b
      where b.item_id = i.id and b.boss in ('The Coiled Altar', 'Ula''tek')
   );

alter table public.self_received_requests add column myth_top boolean not null default false;
alter table public.self_received_requests
  add constraint self_received_requests_myth_top_check check (not myth_top or track is not distinct from 'Myth');

comment on column public.self_received_requests.myth_top is
  'The Mythic copy received is the 9/6 one (#2086), on an item with items.drops_myth_top. False is the regular Mythic version.';

create or replace function public.generate_priority_order(p_team_id integer, p_season text, p_item_id integer, p_track text)
 RETURNS TABLE(player_id integer, name_realm text, role text, weighted_total numeric, status_label text, wishlist_status text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  v_item_slot text;
  v_equipment_slots text[];
  v_myth_top boolean;
  v_myth_top_level smallint;
begin
  if not (public.has_team_permission(p_team_id, 'view_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_track not in ('Hero', 'Myth') then
    raise exception 'Invalid track';
  end if;

  select i.slot, i.drops_myth_top into v_item_slot, v_myth_top from public.items i where i.id = p_item_id;
  -- The 9/6 step's item level (#2086): a worn copy at or above it is the 9/6
  -- drop, anything lower the regular Mythic version.
  select s.item_level into v_myth_top_level
    from public.season_track_steps s
   where s.season = p_season and s.track = 'Myth' and s.rank = 9;

  v_equipment_slots := case v_item_slot
    when 'Head' then array['HEAD']
    when 'Neck' then array['NECK']
    when 'Shoulder' then array['SHOULDER']
    when 'Back' then array['BACK']
    when 'Chest' then array['CHEST']
    when 'Wrist' then array['WRIST']
    when 'Hands' then array['HANDS']
    when 'Waist' then array['WAIST']
    when 'Legs' then array['LEGS']
    when 'Feet' then array['FEET']
    when 'Finger' then array['FINGER_1', 'FINGER_2']
    when 'Trinket' then array['TRINKET_1', 'TRINKET_2']
    when 'One-Hand' then array['MAIN_HAND']
    when 'Two-Hand' then array['MAIN_HAND']
    when 'Ranged' then array['MAIN_HAND']
    when 'Off Hand' then array['OFF_HAND']
    else array[]::text[]
  end;

  return query
  -- The picks filed under the tier being generated, and only those (#936).
  -- A raider holds a separate pick for the same item in each tier since the
  -- unique key carried the season, so the strongest status across every row
  -- would let a BiS mark left in an earlier tier outvote this tier's pass.
  with wishlist as (
    select
      ip.player_id,
      (array_agg(ip.status order by
        case ip.status
          when 'bis' then 1
          when 'good' then 2
          when 'catalyst' then 3
          when 'ok' then 4
          when 'pass' then 5
        end
      ))[1] as status
    from public.item_preferences ip
    join public.players p on p.id = ip.player_id
    where ip.item_id = p_item_id
      and p.team_id = p_team_id
      and p.archived_at is null
      and ip.season = p_season
    group by ip.player_id
  ),
  candidates as (
    select player_id from wishlist where status <> 'pass'
  ),
  -- wow_item_id space, not items.id (20260913004747). Null entries drop out
  -- on their own: an IN-list containing only null matches nothing. The
  -- item_id alias is load-bearing -- see that migration for why an
  -- unaliased column here silently becomes a self-referential tautology.
  equipped_item_ids as (
    select wow_item_id as item_id from public.items where id = p_item_id
    union
    select i.wow_item_id as item_id
    from public.tier_token_map ttm
    join public.items i on i.id = ttm.resolved_item_id
    where ttm.token_item_id = p_item_id
      and ttm.season = p_season
  ),
  recip as (
    select
      player_id,
      bool_or(track = 'Myth') as has_myth,
      bool_or(track = 'Hero') as has_hero,
      bool_or(track = 'Champion') as has_champ
    from (
      -- On an item a Mythic kill drops at 9/6 (#2086), a Mythic bonus roll is
      -- the regular version: it counts as Heroic whatever the button list.
      select player_id, case when bonus_roll then 'Hero' else track end
      from (
        select player_id, track, response,
               coalesce(v_myth_top and track = 'Myth' and lower(btrim(response)) = 'bonus loot', false) as bonus_roll
        from public.rclc_loot
        where team_id = p_team_id
          and item_id = p_item_id
          and season = p_season
          and player_id is not null
      ) l
      -- A Main spec award under the team's button list (#1561), or with no
      -- list saved under today's rule, which also leaves out Disenchant,
      -- Bonus Loot, Personal Loot, Xmog and Pet (#1585).
      where bonus_roll or public.loot_award_counts_as(p_team_id, response) = 'main'
      union all
      -- On an item a Mythic kill drops at 9/6 (#2086), a Mythic receipt not
      -- marked 9/6 is the regular version: it counts as Heroic, so the raider
      -- stays on the Mythic list.
      select player_id, case when track = 'Myth' and v_myth_top and not myth_top then 'Hero' else track end
      from public.self_received_requests
      where team_id = p_team_id
        and self_item_id = p_item_id
        and status = 'approved'
        and player_id is not null
      union all
      select
        peg.player_id,
        case
          when peg.track = 'Myth' and v_myth_top and not coalesce(peg.item_level >= v_myth_top_level, false) then 'Hero'
          else peg.track
        end
      from public.player_equipped_gear peg
      join public.players p on p.id = peg.player_id
      where p.team_id = p_team_id
        and p.archived_at is null
        and peg.wow_item_id in (select item_id from equipped_item_ids where item_id is not null)
    ) owned
    group by player_id
  ),
  -- The lowest track worn across this item's equipment slot(s), as a rank
  -- (3 = Myth, 2 = Hero, 1 = anything lower, 0 = nothing worn). min() over
  -- the slots gives rings/trinkets their lower-of-two grading and is a
  -- no-op for the single-slot cases. A slot with no synced row contributes
  -- nothing to min(), so the count check below catches an unfilled half of
  -- a pair and drops the whole thing to the lowest step.
  equipped as (
    select
      peg.player_id,
      case
        when count(*) < coalesce(array_length(v_equipment_slots, 1), 0) then 0
        else min(case peg.track when 'Myth' then 3 when 'Hero' then 2 else 1 end)
      end as slot_track_rank
    from public.player_equipped_gear peg
    where peg.equipment_slot = any (v_equipment_slots)
    group by peg.player_id
  ),
  tier_meta as (
    select exists(
      select 1 from public.tier_token_map
      where token_item_id = p_item_id
        and season = p_season
    ) as is_tier_token
  ),
  existing_priority as (
    select
      po.player_id,
      avg(po.rank) as avg_existing_rank
    from public.priority_order po
    where po.team_id = p_team_id
      and po.season = p_season
      and po.track = p_track
      and po.item_id <> p_item_id
    group by po.player_id
  ),
  base as (
    select
      p.id as player_id,
      p.name_realm,
      cs.role,
      p.is_bench,
      p.is_trial,
      p.tier_pieces_equipped,
      sc.performance_score,
      sc.attendance_score,
      coalesce(r.has_myth, false) as has_myth,
      coalesce(r.has_hero, false) as has_hero,
      coalesce(r.has_champ, false) as has_champ,
      coalesce(e.slot_track_rank, 0) as slot_track_rank,
      w.status as wishlist_status,
      tm.is_tier_token,
      ep.avg_existing_rank
    from candidates c
    join public.players p on p.id = c.player_id
    left join public.classes_specs cs on cs.id = p.class_spec_id
    left join public.scoring sc on sc.player_id = p.id and sc.season = p_season
    left join recip r on r.player_id = p.id
    left join equipped e on e.player_id = p.id
    left join wishlist w on w.player_id = p.id
    left join existing_priority ep on ep.player_id = p.id
    cross join tier_meta tm
    where not coalesce(r.has_myth, false)
      and not (p_track = 'Hero' and coalesce(r.has_hero, false))
  ),
  scored as (
    select
      player_id,
      name_realm,
      role,
      case
        when role in ('Tank', 'Heal') then
          case when attendance_score > 0 then attendance_score else null end
        else
          case
            when performance_score > 0 or attendance_score > 0
              then round((coalesce(performance_score, 0) * 0.5 + coalesce(attendance_score, 0) * 0.5), 1)
            else null
          end
      end as raw_score,
      case role
        when 'Tank' then 0.50
        when 'Heal' then 0.75
        else 1.0
      end as role_mult,
      -- Sort tier only, no longer a score input: 0 = full status, 1 =
      -- trial, 3 = bench (2 was rotator, retired by #1352). Bench wins when
      -- both flags are somehow set.
      case when is_bench then 3 when is_trial then 1 else 0 end as status_tier,
      -- Wishlist status as a hard sort tier, not just a score multiplier --
      -- BiS always outranks Good, which always outranks OK/Catalyst (tied),
      -- regardless of raw_score. Tier tokens keep their existing binary
      -- split (0 = keeping it, 1 = any sidegrade tag) since tier_rank is a
      -- stronger, more specific signal there than a 3-way wishlist split
      -- would add.
      case
        when is_tier_token then
          case
            when wishlist_status = 'bis' then 0
            else 1
          end
        when wishlist_status = 'bis' then 0
        when wishlist_status = 'good' then 1
        when wishlist_status in ('ok', 'catalyst') then 2
        else 0
      end as wishlist_rank,
      case
        when not is_tier_token then 0
        else case coalesce(tier_pieces_equipped, 0)
          when 1 then 1
          when 0 then 2
          when 3 then 3
          when 2 then 4
          -- 4 and 5 pieces tie (#1201): both have the 4-piece bonus.
          else 5
        end
      end as tier_rank,
      avg_existing_rank,
      is_tier_token,
      tier_pieces_equipped,
      is_bench,
      is_trial,
      has_myth,
      has_hero,
      has_champ,
      slot_track_rank,
      wishlist_status
    from base
  ),
  multiplied as (
    select
      player_id,
      name_realm,
      role,
      raw_score,
      status_tier,
      wishlist_rank,
      tier_rank,
      avg_existing_rank,
      wishlist_status,
      (role_mult
      -- Item-ownership multipliers stack on top, mythic and heroic branches
      -- are mutually exclusive since p_track is one or the other.
      * case when p_track = 'Myth' and has_hero then 0.75 else 1.0 end
      * case when p_track = 'Myth' and has_champ and not has_hero then 0.95 else 1.0 end
      -- No version of the item is x 1.0, so it needs no term (#1200).
      * case when p_track = 'Hero' and has_champ then 0.90 else 1.0 end
      -- Equipped-slot track steps: a weaker, independent signal from the
      -- same-item ones above -- "already itemized here," not "already owns
      -- this drop." Applies to both generated tracks alike; the question
      -- (how well is this slot already covered, and can they improve it
      -- themselves) does not change with the track being handed out.
      * case slot_track_rank when 3 then 0.92 when 2 then 0.96 else 1.0 end
      -- Wishlist multiplier (#515): 'bis' stays at 1.0. 'pass' never reaches
      -- here -- already excluded by the candidates CTE above.
      * case wishlist_status
          when 'bis' then 1.0
          when 'good' then 0.90
          when 'ok' then 0.60
          when 'catalyst' then 0.75
          else 1.0
        end
      ) as final_mult,
      (case
        when is_bench then 'Bench'
        when is_trial then 'Trial'
        else ''
      end) as base_status,
      case when is_tier_token then 'Tier: ' || coalesce(tier_pieces_equipped, 0) || '/5' end as tier_status_label,
      case when p_track = 'Myth' and has_hero then 'Has Heroic' end as myth_hero_status,
      case when p_track = 'Myth' and has_champ and not has_hero then 'Has Champion' end as myth_champ_status,
      case when p_track = 'Myth' and not has_hero and not has_champ then 'No Version' end as myth_neither_status,
      case when p_track = 'Hero' and has_champ then 'Has Champion' end as hero_champ_status,
      -- No longer says "ilvl": the step is the slot's actual gear track now,
      -- not whether an item level cleared a threshold.
      case slot_track_rank
        when 3 then 'Myth Equipped (Slot)'
        when 2 then 'Hero Equipped (Slot)'
      end as slot_track_status
    from scored
  )
  select
    player_id,
    name_realm,
    role,
    case when raw_score is not null then round(raw_score * final_mult, 1) end as weighted_total,
    nullif(
      array_to_string(
        array_remove(
          array[
            nullif(base_status, ''),
            tier_status_label,
            myth_hero_status,
            myth_champ_status,
            myth_neither_status,
            hero_champ_status,
            slot_track_status
          ],
          null
        ),
        ', '
      ),
      ''
    ) as status_label,
    wishlist_status
  from multiplied
  order by
    status_tier asc,
    wishlist_rank asc,
    tier_rank asc,
    avg_existing_rank desc nulls first,
    coalesce(case when raw_score is not null then round(raw_score * final_mult, 1) end, -1) desc;
end;
$function$;

create or replace function public.build_rclc_export(p_team_id integer, p_season text, p_track text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  v_players jsonb;
  v_priority jsonb;
  v_status_labels jsonb;
  v_track_key text;
begin
  if not (public.has_team_permission(p_team_id, 'view_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_track not in ('Hero', 'Myth') then
    raise exception 'Invalid track';
  end if;
  v_track_key := case p_track when 'Hero' then 'H' when 'Myth' then 'M' end;

  with bis as (
    select
      p.name_realm,
      i.wow_item_id,
      ip.id,
      case coalesce(ip.slot, i.slot)
        -- BIS_SLOTS row labels (an officer-assigned position).
        when 'Head' then 'helm'
        when 'Neck' then 'neck'
        when 'Shoulder' then 'shoulders'
        when 'Back' then 'cloak'
        when 'Chest' then 'chest'
        when 'Wrist' then 'bracers'
        when 'Hands' then 'gloves'
        when 'Waist' then 'belt'
        when 'Legs' then 'legs'
        when 'Feet' then 'boots'
        when 'Finger 1' then 'ring1'
        when 'Finger 2' then 'ring2'
        when 'Trinket 1' then 'trinket1'
        when 'Trinket 2' then 'trinket2'
        when 'Weapon' then 'mh2h'
        when 'Off Hand' then 'oh'
        -- Catalog slots (an item type), reached when a preference row has no
        -- slot of its own. A type cannot say which of a paired position it
        -- fills, so default to the first rather than dropping the entry.
        when 'Finger' then 'ring1'
        when 'Trinket' then 'trinket1'
        when 'Two-Hand' then 'mh2h'
        when 'One-Hand' then 'mh2h'
        when 'Ranged' then 'mh2h'
        when 'Held In Off-hand' then 'oh'
        -- 'Curio' deliberately has no arm: a class-set trade token names no
        -- gear position, so it is not exportable as a BiS slot.
        else null
      end as slot_key
    from public.item_preferences ip
    join public.players p on p.id = ip.player_id
    join public.items i on i.id = ip.item_id
    where p.team_id = p_team_id
      and p.archived_at is null
      and ip.season = p_season
      and ip.status = 'bis'
      and not i.is_placeholder
      and i.source = 'raid'
      and i.wow_item_id is not null
  ),
  bis_by_slot as (
    select name_realm, slot_key, jsonb_agg(wow_item_id order by id) as item_ids
    from bis
    where slot_key is not null
    group by name_realm, slot_key
  ),
  players_agg as (
    select name_realm, jsonb_object_agg(slot_key, jsonb_build_object('bis', item_ids)) as slots
    from bis_by_slot
    group by name_realm
  ),
  -- Same exclusion generate_priority_order() applies at generation time
  -- (#480): a Mythic recipient drops from every track's ranked list for that
  -- item; a Heroic recipient drops from the Heroic list only.
  recip as (
    select
      player_id,
      item_id,
      bool_or(track = 'Myth' and not regular) as has_myth,
      bool_or(track = 'Hero' or (track = 'Myth' and regular)) as has_hero
    from (
      select
        l.player_id,
        l.item_id,
        l.track,
        l.response,
        -- On an item a Mythic kill drops at 9/6 (#2086), a Mythic bonus roll
        -- is the regular version: it takes the raider off the Heroic list
        -- only, whatever the button list.
        coalesce(i.drops_myth_top and l.track = 'Myth' and lower(btrim(l.response)) = 'bonus loot', false) as regular
      from public.rclc_loot l
      join public.items i on i.id = l.item_id
      where l.team_id = p_team_id
        and l.season = p_season
        and l.player_id is not null
    ) awards
    -- Main spec awards only once the team saved a button list (#1561);
    -- with none, every award, as today.
    where regular or coalesce(public.loot_response_counts_as(p_team_id, response) = 'main', true)
    group by player_id, item_id
  ),
  -- A rank's own player+item wishlist tier, when one actually exists --
  -- only bis/good/ok are wishlist "wants this" tiers (catalyst and pass
  -- aren't ranking signals in that sense, so left unmatched on purpose).
  -- Not every ranked player has a row here: tier-token matching and other
  -- fallback signals in generate_priority_order() can place a player with
  -- no item_preferences entry behind them at all. Scoped to the tier being
  -- exported (#936), the same scope generate_priority_order() ranks in: a
  -- status from another tier beside a rank generated from this one is a label
  -- the addon would show against a pick the raider did not make here.
  -- Deduped to one row per player+item -- a dual-wieldable weapon can have
  -- separate Weapon/Off Hand preference rows for the same item_id, and only
  -- the single best-tier status should ever reach the export.
  wish as (
    select
      player_id,
      item_id,
      (array_agg(status order by
        case status
          when 'bis' then 1
          when 'good' then 2
          when 'ok' then 3
        end
      ))[1] as status
    from public.item_preferences
    where team_id = p_team_id
      and season = p_season
      and status in ('bis', 'good', 'ok')
    group by player_id, item_id
  ),
  prio as (
    select
      i.wow_item_id,
      p.name_realm,
      po.rank,
      w.status as wish_status
    from public.priority_order po
    join public.items i on i.id = po.item_id
    join public.players p on p.id = po.player_id
    left join recip r on r.player_id = po.player_id and r.item_id = po.item_id
    left join wish w on w.player_id = po.player_id and w.item_id = po.item_id
    where po.team_id = p_team_id
      and p.archived_at is null
      and po.season = p_season
      and po.track = p_track
      and not coalesce(r.has_myth, false)
      and not (po.track = 'Hero' and coalesce(r.has_hero, false))
  ),
  prio_agg as (
    select
      wow_item_id,
      jsonb_build_object(v_track_key, jsonb_agg(name_realm order by rank))
      || jsonb_build_object(
           v_track_key || '_status',
           coalesce(
             jsonb_object_agg(name_realm, wish_status) filter (where wish_status is not null),
             '{}'::jsonb
           )
         ) as tracks
    from prio
    group by wow_item_id
  )
  select
    coalesce((select jsonb_object_agg(name_realm, slots) from players_agg), '{}'::jsonb),
    coalesce((select jsonb_object_agg(wow_item_id::text, tracks) from prio_agg), '{}'::jsonb)
  into v_players, v_priority;

  -- WISHLIST_LABEL_DEFAULTS (js/tabs/tab-admin.js) is the site's own
  -- default for each tier -- mirrored here (bis/good/ok only, the only
  -- tiers this export attaches statuses for) so the export always hands
  -- the addon a complete label set, whether or not the team has overridden
  -- any of them.
  select jsonb_build_object('bis', 'BiS', 'good', '2nd Choice', 'ok', 'Sidegrade')
      || coalesce(
           (select ts.config -> 'wishlistStatusLabels' from public.team_settings ts where ts.team_id = p_team_id),
           '{}'::jsonb
         )
  into v_status_labels;

  return jsonb_build_object('players', v_players, 'priority', v_priority, 'statusLabels', v_status_labels);
end;
$function$;

create or replace function public.mark_equipped_bis_received()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_track text := case when new.track in ('Champion', 'Hero', 'Myth') then new.track end;
  v_rank integer := coalesce(array_position(array['Champion', 'Hero', 'Myth'], new.track), 0);
  -- Worn at or above the season's 9/6 step (#2086).
  v_top boolean := coalesce(new.track = 'Myth', false) and coalesce(new.item_level >= (
    select s.item_level from public.season_track_steps s
     where s.season = public.current_season() and s.track = 'Myth' and s.rank = 9
  ), false);
begin
  if new.wow_item_id is null then
    return new;
  end if;

  perform 1 from public.players p where p.id = new.player_id for no key update;

  with added as (
  insert into public.self_received_requests (team_id, player_id, self_item_id, track, myth_top, source, slot, status)
  select distinct new.team_id, new.player_id, i.id, v_track, v_top and i.drops_myth_top, 'Gear sync', i.slot, 'approved'
    from public.item_preferences ip
    join public.items i on i.id = ip.item_id
   where ip.player_id = new.player_id
     and ip.status = 'bis'
     and ip.season = public.current_season()
     and (
       i.wow_item_id = new.wow_item_id
       or exists (
         select 1
           from public.tier_token_map ttm
           join public.items piece on piece.id = ttm.resolved_item_id
          where ttm.token_item_id = i.id
            and ttm.season = public.current_season()
            and piece.wow_item_id = new.wow_item_id
       )
     )
     and not exists (
       select 1
         from public.self_received_requests r
        where r.player_id = new.player_id
          and r.self_item_id = i.id
          and r.status in ('pending', 'approved')
          -- A 9/6 copy ranks above a regular Mythic one.
          and coalesce(array_position(array['Champion', 'Hero', 'Myth'], r.track), 0) + r.myth_top::integer
              >= v_rank + (v_top and i.drops_myth_top)::integer
     )
  returning self_item_id, track, myth_top
  )
  insert into public.audit_log (team_id, actor_id, automatic, action, target_type, target_id, detail)
  select new.team_id, auth.uid(), auth.uid() is null, 'Self-Received Gear Sync', 'players', new.player_id,
         jsonb_build_object('item', i.name, 'track', a.track, 'myth_top', a.myth_top, 'source', 'Gear sync')
    from added a
    join public.items i on i.id = a.self_item_id;

  return new;
end;
$function$;

-- A new argument, so a new function: the old one goes, and the new one gets
-- the old one's grants.
drop function public.submit_self_received(integer, text, text, text, text, text, text);

create function public.submit_self_received(p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text, p_myth_top boolean DEFAULT false)
 RETURNS TABLE(id integer, auto_approved boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_player_id integer;
  v_item_id integer;
  v_existing_status text;
  v_track_label text := case p_track
    when 'Myth' then case when p_myth_top then ' at Mythic 9/6' else ' at Mythic' end when 'Hero' then ' at Heroic' when 'Champion' then ' on the Champion track'
    else '' end;
  v_auto_approved boolean := false;
  v_request_id integer;
begin
  select p.id into v_player_id
  from public.players p
  where p.team_id = p_team_id and p.name_realm = p_name_realm and p.archived_at is null
  for update;
  if not found then
    raise exception 'Character not found on roster';
  end if;

  if coalesce(p_source, '') = 'Other' and btrim(coalesce(p_note, '')) = '' then
    raise exception 'Say where the item came from in the note. An officer reviews Other reports.';
  end if;

  select i.id into v_item_id from public.items i where i.name = p_item_name;
  if not found then
    raise exception 'Unknown item: %', p_item_name;
  end if;

  -- 9/6 is a Mythic copy of an item a Mythic kill drops at 9/6 (#2086).
  if coalesce(p_myth_top, false)
    and (p_track is distinct from 'Myth' or not (select i.drops_myth_top from public.items i where i.id = v_item_id)) then
    raise exception 'Only a Mythic item from a boss that drops 9/6 can be marked 9/6.';
  end if;

  select r.status into v_existing_status
  from public.self_received_requests r
  where r.player_id = v_player_id
    and r.self_item_id = v_item_id
    and r.slot is not distinct from nullif(p_slot, '')
    and r.track is not distinct from p_track
    and r.myth_top = coalesce(p_myth_top, false)
    and r.status in ('pending', 'approved')
  order by r.status
  limit 1;
  if v_existing_status = 'approved' then
    raise exception 'This item is already marked received% for this character.', v_track_label;
  elsif v_existing_status = 'pending' then
    raise exception 'You already reported this item%. It is waiting for an officer to review it.', v_track_label;
  end if;

  if auth.uid() is not null
    and coalesce(p_source, '') <> 'Other'
    and (coalesce(p_source, '') = 'Pug raid' or coalesce(p_note, '') !~* '\yraid\y') then
    select true into v_auto_approved
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id
    where p.id = v_player_id and tm.person_id = public.my_person_id() and tm.archived_at is null;
  end if;

  insert into public.self_received_requests
    (team_id, player_id, self_item_id, track, myth_top, source, note, slot, status)
  values
    (p_team_id, v_player_id, v_item_id, p_track, coalesce(p_myth_top, false), nullif(p_source, ''), nullif(p_note, ''),
     nullif(p_slot, ''),
     case when coalesce(v_auto_approved, false) then 'approved' else 'pending' end)
  returning self_received_requests.id into v_request_id;

  if coalesce(v_auto_approved, false) then
    insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
    values (
      p_team_id,
      auth.uid(),
      'Self-Received Auto-Approved',
      'players',
      v_player_id,
      jsonb_build_object('item', p_item_name, 'track', p_track, 'myth_top', coalesce(p_myth_top, false), 'source', p_source)
    );
  else
    -- Only a report an officer has to review goes to Discord.
    perform queue_discord_post(p_team_id, 'officer_requests', 'selfreceived', jsonb_build_object(
      'player', p_name_realm, 'item', p_item_name, 'slot', nullif(p_slot, ''),
      'source', nullif(p_source, ''), 'notes', nullif(p_note, '')));
  end if;

  return query select v_request_id, coalesce(v_auto_approved, false);
end $function$;

revoke all on function public.submit_self_received(integer, text, text, text, text, text, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_self_received(integer, text, text, text, text, text, text, boolean)
  to anon, authenticated;
