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
  v_today date := (now() at time zone 'America/New_York')::date;
  v_team integer;
  v_owner integer;
  v_leave team_leave%rowtype;
  v_name text;
begin
  if auth.uid() is null or v_person is null then
    raise exception 'Not signed in';
  end if;
  select tm.team_id, tm.person_id into v_team, v_owner
    from team_members tm where tm.id = p_team_member_id
     for update;
  if v_team is null then
    raise exception 'There is no such raider on this team.';
  end if;
  if v_owner is distinct from v_person
     and not (public.has_team_permission(v_team, 'attendance') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  select * into v_leave from team_leave where team_member_id = p_team_member_id;
  if not found or (v_leave.ends_on is not null and v_leave.ends_on < v_today) then
    raise exception 'There is no leave to end.';
  end if;

  -- Back today: tonight counts as normal. Leave that has not started yet,
  -- or starts today, is dropped.
  if v_leave.starts_on >= v_today then
    delete from team_leave where id = v_leave.id;
  else
    update team_leave set ends_on = v_today - 1, set_by = v_person, updated_at = now() where id = v_leave.id;
  end if;

  update attendance a
     set status = null, source = 'WCL (Absent?)'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team and a.source = 'Leave' and a.raid_date >= v_today;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team, auth.uid(), 'Leave Ended', 'team_members', p_team_member_id, null);

  select p.name_realm into v_name from players p
   where p.team_member_id = p_team_member_id and p.archived_at is null
   order by p.id limit 1;
  perform queue_discord_post(v_team, 'officer_requests', 'leave', jsonb_build_object(
    'event', 'ended', 'nameRealm', coalesce(v_name, 'A raider'),
    'startsOn', v_leave.starts_on, 'endsOn', null, 'reason', v_leave.reason,
    'byOfficer', v_owner is distinct from v_person));
end;
$function$;
