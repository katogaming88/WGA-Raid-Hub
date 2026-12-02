-- Function public.unlink_sync_device: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.unlink_sync_device(p_device_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update sync_devices
     set unlinked_at = now()
   where id = p_device_id and person_id = my_person_id() and unlinked_at is null;
  if not found then
    raise exception 'That device is not linked to your account.';
  end if;
end;
$function$;
