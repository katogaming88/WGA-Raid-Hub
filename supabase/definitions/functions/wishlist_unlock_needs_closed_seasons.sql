-- Function public.wishlist_unlock_needs_closed_seasons: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.wishlist_unlock_needs_closed_seasons()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_season text;
begin
  -- Saving an unlock that is already on changes nothing, and waiting for the
  -- team here, with the character's row held, could deadlock with
  -- set_team_season().
  if tg_op = 'UPDATE' then
    if old.wishlist_allowed and old.team_id = new.team_id then
      return new;
    end if;
  end if;

  perform 1 from public.teams where id = new.team_id for share;

  select s.display_name into v_season
    from public.team_seasons ts
    join public.seasons s on s.code = ts.season_code
   where ts.team_id = new.team_id and ts.wishlist_open;
  if found then
    raise exception 'This team''s wishlists are open for %, so one raider can''t be unlocked on their own', v_season;
  end if;
  return new;
end;
$function$;
