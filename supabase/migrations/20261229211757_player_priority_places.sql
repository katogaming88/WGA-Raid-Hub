-- #1699: a raider's own places in the priority order, without the rest of it.
--
-- A profile says "#2 of 5" for each BiS pick by reading everyone's rows for
-- the item. At go-live priority_order closes to a raider's own rows and the
-- team's officers, and the count would come out as "#1 of 1", so the places
-- are counted here instead.

-- Where one character stands in each saved list of a season: its place, and
-- how many are in the list. Nobody else's name or place comes back. For the
-- character's own raider, whoever may see the team's loot, and site admins;
-- no rows for anyone else.
create function public.player_priority_places(p_player_id integer, p_season text)
returns table (item_id integer, track text, place integer, total integer)
language sql
stable
security definer
set search_path = public
as $$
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
$$;

comment on function public.player_priority_places(integer, text) is
  'Where one character stands in each priority list of a season (#1699): its place and the length of the list, never who else is in it. For the character''s own raider, whoever may see the team''s loot, and site admins; no rows for anyone else.';

revoke all on function public.player_priority_places(integer, text) from public, anon;
grant execute on function public.player_priority_places(integer, text) to authenticated;
