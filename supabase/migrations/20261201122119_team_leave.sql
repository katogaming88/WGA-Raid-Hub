-- #1860: a raider tells the team's officers they will be away for a while,
-- and attendance fills itself in (Kat, 2026-12-01).
--
-- No approval: leave starts as soon as it is saved. The raider sets, changes
-- or ends their own (starting at most 7 days back, Kat 2026-12-01); anyone
-- with the team's attendance permission, or a site admin, does the same for
-- anyone, with no limit. Extended Leave only: Medical Leave stays a valid status for
-- the old site until go-live, but nothing here writes it.
--
-- 1. attendance.source gains 'Leave', for a night leave filled in.
-- 2. team_leave: one row per membership, the raider's current or coming
--    leave. A reason is required. Read by the raider and whoever holds the
--    team's attendance permission (the same people who may change it) or is
--    a site admin; written only by the two functions below.
-- 3. set_team_leave(member, from, until, reason): saves it, fills the nights
--    in range that still read Absent?, or that an RSVP filled from Absent?,
--    the way the hourly refresh does (an officer-set night is never
--    touched), puts back any night it filled that is now out of range,
--    writes the audit log (straight in: write_audit_log() takes officers
--    only) and tells the officer channel.
-- 4. end_team_leave(member): ends it before today, or drops it if it has
--    not started, and puts back the nights after.
-- 5. discord_post_queue.action gains 'leave'.

-- 1.
alter table public.attendance drop constraint attendance_source_check;
alter table public.attendance add constraint attendance_source_check
  check (source in ('WCL', 'Officer', 'Auto (Bench)', 'WCL (Late?)', 'WCL (Absent?)', 'Calendar (RSVP)', 'Leave'));

-- 2.
create table public.team_leave (
  id integer generated always as identity primary key,
  team_id integer not null references public.teams(id) on delete cascade,
  team_member_id integer not null unique references public.team_members(id) on delete cascade,
  starts_on date not null,
  ends_on date,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  set_by integer references public.people(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

comment on table public.team_leave is
  'A raider''s current or coming leave on a team (#1860): Extended Leave from starts_on to ends_on (null: until it is ended), with the reason they gave. One row per membership. Raid nights in range fill in as Extended Leave. Written only by set_team_leave() and end_team_leave().';

alter table public.team_leave enable row level security;

-- The same people who may change it: the raider, the team's attendance
-- permission and site admins (fresh review, PR #1987).
create policy "Raider and attendance read team_leave" on public.team_leave
  for select to authenticated using (
    team_id = any ((select my_permission_team_ids('attendance'))::integer[])
    or (select public.is_site_admin())
    or exists (
      select 1 from public.team_members tm
       where tm.id = team_leave.team_member_id and tm.person_id = (select public.my_person_id())
    )
  );

create policy "Claude readers read team_leave" on public.team_leave
  for select to claude_readers using (true);

revoke all on table public.team_leave from public, anon, authenticated, service_role;
grant select on table public.team_leave to authenticated;
grant select on table public.team_leave to service_role;

-- 3.
create function public.set_team_leave(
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
$$;

comment on function public.set_team_leave(integer, date, date, text) is
  'Sets or changes a raider''s Extended Leave (#1860): the raider for themselves (starting at most 7 days back), or anyone with the team''s attendance permission or a site admin. Fills the nights in range that read Absent?, puts back the ones it filled that are now out of range, writes the audit log and tells the officer channel.';

revoke all on function public.set_team_leave(integer, date, date, text) from public, anon;
grant execute on function public.set_team_leave(integer, date, date, text) to authenticated;

-- 4.
create function public.end_team_leave(p_team_member_id integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
$$;

comment on function public.end_team_leave(integer) is
  'Ends a raider''s leave before today, or drops it if it has not started (#1860). The raider, anyone with the team''s attendance permission, or a site admin. Nights from today on that leave filled read Absent? again.';

revoke all on function public.end_team_leave(integer) from public, anon;
grant execute on function public.end_team_leave(integer) to authenticated;

-- 5.
alter table public.discord_post_queue drop constraint discord_post_queue_action_check;
alter table public.discord_post_queue add constraint discord_post_queue_action_check
  check (action in ('signup', 'addCharacter', 'selfreceived', 'bis', 'mplus', 'rsvp', 'mainswap', 'leave'));
