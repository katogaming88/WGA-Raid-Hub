-- Function public.create_mplus_group: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.create_mplus_group(p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer DEFAULT NULL::integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  return start_mplus_group(my_person_id(), p_player_id, p_role, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    p_need_tank, p_need_healer, p_need_dps, p_armor_type, p_note, p_remind_minutes);
end;
$function$;
