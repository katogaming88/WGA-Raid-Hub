-- Function public.names_hand_over_characters: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.names_hand_over_characters()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ids integer[];
begin
  with moved as (
    update public.players
       set team_member_id = new.team_member_id
     where name_id = new.id and team_member_id is null
    returning id
  )
  select array_agg(id) into v_ids from moved;

  -- claimed_player_ids already holds the character when the character itself
  -- was claimed (players_claim_takes_member).
  update public.names
     set claimed_player_ids = coalesce(new.claimed_player_ids, '{}') || coalesce(v_ids, '{}')
   where id = new.id;
  return null;
end;
$function$;
