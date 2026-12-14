-- Function public.names_keep_carrying_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.names_keep_carrying_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from public.players where name_id = old.id and archived_at is null)
     and exists (select 1 from public.teams where id = old.team_id) then
    raise exception 'This Member still has a character on the roster. Remove the character first.';
  end if;
  return old;
end;
$function$;
