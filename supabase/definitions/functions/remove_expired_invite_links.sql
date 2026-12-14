-- Function public.remove_expired_invite_links: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.remove_expired_invite_links()
 RETURNS integer
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  with gone as (
    delete from team_invite_links
     where expires_at < now() - interval '14 days'
    returning 1
  )
  select count(*)::integer from gone;
$function$;
