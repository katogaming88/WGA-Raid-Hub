-- Function public.request_mplus_join: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.request_mplus_join(p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  perform ask_mplus_join(my_person_id(), p_group_id, p_player_id, p_role, p_remind_minutes);
end;
$function$;
