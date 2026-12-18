-- Function public.restrict_item_preferences_to_open_wishlist: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): public

CREATE OR REPLACE FUNCTION public.restrict_item_preferences_to_open_wishlist()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_row public.item_preferences;
begin
  if current_user = 'authenticated' then
    -- An update is checked on both sides, so a row can neither be edited in
    -- a closed season nor moved into one; once when neither side moves.
    foreach v_row in array case
        when tg_op = 'INSERT' then array[new]
        when tg_op = 'DELETE' then array[old]
        when (new.player_id, new.team_id, new.season) is not distinct from (old.player_id, old.team_id, old.season)
          then array[old]
        else array[old, new]
      end
    loop
      if public.is_own_player(v_row.player_id) then
        -- The Team Owner's lock, from the team's grid (#1653).
        if not public.has_team_permission(v_row.team_id, 'edit_own_wishlist') then
          raise exception 'your rank cannot edit its wishlist on this team';
        end if;
        if not exists (
             select 1 from public.team_seasons ts
             where ts.team_id = v_row.team_id and ts.season_code = v_row.season and ts.wishlist_open
           )
           -- One raider's unlock: the live season, while the team has none open.
           and not (
             (v_row.season = public.current_season()) is true
             and exists (
               select 1 from public.players p
               where p.id = v_row.player_id and p.wishlist_allowed
             )
             and not exists (
               select 1 from public.team_seasons ts
               where ts.team_id = v_row.team_id and ts.wishlist_open
             )
           )
        then
          raise exception 'wishlist editing is not open for that season on this team';
        end if;
      end if;
    end loop;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end $function$;
