-- #1441: both priority tracks in one call, with a format version and the
-- time it was written, for the Sync app.
--
-- The pasted /rcpl import string is split per track (#859) because the whole
-- thing stalled the game client on paste. The Sync app writes a file instead,
-- so it can take a whole team at once. This wraps build_rclc_export() once per
-- track, so the paste and the Sync app read the same rules and cannot drift.
-- Each track's part is exactly what build_rclc_export() returns for it, so the
-- addon decodes it the same way it decodes a paste.
--
-- formatVersion lets the addon refuse a shape it does not know; writtenAt lets
-- it skip data it already has (addon #61). Not SECURITY DEFINER:
-- build_rclc_export() checks the caller's view_loot on the team.

create function public.build_rclc_sync_export(p_team_id integer, p_season text)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'formatVersion', 1,
    'writtenAt', now(),
    'teamId', p_team_id,
    'season', p_season,
    'tracks', jsonb_build_object(
      'Hero', public.build_rclc_export(p_team_id, p_season, 'Hero'),
      'Myth', public.build_rclc_export(p_team_id, p_season, 'Myth')
    )
  );
$$;

comment on function public.build_rclc_sync_export(integer, text) is
  'Both priority tracks for the Sync app (#1441): build_rclc_export() for Hero and Myth, with a format version and the time written. Needs view_loot on the team.';

revoke all on function public.build_rclc_sync_export(integer, text) from public;
revoke execute on function public.build_rclc_sync_export(integer, text) from anon;
grant execute on function public.build_rclc_sync_export(integer, text) to authenticated;
