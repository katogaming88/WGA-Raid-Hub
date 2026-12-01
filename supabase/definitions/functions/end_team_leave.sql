-- Function public.end_team_leave: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.end_team_leave(p_team_member_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person integer := public.my_person_id();
  v_team integer;
begin
  if auth.uid() is null or v_person is null then
    raise exception 'Not signed in';
  end if;
  select tm.team_id into v_team from team_members tm where tm.id = p_team_member_id;
  perform public.stop_team_leave(
    p_team_member_id, v_person, auth.uid(),
    v_team is not null and (public.has_team_permission(v_team, 'attendance') or public.is_site_admin())
  );
end;
$function$;
