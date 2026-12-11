-- Function public.team_sends_lineups_to_viserio: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_sends_lineups_to_viserio(p_team_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select auth.uid() is not null
     and (has_team_permission(p_team_id, 'edit_schedule') or is_site_admin())
     and exists (select 1 from team_viserio_keys k where k.team_id = p_team_id);
$function$;
