-- Function public.rsvp_answer_off: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.rsvp_answer_off(p_team_id integer, p_status text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select (ts.config -> 'rsvpOff') ? p_status from public.team_settings ts where ts.team_id = p_team_id),
    false
  );
$function$;
