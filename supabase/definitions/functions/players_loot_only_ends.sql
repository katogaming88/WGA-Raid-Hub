-- Function public.players_loot_only_ends: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.players_loot_only_ends()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.loot_only := new.loot_only and old.loot_only
                   and new.archived_at is not null
                   and new.team_member_id is null and new.name_id is null;
  return new;
end;
$function$;
