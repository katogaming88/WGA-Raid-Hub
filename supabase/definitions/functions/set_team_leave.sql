-- Function public.set_team_leave: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_team_leave(p_team_member_id integer, p_starts_on date, p_ends_on date, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person integer := public.my_person_id();
  v_team integer;
  v_owner integer;
  v_had boolean;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_name text;
begin
  if auth.uid() is null or v_person is null then
    raise exception 'Not signed in';
  end if;
  select tm.team_id, tm.person_id into v_team, v_owner
    from team_members tm
   where tm.id = p_team_member_id and tm.archived_at is null
     for update;
  if v_team is null then
    raise exception 'There is no such raider on this team.';
  end if;
  if v_owner is distinct from v_person and not public.has_team_permission(v_team, 'attendance') then
    raise exception 'Not authorized';
  end if;
  if p_starts_on is null then
    raise exception 'Say when the leave starts.';
  end if;
  if p_ends_on is not null and p_ends_on < p_starts_on then
    raise exception 'The leave ends before it starts.';
  end if;
  if v_reason = '' then
    raise exception 'Say why you are away.';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'The reason is at most 500 characters.';
  end if;

  v_had := exists (select 1 from team_leave where team_member_id = p_team_member_id);

  insert into team_leave (team_id, team_member_id, starts_on, ends_on, reason, set_by, updated_at)
  values (v_team, p_team_member_id, p_starts_on, p_ends_on, v_reason, v_person, now())
  on conflict (team_member_id) do update
    set starts_on = excluded.starts_on, ends_on = excluded.ends_on, reason = excluded.reason,
        set_by = excluded.set_by, updated_at = now();

  -- Nights this leave filled before that are out of range now read Absent?
  -- again, for an officer or the next refresh.
  update attendance a
     set status = null, source = 'WCL (Absent?)'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team and a.source = 'Leave'
     and (a.raid_date < p_starts_on or (p_ends_on is not null and a.raid_date > p_ends_on));

  -- Nights in range the log left as Absent? fill in now (Kat, 2026-12-01).
  update attendance a
     set status = 'Extended Leave', source = 'Leave'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team and a.source = 'WCL (Absent?)' and a.status is null
     and a.raid_date >= p_starts_on and (p_ends_on is null or a.raid_date <= p_ends_on);

  -- Straight into the log: write_audit_log() takes officers only, and a
  -- raider sets their own.
  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team, auth.uid(), case when v_had then 'Leave Changed' else 'Leave Set' end, 'team_members',
          p_team_member_id,
          jsonb_build_object('starts_on', p_starts_on, 'ends_on', p_ends_on, 'reason', v_reason));

  select p.name_realm into v_name from players p
   where p.team_member_id = p_team_member_id and p.archived_at is null
   order by p.id limit 1;
  perform queue_discord_post(v_team, 'officer_requests', 'leave', jsonb_build_object(
    'event', case when v_had then 'changed' else 'set' end,
    'nameRealm', coalesce(v_name, 'A raider'),
    'startsOn', p_starts_on, 'endsOn', p_ends_on, 'reason', v_reason,
    'byOfficer', v_owner is distinct from v_person));
end;
$function$;
