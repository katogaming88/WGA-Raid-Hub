-- Function public.build_rclc_sync_export: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.build_rclc_sync_export(p_team_id integer, p_season text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'formatVersion', 1,
    'writtenAt', now(),
    'teamId', p_team_id,
    'season', p_season,
    'tracks', jsonb_build_object(
      'Hero', public.build_rclc_export(p_team_id, p_season, 'Hero')
              || public.build_rclc_sim_gains(p_team_id, p_season, 'Hero'),
      'Myth', public.build_rclc_export(p_team_id, p_season, 'Myth')
              || public.build_rclc_sim_gains(p_team_id, p_season, 'Myth')
    )
  );
$function$;
