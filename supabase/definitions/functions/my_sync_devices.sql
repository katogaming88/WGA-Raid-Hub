-- Function public.my_sync_devices: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.my_sync_devices()
 RETURNS TABLE(id bigint, name text, system text, linked_at timestamp with time zone, last_used_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select d.id, d.name, d.system, d.linked_at, d.last_used_at
    from sync_devices d
   where d.person_id = my_person_id() and d.unlinked_at is null
   order by d.linked_at desc;
$function$;
