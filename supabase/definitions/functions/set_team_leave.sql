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
  v_old team_leave%rowtype;
  v_manager boolean;
  v_today date := (now() at time zone 'America/New_York')::date;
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
  v_manager := public.has_team_permission(v_team, 'attendance') or public.is_site_admin();
  if v_owner is distinct from v_person and not v_manager then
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

  -- Leave that already ended is done: saving again starts a new period and
  -- leaves the old one's nights as they are (CodeRabbit, PR #1987). Only an
  -- edit of the running or coming leave puts its nights back.
  select * into v_old from team_leave where team_member_id = p_team_member_id;
  v_had := found and (v_old.ends_on is null or v_old.ends_on >= v_today);

  -- A raider's own leave starts at most 7 days back (Kat, 2026-12-01), so one
  -- save cannot clear a season of Absent? nights; earlier needs an officer.
  -- Keeping the start of leave already running is fine.
  if not v_manager and p_starts_on < v_today - 7
     and not (v_had and p_starts_on = v_old.starts_on) then
    raise exception 'Leave you set yourself can start at most 7 days ago. Ask an officer to set an earlier start.';
  end if;

  insert into team_leave (team_id, team_member_id, starts_on, ends_on, reason, set_by, updated_at)
  values (v_team, p_team_member_id, p_starts_on, p_ends_on, v_reason, v_person, now())
  on conflict (team_member_id) do update
    set starts_on = excluded.starts_on, ends_on = excluded.ends_on, reason = excluded.reason,
        set_by = excluded.set_by, updated_at = now();

  -- An edit: nights the old dates filled that the new ones leave out read
  -- Absent? again, for an officer or the next refresh.
  if v_had then
    update attendance a
       set status = null, source = 'WCL (Absent?)'
      from players p
     where p.id = a.player_id and p.team_member_id = p_team_member_id
       and a.team_id = v_team and a.source = 'Leave'
       and a.raid_date >= v_old.starts_on and (v_old.ends_on is null or a.raid_date <= v_old.ends_on)
       and (a.raid_date < p_starts_on or (p_ends_on is not null and a.raid_date > p_ends_on));
  end if;

  -- Nights in range the log left as Absent? fill in now (Kat, 2026-12-01).
  -- An RSVP fill other than Late (with notice) came from Absent?, and the
  -- refresh lays leave over the RSVP, so it fills too (fresh review).
  update attendance a
     set status = 'Extended Leave', source = 'Leave'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team
     and ((a.source = 'WCL (Absent?)' and a.status is null)
          or (a.source = 'Calendar (RSVP)' and a.status is distinct from 'Late (with notice)'))
     and a.raid_date >= p_starts_on and (p_ends_on is null or a.raid_date <= p_ends_on);

  -- Straight into the log: write_audit_log() takes officers only, and a
  -- raider sets their own.
  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team, auth.uid(), case when v_had then 'Leave Changed' else 'Leave Set' end, 'team_members',
          p_team_member_id,
          jsonb_build_object('starts_on', p_starts_on, 'ends_on', p_ends_on));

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
