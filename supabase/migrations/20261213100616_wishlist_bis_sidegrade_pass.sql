-- #1553: at cutover a wishlist mark is BiS, Sidegrade or Pass, and only BiS
-- is ranked (Kat, 2026-10-18, amending the 2026-09-14 BiS-or-Pass decision).
--
--   * Every 2nd Choice ('good') and Catalyst Only ('catalyst') mark becomes
--     Sidegrade ('ok'), on roster wishlists and on signups' wishlists, and
--     the status checks allow only 'bis', 'ok' and 'pass'. The unique key
--     covers item and slot whatever the mark, so no raider ends up with two
--     rows to choose between.
--   * generate_priority_order() ranks only BiS marks: the 2nd Choice,
--     Sidegrade and Catalyst multipliers and the wishlist sort step go.
--     Saved priority lists are not touched; the next Suggest order follows.
--   * build_rclc_export() adds <track>_sidegrade per item: the raiders who
--     marked it Sidegrade and are not ranked on it, under the same
--     received-item rule. Existing keys stay as they are, so an older addon
--     still imports the string. statusLabels drops 'good'.

-- One transaction (the CLI adds none), locked first, so a save landing
-- between the rewrite and the new check waits for this migration instead of
-- failing it.
begin;

lock table public.item_preferences, public.signup_item_preferences in share row exclusive mode;

update public.item_preferences set status = 'ok' where status in ('good', 'catalyst');
update public.signup_item_preferences set status = 'ok' where status in ('good', 'catalyst');

alter table public.item_preferences drop constraint item_preferences_status_check;
alter table public.item_preferences add constraint item_preferences_status_check
  check (status = any (array['bis', 'ok', 'pass']));
alter table public.signup_item_preferences drop constraint signup_item_preferences_status_check;
alter table public.signup_item_preferences add constraint signup_item_preferences_status_check
  check (status = any (array['bis', 'ok', 'pass']));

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
    tier_rank asc,
    avg_existing_rank desc nulls first,
    coalesce(case when raw_score is not null then round(raw_score * final_mult, 1) end, -1) desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.build_rclc_export(p_team_id integer, p_season text, p_track text)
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
  v_myth_top_level smallint;
begin
  if not (public.has_team_permission(p_team_id, 'view_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_track is null or p_track not in ('Hero', 'Myth') then
    raise exception 'Invalid track';
  end if;
  v_track_key := case p_track when 'Hero' then 'H' when 'Myth' then 'M' end;
  -- The 9/6 step's item level (#2086), as generate_priority_order() reads it
  -- for worn gear.
  select s.item_level into v_myth_top_level
    from public.season_track_steps s
   where s.season = p_season and s.track = 'Myth' and s.rank = 9;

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
        -- counts whatever the button list: from a Mythic kill that night it
        -- is the 9/6 copy (#2098); otherwise the regular version, which takes
        -- the raider off the Heroic list only.
        b.bonus_roll,
        case when b.bonus_roll then not public.from_mythic_kill(l) else false end as regular
      from public.rclc_loot l
      join public.items i on i.id = l.item_id
      cross join lateral (
        select coalesce(i.drops_myth_top and l.track = 'Myth' and lower(btrim(l.response)) = 'bonus loot', false) as bonus_roll
      ) b
      where l.team_id = p_team_id
        and l.season = p_season
        and l.player_id is not null
    ) awards
    -- Main spec awards only once the team saved a button list (#1561);
    -- with none, every award, as today.
    where bonus_roll or coalesce(public.loot_response_counts_as(p_team_id, response) = 'main', true)
    group by player_id, item_id
  ),
  -- A rank's own player+item wishlist mark, when one actually exists --
  -- BiS or Sidegrade (#1553); a Sidegrade mark sits beside a rank only on a
  -- list saved before Suggest order stopped ranking it.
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
          when 'ok' then 2
        end
      ))[1] as status
    from public.item_preferences
    where team_id = p_team_id
      and season = p_season
      and status in ('bis', 'ok')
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
  ),
  -- Raiders who marked the item Sidegrade and are not ranked on it (#1553),
  -- under <track>_sidegrade, so the loot council can still favor them over a
  -- Pass. A new key: an addon that does not know it ignores it. The same
  -- received-item rule as the ranked list.
  side as (
    select i.wow_item_id, jsonb_agg(distinct p.name_realm) as names
    from public.item_preferences ip
    join public.players p on p.id = ip.player_id
    join public.items i on i.id = ip.item_id
    left join recip r on r.player_id = ip.player_id and r.item_id = ip.item_id
    where ip.team_id = p_team_id
      and p.team_id = p_team_id
      and p.archived_at is null
      and ip.season = p_season
      and ip.status = 'ok'
      and i.wow_item_id is not null
      and not exists (
            select 1 from public.item_preferences b
             where b.player_id = ip.player_id and b.item_id = ip.item_id
               and b.season = p_season and b.status = 'bis'
          )
      and not exists (
            select 1 from public.priority_order po
             where po.team_id = p_team_id and po.season = p_season and po.track = p_track
               and po.item_id = ip.item_id and po.player_id = ip.player_id
          )
      and not coalesce(r.has_myth, false)
      and not (p_track = 'Hero' and coalesce(r.has_hero, false))
      -- An approved receipt counts too, as in Suggest order: a Mythic one
      -- (the 9/6 copy, on an item a Mythic kill drops at 9/6) takes the
      -- raider off both tracks, any other off Heroic.
      and not exists (
            select 1 from public.self_received_requests sr
             where sr.team_id = p_team_id
               and sr.player_id = ip.player_id
               and sr.self_item_id = ip.item_id
               and sr.status = 'approved'
               and (
                 (sr.track = 'Myth' and (not coalesce(i.drops_myth_top, false) or sr.myth_top))
                 or (p_track = 'Hero' and sr.track in ('Hero', 'Myth'))
               )
          )
      -- So does a copy the raider is wearing, the item itself or the piece
      -- its tier token becomes this season: a Mythic one at the 9/6 item
      -- level (on an item that drops it) takes them off both tracks, any
      -- other Heroic or Mythic copy off Heroic.
      and not exists (
            select 1 from public.player_equipped_gear peg
             where peg.player_id = ip.player_id
               and peg.wow_item_id in (
                     select i.wow_item_id
                     union
                     select ri.wow_item_id
                       from public.tier_token_map ttm
                       join public.items ri on ri.id = ttm.resolved_item_id
                      where ttm.token_item_id = ip.item_id
                        and ttm.season = p_season
                   )
               and (
                 (peg.track = 'Myth'
                  and (not coalesce(i.drops_myth_top, false) or coalesce(peg.item_level >= v_myth_top_level, false)))
                 or (p_track = 'Hero' and peg.track in ('Hero', 'Myth'))
               )
          )
    group by i.wow_item_id
  ),
  merged as (
    select
      coalesce(pa.wow_item_id, s.wow_item_id) as wow_item_id,
      -- An item with only Sidegrade raiders still carries an empty ranked list,
      -- so a pasted import replaces an old one instead of keeping it.
      coalesce(pa.tracks, jsonb_build_object(v_track_key, '[]'::jsonb, v_track_key || '_status', '{}'::jsonb))
        || case when s.names is null then '{}'::jsonb
                else jsonb_build_object(v_track_key || '_sidegrade', s.names) end as tracks
    from prio_agg pa
    full join side s on s.wow_item_id = pa.wow_item_id
  )
  select
    coalesce((select jsonb_object_agg(name_realm, slots) from players_agg), '{}'::jsonb),
    coalesce((select jsonb_object_agg(wow_item_id::text, tracks) from merged), '{}'::jsonb)
  into v_players, v_priority;

  -- The default label for each mark the export carries (BiS and Sidegrade,
  -- #1553), with the team's own names on top, so the addon always has a
  -- complete set. A 'good' label a team saved earlier is dropped.
  select (jsonb_build_object('bis', 'BiS', 'ok', 'Sidegrade')
      || coalesce(
           (select ts.config -> 'wishlistStatusLabels' from public.team_settings ts where ts.team_id = p_team_id),
           '{}'::jsonb
         )) - 'good' - 'catalyst' - 'pass'
  into v_status_labels;

  return jsonb_build_object('players', v_players, 'priority', v_priority, 'statusLabels', v_status_labels);
end;
$function$;

commit;
