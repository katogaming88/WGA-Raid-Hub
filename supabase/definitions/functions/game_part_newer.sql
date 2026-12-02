-- Function public.game_part_newer: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.game_part_newer(p_old jsonb, p_new jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case
    when p_new is null then p_old
    when p_old is null then p_new
    when (p_new ->> 'seen_at')::timestamptz > (p_old ->> 'seen_at')::timestamptz then p_new
    else p_old
  end;
$function$;
