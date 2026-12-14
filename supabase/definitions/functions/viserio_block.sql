-- Function public.viserio_block: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_block(p_team_id integer, p_until timestamp with time zone)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update team_viserio_keys k set blocked_until = greatest(k.blocked_until, p_until) where k.team_id = p_team_id;
$function$;
