-- #1985: a raider sets, changes or ends their own leave from Discord with
-- /raider leave (Kat picked the pop-up and buttons, 2026-12-01).
--
-- The bot has no signed-in user: discord-interactions runs on the service
-- role and names the raider by their Discord account, the way
-- discord_set_rsvp() does. So the leave rules move out of set_team_leave()
-- and end_team_leave() (#1860) into two inner functions both paths call, and
-- the rules live in one place.
--
-- 1. save_team_leave() and stop_team_leave(): the rules, the night fills and
--    put-backs, the audit row and the officer-channel post, for an actor the
--    caller has already checked. Not callable by any client role.
-- 2. set_team_leave() and end_team_leave(): unchanged for the site; they
--    check the signed-in caller and call the inner functions.
-- 3. discord_set_leave() and discord_end_leave(): the raider's own leave,
--    by Discord account, for the service role only. Always the raider's own,
--    so the 7-day limit on the start applies.
-- 4. The service role writes team_leave, through these functions.

-- 1.
create function public.save_team_leave(
  p_team_member_id integer,
  p_starts_on date,
  p_ends_on date,
  p_reason text,
  p_actor_person integer,
  p_actor_uid uuid,
  p_manager boolean
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_team integer;
  v_owner integer;
  v_had boolean;
  v_old team_leave%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_name text;
begin
  select tm.team_id, tm.person_id into v_team, v_owner
    from team_members tm
   where tm.id = p_team_member_id and tm.archived_at is null
     for update;
  if v_team is null then
    raise exception 'There is no such raider on this team.';
  end if;
  if v_owner is distinct from p_actor_person and not p_manager then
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
  if not p_manager and p_starts_on < v_today - 7
     and not (v_had and p_starts_on = v_old.starts_on) then
    raise exception 'Leave you set yourself can start at most 7 days ago. Ask an officer to set an earlier start.';
  end if;

  insert into team_leave (team_id, team_member_id, starts_on, ends_on, reason, set_by, updated_at)
  values (v_team, p_team_member_id, p_starts_on, p_ends_on, v_reason, p_actor_person, now())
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

  -- Nights in range the log left as Absent? fill in now. An RSVP fill other
  -- than Late (with notice) came from Absent?, and the refresh lays leave
  -- over the RSVP, so it fills too.
  update attendance a
     set status = 'Extended Leave', source = 'Leave'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team
     and ((a.source = 'WCL (Absent?)' and a.status is null)
          or (a.source = 'Calendar (RSVP)' and a.status is distinct from 'Late (with notice)'))
     and a.raid_date >= p_starts_on and (p_ends_on is null or a.raid_date <= p_ends_on);

  -- Straight into the log: write_audit_log() takes officers only. The dates,
  -- not the reason, which more people read.
  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team, p_actor_uid, case when v_had then 'Leave Changed' else 'Leave Set' end, 'team_members',
          p_team_member_id, jsonb_build_object('starts_on', p_starts_on, 'ends_on', p_ends_on));

  select p.name_realm into v_name from players p
   where p.team_member_id = p_team_member_id and p.archived_at is null
   order by p.id limit 1;
  perform queue_discord_post(v_team, 'officer_requests', 'leave', jsonb_build_object(
    'event', case when v_had then 'changed' else 'set' end,
    'nameRealm', coalesce(v_name, 'A raider'),
    'startsOn', p_starts_on, 'endsOn', p_ends_on, 'reason', v_reason,
    'byOfficer', v_owner is distinct from p_actor_person));
end;
$$;

comment on function public.save_team_leave(integer, date, date, text, integer, uuid, boolean) is
  'The leave rules (#1860, #1985) for an actor the caller has checked: saves the leave, fills and puts back nights, writes the audit row and queues the officer-channel post. Called by set_team_leave() and discord_set_leave() only.';

revoke all on function public.save_team_leave(integer, date, date, text, integer, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.save_team_leave(integer, date, date, text, integer, uuid, boolean) to service_role;

create function public.stop_team_leave(
  p_team_member_id integer,
  p_actor_person integer,
  p_actor_uid uuid,
  p_manager boolean
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'America/New_York')::date;
  v_team integer;
  v_owner integer;
  v_leave team_leave%rowtype;
  v_name text;
begin
  select tm.team_id, tm.person_id into v_team, v_owner
    from team_members tm where tm.id = p_team_member_id
     for update;
  if v_team is null then
    raise exception 'There is no such raider on this team.';
  end if;
  if v_owner is distinct from p_actor_person and not p_manager then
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
    update team_leave set ends_on = v_today - 1, set_by = p_actor_person, updated_at = now() where id = v_leave.id;
  end if;

  update attendance a
     set status = null, source = 'WCL (Absent?)'
    from players p
   where p.id = a.player_id and p.team_member_id = p_team_member_id
     and a.team_id = v_team and a.source = 'Leave' and a.raid_date >= v_today;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team, p_actor_uid, 'Leave Ended', 'team_members', p_team_member_id, null);

  select p.name_realm into v_name from players p
   where p.team_member_id = p_team_member_id and p.archived_at is null
   order by p.id limit 1;
  perform queue_discord_post(v_team, 'officer_requests', 'leave', jsonb_build_object(
    'event', 'ended', 'nameRealm', coalesce(v_name, 'A raider'),
    'startsOn', v_leave.starts_on, 'endsOn', null, 'reason', v_leave.reason,
    'byOfficer', v_owner is distinct from p_actor_person));
end;
$$;

comment on function public.stop_team_leave(integer, integer, uuid, boolean) is
  'Ends leave before today or drops leave that has not started (#1860, #1985), for an actor the caller has checked; puts back the nights it filled from today on. Called by end_team_leave() and discord_end_leave() only.';

revoke all on function public.stop_team_leave(integer, integer, uuid, boolean) from public, anon, authenticated;
grant execute on function public.stop_team_leave(integer, integer, uuid, boolean) to service_role;

-- 2.
create or replace function public.set_team_leave(
  p_team_member_id integer,
  p_starts_on date,
  p_ends_on date,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_person integer := public.my_person_id();
  v_team integer;
begin
  if auth.uid() is null or v_person is null then
    raise exception 'Not signed in';
  end if;
  select tm.team_id into v_team from team_members tm where tm.id = p_team_member_id;
  perform public.save_team_leave(
    p_team_member_id, p_starts_on, p_ends_on, p_reason, v_person, auth.uid(),
    v_team is not null and (public.has_team_permission(v_team, 'attendance') or public.is_site_admin())
  );
end;
$$;

create or replace function public.end_team_leave(p_team_member_id integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
$$;

-- 3.
create function public.discord_set_leave(
  p_discord_id text,
  p_team_id integer,
  p_starts_on date,
  p_ends_on date,
  p_reason text
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_person integer;
  v_uid uuid;
  v_member integer;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  select id, auth_user_id into v_person, v_uid from people where discord_id = p_discord_id;
  if v_person is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  select tm.id into v_member from team_members tm
   where tm.person_id = v_person and tm.team_id = p_team_id and tm.archived_at is null;
  if v_member is null then
    raise exception 'You are not on this team''s roster.';
  end if;
  perform public.save_team_leave(v_member, p_starts_on, p_ends_on, p_reason, v_person, v_uid, false);
end;
$$;

comment on function public.discord_set_leave(text, integer, date, date, text) is
  'The raider''s own leave from Discord (#1985), by their Discord account: the same rules as set_team_leave(), the 7-day limit on the start included. The service role only (discord-interactions).';

revoke all on function public.discord_set_leave(text, integer, date, date, text) from public, anon, authenticated;
grant execute on function public.discord_set_leave(text, integer, date, date, text) to service_role;

create function public.discord_end_leave(p_discord_id text, p_team_id integer)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_person integer;
  v_uid uuid;
  v_member integer;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  select id, auth_user_id into v_person, v_uid from people where discord_id = p_discord_id;
  if v_person is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  select tm.id into v_member from team_members tm
   where tm.person_id = v_person and tm.team_id = p_team_id and tm.archived_at is null;
  if v_member is null then
    raise exception 'You are not on this team''s roster.';
  end if;
  perform public.stop_team_leave(v_member, v_person, v_uid, false);
end;
$$;

comment on function public.discord_end_leave(text, integer) is
  'Ends the raider''s own leave from Discord (#1985), by their Discord account, as end_team_leave() does. The service role only (discord-interactions).';

revoke all on function public.discord_end_leave(text, integer) from public, anon, authenticated;
grant execute on function public.discord_end_leave(text, integer) to service_role;

-- 4.
grant insert, update, delete on table public.team_leave to service_role;
