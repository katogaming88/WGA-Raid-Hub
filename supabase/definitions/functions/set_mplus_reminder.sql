-- Function public.set_mplus_reminder: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_mplus_reminder(p_group_id integer, p_player_id integer, p_minutes integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  perform save_mplus_reminder(my_person_id(), p_group_id, p_player_id, p_minutes);
end;
$function$;
