-- Function public.viserio_finish_send: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_finish_send(p_team_id integer, p_claim uuid, p_error text, p_blocked_until timestamp with time zone)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update team_viserio_keys k
     set last_sent_at = case when p_error is null then now() else k.last_sent_at end,
         last_error = p_error,
         last_error_at = case when p_error is null then null else now() end,
         blocked_until = greatest(k.blocked_until, p_blocked_until),
         sending_until = null,
         send_claim = null
   where k.team_id = p_team_id and k.send_claim = p_claim;
$function$;
