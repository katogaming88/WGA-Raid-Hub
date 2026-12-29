-- The addon export names every raider on the team (#2333).
--
-- build_rclc_export() listed only raiders with a BiS pick, and the addon reads
-- that list as who is on the team, so a raider with no picks was skipped by the
-- leader's sync and kept old lists. The one change is the players_agg step;
-- everything else is unchanged. build_rclc_sync_export() calls this function,
-- so the Sync app gets the same list.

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
  v_myth_top_level smallint;
  v_wishlist boolean;
  v_notes jsonb;
begin
  if not (public.has_team_permission(p_team_id, 'view_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_track is null or p_track not in ('Hero', 'Myth') then
    raise exception 'Invalid track';
  end if;
  v_wishlist := coalesce(
    (select ts.config ->> 'lootSystem' = 'wishlist' from public.team_settings ts where ts.team_id = p_team_id), false);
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
    -- Everyone on the team, with {} for a raider with no picks (#2333): the
    -- addon takes this list as who the data is for.
    select p.name_realm,
           coalesce(jsonb_object_agg(b.slot_key, jsonb_build_object('bis', b.item_ids))
                      filter (where b.slot_key is not null), '{}'::jsonb) as slots
    from public.players p
    left join bis_by_slot b on b.name_realm = p.name_realm
    where p.team_id = p_team_id
      and p.archived_at is null
    group by p.name_realm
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
    -- with none, every award, as today, except on a Wishlist team (#1564),
    -- which reads them as its Priority page does.
    where bonus_roll or coalesce(public.loot_response_counts_as(p_team_id, response) = 'main',
                                 not v_wishlist or public.loot_award_counts_as(p_team_id, response) = 'main')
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
  -- Each raider's best mark on each item, with their note and whether they
  -- already have it on this track, by the same rule as the ranked list.
  marks as (
    select
      i.wow_item_id,
      p.name_realm,
      w.player_id,
      w.item_id,
      w.status,
      i.source = 'raid' and not i.is_placeholder as from_raid,
      -- A ring or trinket marked in both slots is two rows with one note.
      (select left(btrim(n.note), 200)
         from public.item_preferences n
        where n.team_id = p_team_id and n.season = p_season
          and n.player_id = w.player_id and n.item_id = w.item_id
          and n.status in ('bis', 'ok') and btrim(n.note) <> ''
        order by n.status = w.status desc, n.id
        limit 1) as note,
      (
        coalesce(r.has_myth, false)
        or (p_track = 'Hero' and coalesce(r.has_hero, false))
        -- An approved receipt counts too, as in Suggest order: a Mythic one
        -- (the 9/6 copy, on an item a Mythic kill drops at 9/6) takes the
        -- raider off both tracks, any other off Heroic.
        or exists (
              select 1 from public.self_received_requests sr
               where sr.team_id = p_team_id
                 and sr.player_id = w.player_id
                 and sr.self_item_id = w.item_id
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
        or exists (
              select 1 from public.player_equipped_gear peg
               where peg.player_id = w.player_id
                 and peg.wow_item_id in (
                       select i.wow_item_id
                       union
                       select ri.wow_item_id
                         from public.tier_token_map ttm
                         join public.items ri on ri.id = ttm.resolved_item_id
                        where ttm.token_item_id = w.item_id
                          and ttm.season = p_season
                     )
                 and (
                   (peg.track = 'Myth'
                    and (not coalesce(i.drops_myth_top, false) or coalesce(peg.item_level >= v_myth_top_level, false)))
                   or (p_track = 'Hero' and peg.track in ('Hero', 'Myth'))
                 )
            )
      ) as has_it
    from wish w
    join public.players p on p.id = w.player_id
    join public.items i on i.id = w.item_id
    left join recip r on r.player_id = w.player_id and r.item_id = w.item_id
    where p.team_id = p_team_id
      and p.archived_at is null
      and i.wow_item_id is not null
  ),
  -- Raiders who marked the item Sidegrade and are not ranked on it (#1553),
  -- under <track>_sidegrade, so the loot council can still favor them over a
  -- Pass. A new key: an addon that does not know it ignores it. The same
  -- received-item rule as the ranked list. Raid items only (#2314).
  side as (
    select m.wow_item_id, jsonb_agg(distinct m.name_realm) as names
    from marks m
    where m.status = 'ok'
      and m.from_raid
      and not m.has_it
      and not exists (
            select 1 from public.priority_order po
             where po.team_id = p_team_id and po.season = p_season and po.track = p_track
               and po.item_id = m.item_id and po.player_id = m.player_id
          )
    group by m.wow_item_id
  ),
  -- The Wishlist system (#1564): marks, never ranks. The ranked list is there
  -- and empty, so an import replaces one from before the team switched. Who
  -- already has the item keeps their mark and is named under <track>_received:
  -- left out, they would read as "Not on wishlist".
  wishlist_agg as (
    select
      wow_item_id,
      jsonb_build_object(
        v_track_key, '[]'::jsonb,
        v_track_key || '_status', jsonb_object_agg(name_realm, status),
        v_track_key || '_received', coalesce(jsonb_agg(name_realm order by name_realm) filter (where has_it), '[]'::jsonb)
      ) as tracks
    from marks
    where from_raid
    group by wow_item_id
  ),
  -- Apart from the lists: only the author and officers may read a note, and
  -- the addon shares the lists with the whole raid. One that does not know
  -- this key ignores it.
  notes_agg as (
    select wow_item_id, jsonb_object_agg(name_realm, note) as notes
    from marks
    where from_raid and note is not null
    group by wow_item_id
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
    case when v_wishlist
         then coalesce((select jsonb_object_agg(wow_item_id::text, tracks) from wishlist_agg), '{}'::jsonb)
         else coalesce((select jsonb_object_agg(wow_item_id::text, tracks) from merged), '{}'::jsonb) end,
    case when v_wishlist
         then coalesce((select jsonb_object_agg(wow_item_id::text, notes) from notes_agg), '{}'::jsonb) end
  into v_players, v_priority, v_notes;

  -- The default label for each mark the export carries (BiS and Sidegrade,
  -- #1553), with the team's own names on top, so the addon always has a
  -- complete set. A 'good' label a team saved earlier is dropped.
  select (jsonb_build_object('bis', 'BiS', 'ok', 'Sidegrade')
      || coalesce(
           (select ts.config -> 'wishlistStatusLabels' from public.team_settings ts where ts.team_id = p_team_id),
           '{}'::jsonb
         )) - 'good' - 'catalyst' - 'pass'
  into v_status_labels;

  -- Which team the export is for (addon #99): the addon keeps each team's
  -- data apart by the id, and shows the name. An older addon ignores the key.
  return jsonb_build_object('players', v_players, 'priority', v_priority, 'statusLabels', v_status_labels)
    || jsonb_build_object('team', (select jsonb_build_object('id', t.id, 'name', t.name)
                                     from public.teams t where t.id = p_team_id))
    -- How the addon reads the lists (#1564); a team on ranks carries no key.
    || case when v_wishlist then jsonb_build_object('system', 'wishlist', 'notes', v_notes) else '{}'::jsonb end;
end;
$function$;
