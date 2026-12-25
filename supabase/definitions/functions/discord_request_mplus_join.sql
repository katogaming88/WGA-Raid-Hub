-- Function public.discord_request_mplus_join: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_request_mplus_join(p_discord_id text, p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  select ask_mplus_join((select pe.id from people pe where pe.discord_id = p_discord_id), p_group_id, p_player_id,
    p_role, p_remind_minutes);
$function$;
