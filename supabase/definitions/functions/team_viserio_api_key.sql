-- Function public.team_viserio_api_key: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.team_viserio_api_key(p_team_id integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select s.decrypted_secret
    from team_viserio_keys k
    join vault.decrypted_secrets s on s.id = k.key_secret_id
   where k.team_id = p_team_id;
$function$;
