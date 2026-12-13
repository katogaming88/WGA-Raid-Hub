-- Function public.names_hand_over_characters: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.names_hand_over_characters()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.players
     set team_member_id = new.team_member_id
   where name_id = new.id and team_member_id is null;
  return null;
end;
$function$;
