-- #1554: performance and attendance scores are stored out of 100, not 10
-- (Kat, 2026-10-18: "going forward, scores should be based on 100 instead of
-- 10"). An 84th-percentile parse is stored as 84, not 8.4.
--
--   * Every scoring row's five scores are multiplied by 10, which keeps the
--     precision they had (8.44 becomes 84.4). The exception is
--     performance_score above 10: the season-start seed from Warcraft Logs
--     (fetchSeasonPerf) always wrote the raw percent there, so those rows
--     are out of 100 already and are left as they are.
--   * commit_attendance_scores() writes ratio * 100, capped at 100, to one
--     decimal (it was ratio * 10 to two).
--   * generate_priority_order(): its multipliers are ratios, so
--     weighted_total scales with the scores; its two roundings go from one
--     decimal to whole numbers, which is the same precision, so every order
--     comes out as before.
--
-- Merged before the switch (Kat, 2026-12-13): the current site still reads
-- and writes these out of 10 and is left as it is.

begin;

-- Locked first, so an attendance commit or a score save that starts during
-- the backfill waits for it rather than writing a row the backfill misses.
lock table public.scoring in share row exclusive mode;

update public.scoring
   set recent_score = recent_score * 10,
       trend_score = trend_score * 10,
       best_score = best_score * 10,
       performance_score = case when performance_score > 10 then performance_score else performance_score * 10 end,
       attendance_score = attendance_score * 10;

CREATE OR REPLACE FUNCTION public.commit_attendance_scores(p_team_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_season text := public.current_season();
  v_committed integer;
  v_nights integer;
begin
  if v_season is null then
    raise exception 'No season has started';
  end if;

  with weighted as (
    select a.player_id, a.raid_date,
           public.attendance_share(p_team_id, a.status, a.raid_date) as weight
    from public.attendance a
    where a.team_id = p_team_id
      and a.report_excluded = false
      -- A deleted player's rows keep no player; scoring would refuse them.
      and a.player_id is not null
  ), ratios as (
    select player_id, avg(weight) as ratio
    from weighted
    where weight is not null
    group by player_id
  ), written as (
    insert into public.scoring (team_id, player_id, season, attendance_score, attendance_pct)
    select p_team_id, player_id, v_season, least(round(ratio * 100, 1), 100), round(ratio * 100, 1)
    from ratios
    on conflict (player_id, season) do update
      set attendance_score = excluded.attendance_score,
          attendance_pct = excluded.attendance_pct
    returning 1
  )
  select (select count(*) from written),
         (select count(distinct raid_date) from weighted where weight is not null)
    into v_committed, v_nights;

  if auth.uid() is not null and v_committed > 0 then
    perform public.write_audit_log(p_team_id, 'Attendance Scores Committed', null, null,
      to_jsonb(v_committed || ' players, ' || v_nights || ' nights'));
  end if;

  return jsonb_build_object('committed', v_committed, 'totalNights', v_nights);
end;
$function$;

CREATE OR REPLACE FUNCTION public.generate_priority_order(p_team_id integer, p_season text, p_item_id integer, p_track text)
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
          when 'ok' then 2
          when 'pass' then 3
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
  -- Only a BiS mark is ranked (#1553). Sidegrade is shown to officers and
  -- carried in the export unranked, never given a number.
  candidates as (
    select player_id from wishlist where status = 'bis'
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
      -- On an item a Mythic kill drops at 9/6 (#2086), a Mythic bonus roll
      -- counts whatever the button list: from a Mythic kill that night it is
      -- the 9/6 copy (#2098), otherwise the regular version, which counts as
      -- Heroic.
      select player_id, case when bonus_roll and not mythic_kill then 'Hero' else track end
      from (
        select r.player_id, r.track, r.response, b.bonus_roll,
               case when b.bonus_roll then public.from_mythic_kill(r) else false end as mythic_kill
        from public.rclc_loot r
        cross join lateral (
          select coalesce(v_myth_top and r.track = 'Myth' and lower(btrim(r.response)) = 'bonus loot', false) as bonus_roll
        ) b
        where r.team_id = p_team_id
          and r.item_id = p_item_id
          and r.season = p_season
          and r.player_id is not null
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
              then round((coalesce(performance_score, 0) * 0.5 + coalesce(attendance_score, 0) * 0.5))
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
    case when raw_score is not null then round(raw_score * final_mult) end as weighted_total,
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
    tier_rank asc,
    avg_existing_rank desc nulls first,
    coalesce(case when raw_score is not null then round(raw_score * final_mult) end, -1) desc;
end;
$function$;

commit;
