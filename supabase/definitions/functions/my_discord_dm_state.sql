-- Function public.my_discord_dm_state: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.my_discord_dm_state()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when pe.discord_id is null then 'unlinked'
    when c.can_dm is null then 'unknown'
    when c.can_dm then 'open'
    else 'closed'
  end
  from people pe
  left join discord_dm_checks c on c.discord_id = pe.discord_id
  where pe.id = my_person_id();
$function$;
