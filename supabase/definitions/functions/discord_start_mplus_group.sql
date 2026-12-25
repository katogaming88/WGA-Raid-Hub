-- Function public.discord_start_mplus_group: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_start_mplus_group(p_discord_id text, p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer)
 RETURNS integer
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  select start_mplus_group((select pe.id from people pe where pe.discord_id = p_discord_id), p_player_id, p_role,
    p_starts_at, p_dungeon_id, p_key_min, p_key_max, p_need_tank, p_need_healer, p_need_dps, p_armor_type, p_note,
    p_remind_minutes);
$function$;
