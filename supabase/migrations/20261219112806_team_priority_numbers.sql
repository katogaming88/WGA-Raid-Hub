-- #1566: a team on the team plan can change the numbers behind Suggest order.
--
-- The numbers live in team_settings.config -> 'priorityCalc' (written by the
-- team leader through set_team_setting(), which already logs who and when):
-- the score mix (performance, attendance, sim gain: on/off and a share),
-- what to do for a raider with no up-to-date sim, the healer and tank
-- multipliers, the four copies-already-owned multipliers, and the order tier
-- tokens go in. Nothing new is stored, so no new table or grant.
--
-- generate_priority_order() gets a fifth argument, p_sim_gains: a json object
-- of player id -> sim gain (0 to 100, the biggest gain among raiders who want
-- the item scoring 100), worked out by the Priority page. Only a call that
-- passes it, for a team on the plan, reads the saved numbers; every other
-- call (the current site, the drift check, a team off the plan, a lapsed
-- plan) gets today's numbers. Saved numbers are kept while the plan is off.
-- Shares outside 0-100 or not adding to 100, or a tier order that is not 0-4
-- once each, fall back to the defaults: a bad score mix or multiplier resets the
-- whole score side (mix, sim choice and multipliers) and keeps a valid tier
-- order, and a bad tier order resets only the order. A bad save cannot break
-- Suggest order.
--
-- The defaults reproduce the old function exactly (50/50 performance and
-- attendance, sim gain off). The slot-worn steps (0.92 / 0.96) stay fixed.

begin;

drop function public.generate_priority_order(integer, text, integer, text);

create function public.generate_priority_order(p_team_id integer, p_season text, p_item_id integer, p_track text, p_sim_gains jsonb default null)
 returns table(player_id integer, name_realm text, role text, weighted_total numeric, status_label text, wishlist_status text)
 language plpgsql
 stable
 set search_path = public
as $function$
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
  -- The team's own numbers (#1566): only for a team on the team plan, and
  -- only when the caller passes p_sim_gains (the new app does, the current
  -- site does not, so it keeps today's answer). Anything missing or odd in
  -- the saved numbers reads as the default; a score mix that is not valid
  -- (shares outside 0-100 or not adding to 100, multipliers outside 0-2)
  -- or a tier order that is not 0-4 once each falls back to the defaults.
  with raw_cfg as (
    select case when t.team_plan and p_sim_gains is not null then ts.config -> 'priorityCalc' end as c
    from public.teams t
    left join public.team_settings ts on ts.team_id = t.id
    where t.id = p_team_id
  ),
  cfg0 as (
    select
      case when jsonb_typeof(c #> '{perf,on}') = 'boolean' then (c #>> '{perf,on}')::boolean else true end as perf_on,
      case when jsonb_typeof(c #> '{perf,share}') = 'number' then (c #>> '{perf,share}')::numeric else 50 end as perf_share,
      case when jsonb_typeof(c #> '{attend,on}') = 'boolean' then (c #>> '{attend,on}')::boolean else true end as att_on,
      case when jsonb_typeof(c #> '{attend,share}') = 'number' then (c #>> '{attend,share}')::numeric else 50 end as att_share,
      case when jsonb_typeof(c #> '{sim,on}') = 'boolean' then (c #>> '{sim,on}')::boolean else false end as sim_on,
      case when jsonb_typeof(c #> '{sim,share}') = 'number' then (c #>> '{sim,share}')::numeric else 0 end as sim_share,
      case when c ->> 'simMissing' in ('zero', 'fifty', 'skip') then c ->> 'simMissing' else 'zero' end as sim_missing,
      case when jsonb_typeof(c -> 'tank') = 'number' then (c ->> 'tank')::numeric else 0.50 end as tank_mult,
      case when jsonb_typeof(c -> 'heal') = 'number' then (c ->> 'heal')::numeric else 0.75 end as heal_mult,
      case when jsonb_typeof(c -> 'mythicNone') = 'number' then (c ->> 'mythicNone')::numeric else 1.0 end as myth_none_mult,
      case when jsonb_typeof(c -> 'mythicChamp') = 'number' then (c ->> 'mythicChamp')::numeric else 0.95 end as myth_champ_mult,
      case when jsonb_typeof(c -> 'mythicHero') = 'number' then (c ->> 'mythicHero')::numeric else 0.75 end as myth_hero_mult,
      case when jsonb_typeof(c -> 'heroChamp') = 'number' then (c ->> 'heroChamp')::numeric else 0.90 end as hero_champ_mult,
      case when jsonb_typeof(c -> 'tier') = 'array' then c -> 'tier' end as tier_json
    from raw_cfg
    where c is not null
  ),
  cfg as (
    select
      case when sum_ok and mult_ok then perf_on else true end as perf_on,
      case when sum_ok and mult_ok then perf_share else 50 end as perf_share,
      case when sum_ok and mult_ok then att_on else true end as att_on,
      case when sum_ok and mult_ok then att_share else 50 end as att_share,
      case when sum_ok and mult_ok then sim_on else false end as sim_on,
      case when sum_ok and mult_ok then sim_share else 0 end as sim_share,
      case when sum_ok and mult_ok then sim_missing else 'zero' end as sim_missing,
      case when sum_ok and mult_ok then tank_mult else 0.50 end as tank_mult,
      case when sum_ok and mult_ok then heal_mult else 0.75 end as heal_mult,
      case when sum_ok and mult_ok then myth_none_mult else 1.0 end as myth_none_mult,
      case when sum_ok and mult_ok then myth_champ_mult else 0.95 end as myth_champ_mult,
      case when sum_ok and mult_ok then myth_hero_mult else 0.75 end as myth_hero_mult,
      case when sum_ok and mult_ok then hero_champ_mult else 0.90 end as hero_champ_mult,
      case when tier_ok then tier_arr else array[1, 0, 3, 2, 4] end as tier_order
    from (
      select
        c0.*,
        (case when c0.perf_on then c0.perf_share else 0 end
          + case when c0.att_on then c0.att_share else 0 end
          + case when c0.sim_on then c0.sim_share else 0 end) = 100
          and (not c0.perf_on or c0.perf_share between 0 and 100)
          and (not c0.att_on or c0.att_share between 0 and 100)
          and (not c0.sim_on or c0.sim_share between 0 and 100) as sum_ok,
        coalesce(c0.tank_mult between 0 and 2 and c0.heal_mult between 0 and 2
          and c0.myth_none_mult between 0 and 2 and c0.myth_champ_mult between 0 and 2
          and c0.myth_hero_mult between 0 and 2 and c0.hero_champ_mult between 0 and 2, false) as mult_ok,
        t.tier_arr,
        coalesce(t.n = 5 and t.good = 5 and t.tier_arr @> array[0, 1, 2, 3, 4], false) as tier_ok
      from cfg0 c0
      left join lateral (
        select array_agg(v::int order by o) filter (where v ~ '^[0-4]$') as tier_arr,
               count(*) as n,
               count(*) filter (where v ~ '^[0-4]$') as good
        from jsonb_array_elements_text(c0.tier_json) with ordinality as e(v, o)
      ) t on true
    ) x
    union all
    select true, 50, true, 50, false, 0, 'zero', 0.50, 0.75, 1.0, 0.95, 0.75, 0.90, array[1, 0, 3, 2, 4]
    where not exists (select 1 from raw_cfg where c is not null)
  ),
  -- The picks filed under the tier being generated, and only those (#936).
  -- A raider holds a separate pick for the same item in each tier since the
  -- unique key carried the season, so the strongest status across every row
  -- would let a BiS mark left in an earlier tier outvote this tier's pass.
  wishlist as (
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
      ep.avg_existing_rank,
      -- The raw gain; the biggest among the raiders left after every
      -- filter below scores 100 (worked out in the next step).
      case when jsonb_typeof(p_sim_gains -> p.id::text) = 'number'
        then greatest((p_sim_gains ->> p.id::text)::numeric, 0)
      end as sim_raw,
      max(case when jsonb_typeof(p_sim_gains -> p.id::text) = 'number'
        then greatest((p_sim_gains ->> p.id::text)::numeric, 0)
      end) over () as sim_top
    from candidates c
    join public.players p on p.id = c.player_id
    left join public.classes_specs cs on cs.id = p.class_spec_id
    left join public.scoring sc on sc.player_id = p.id and sc.season = p_season
    left join recip r on r.player_id = p.id
    left join equipped e on e.player_id = p.id
    left join wishlist w on w.player_id = p.id
    left join existing_priority ep on ep.player_id = p.id
    cross join tier_meta tm
    cross join cfg
    where not coalesce(r.has_myth, false)
      and not (p_track = 'Hero' and coalesce(r.has_hero, false))
      -- "Leave out" for a raider with no up-to-date sim (#1566).
      and not (cfg.sim_on and cfg.sim_missing = 'skip' and p_sim_gains is not null
               and jsonb_typeof(p_sim_gains -> p.id::text) is distinct from 'number')
  ),
  scored as (
    select
      player_id,
      name_realm,
      role,
      case
        -- No score to go on: no weighted factor has a number for this raider
        -- (under the defaults, the same test as before).
        -- coalesce: a raider with no scoring row has null scores, and a null
        -- test must read as "no score", not fall through to 0.
        when not coalesce((w_att > 0 and attendance_score > 0)
                  or (w_perf > 0 and performance_score > 0)
                  or (w_sim > 0 and sim_score is not null), false) then null
        when w_total = 0 then null
        -- Tanks and healers were never rounded here; the final round() below
        -- is the only one, so the defaults give the same answer as before.
        when coalesce(role, '') in ('Tank', 'Heal') then mix_score
        else round(mix_score)
      end as raw_score,
      case role
        when 'Tank' then tank_mult
        when 'Heal' then heal_mult
        else 1.0
      end as role_mult,
      -- Sort tier only, no longer a score input: 0 = full status, 1 =
      -- trial, 3 = bench (2 was rotator, retired by #1352). Bench wins when
      -- both flags are somehow set.
      case when is_bench then 3 when is_trial then 1 else 0 end as status_tier,
      case
        when not is_tier_token then 0
        -- The team's order of pieces worn; 4 and 5 pieces tie (#1201): both
        -- have the 4-piece bonus.
        else array_position(tier_order, least(coalesce(tier_pieces_equipped, 0), 4))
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
      wishlist_status,
      myth_none_mult,
      myth_champ_mult,
      myth_hero_mult,
      hero_champ_mult
    from base
    cross join cfg
    cross join lateral (
      select
        case when cfg.perf_on and coalesce(base.role, '') not in ('Tank', 'Heal') then cfg.perf_share else 0 end as w_perf,
        case when cfg.att_on then cfg.att_share else 0 end as w_att,
        case when cfg.sim_on then cfg.sim_share else 0 end as w_sim,
        case when base.sim_raw is null then null when base.sim_top > 0 then round(base.sim_raw / base.sim_top * 100) else 0 end as sim_score
    ) w
    cross join lateral (select w.w_perf + w.w_att + w.w_sim as w_total) wt
    cross join lateral (
      select (w.w_perf * coalesce(base.performance_score, 0)
              + w.w_att * coalesce(base.attendance_score, 0)
              + w.w_sim * coalesce(w.sim_score, case cfg.sim_missing when 'fifty' then 50 else 0 end))
             / nullif(wt.w_total, 0) as mix_score
    ) ms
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
      * case when p_track = 'Myth' and has_hero then myth_hero_mult else 1.0 end
      * case when p_track = 'Myth' and has_champ and not has_hero then myth_champ_mult else 1.0 end
      * case when p_track = 'Myth' and not has_champ and not has_hero then myth_none_mult else 1.0 end
      * case when p_track = 'Hero' and has_champ then hero_champ_mult else 1.0 end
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

comment on function public.generate_priority_order(integer, text, integer, text, jsonb) is
  'Suggested order for one item on one track (#1566). A team on the team plan can change the score mix, multipliers and tier-token order; p_sim_gains (player id -> gain 0-100) is passed only by the new Priority page, and without it the defaults apply.';

revoke all on function public.generate_priority_order(integer, text, integer, text, jsonb) from public, anon;
grant execute on function public.generate_priority_order(integer, text, integer, text, jsonb) to authenticated;

commit;
