-- Function public.delete_team_viserio_secret: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.delete_team_viserio_secret()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from vault.secrets s where s.id = old.key_secret_id;
  return old;
end;
$function$;
