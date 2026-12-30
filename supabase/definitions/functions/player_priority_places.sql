-- Function public.player_priority_places: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.player_priority_places(p_player_id integer, p_season text)
 RETURNS TABLE(item_id integer, track text, place integer, total integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with who as (
    select p.id, p.team_id
      from players p
     where p.id = p_player_id
       and (p.id = any (my_active_player_ids())
            or p.team_id = any (my_permission_team_ids('view_loot'))
            or p.team_id = any (my_permission_team_ids('manage_loot'))
            or is_site_admin())
  ), lists as (
    select o.item_id, o.track, o.player_id,
           (row_number() over (partition by o.item_id, o.track order by o.rank))::integer as place,
           (count(*) over (partition by o.item_id, o.track))::integer as total
      from priority_order o
     where o.team_id = (select w.team_id from who w)
       and o.season = p_season
  )
  select l.item_id, l.track, l.place, l.total
    from lists l
   where l.player_id = p_player_id
   order by l.item_id, l.track;
$function$;
