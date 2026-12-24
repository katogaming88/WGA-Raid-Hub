-- Function public.self_received_choices: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.self_received_choices(p_player_id integer)
 RETURNS TABLE(item_name text, shown_name text, slot text, is_placeholder boolean, pick text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with season as (
    select s.code, s.expansion from public.seasons s where s.code = public.current_season()
  ),
  me as (
    select cs.class
    from public.players p
    left join public.classes_specs cs on cs.id = p.class_spec_id
    where p.id = p_player_id
  ),
  picks as (
    select ip.item_id, ip.slot, ip.status
    from public.item_preferences ip
    join season on season.code = ip.season
    where ip.player_id = p_player_id and ip.status in ('bis', 'ok')
  )
  select i.name, coalesce(piece.name, i.name), i.slot, false,
    -- 'bis' sorts before 'ok'.
    (select min(k.status) from picks k where k.item_id = i.id)
  from public.items i
  cross join season
  cross join me
  left join public.tier_token_map t on t.token_item_id = i.id and t.season = season.code and t.class = me.class
  left join public.items piece on piece.id = t.resolved_item_id
  where not i.is_placeholder
    and case when i.source in ('dungeon', 'crafted')
      then i.expansion = season.expansion
        or exists (select 1 from public.item_seasons s where s.item_id = i.id and s.season = season.code)
      else i.wcl_zone_id is null
        or exists (select 1 from public.raid_zones z where z.wcl_zone_id = i.wcl_zone_id and z.season = season.code)
      end
    -- Not another class's token, nor the pieces: the token stands for them.
    and (t.id is not null or not exists (
      select 1 from public.tier_token_map o
      where o.season = season.code and i.id in (o.token_item_id, o.resolved_item_id)))
  union all
  select i.name, i.name, k.slot, true, min(k.status)
  from picks k
  join public.items i on i.id = k.item_id
  where i.is_placeholder and k.slot is not null
  group by i.name, k.slot
$function$;
