-- Function public.team_pull_order: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_pull_order(p_team_id integer)
 RETURNS integer[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if not (
    p_team_id = any (public.my_permission_team_ids('edit_schedule'))
    or p_team_id = any (public.my_permission_team_ids('attendance'))
    or p_team_id = any (public.my_guild_permission_team_ids('view_every_team'))
    or public.is_site_admin()
    or exists (
      select 1 from players p
      where p.team_id = p_team_id
        and p.id = any (public.my_active_player_ids())
    )
  ) then
    raise exception 'Not authorized';
  end if;

  return coalesce(
    (select array_agg(encounter_id order by position, encounter_id) from team_boss_order where team_id = p_team_id),
    '{}');
end;
$function$;
