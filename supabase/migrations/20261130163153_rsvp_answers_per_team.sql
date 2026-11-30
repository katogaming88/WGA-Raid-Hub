-- #1932: a team picks which RSVP answers its raiders can use (Phoenix: no
-- Tentative). The plain yes and no (Present or Attending, and Absent) cannot
-- be turned off, so a raider can always say whether they are coming.
--
-- The switch is team_settings.config -> 'rsvpOff', a list of the answers
-- turned off. A team that never saves one has none off, so nothing changes
-- for any team until an officer unticks an answer.
--
-- 1. rsvp_answer_off(team, answer): whether that answer is turned off.
-- 2. set_team_rsvp_off(team, answers): saves the list, saved the way
--    set_team_attendance_tentative() saves its choice (promote_assistants,
--    or a site admin).
-- 3. set_own_rsvp(), discord_set_rsvp() and officer_set_rsvp() refuse an
--    answer that is turned off. Clearing an answer is always allowed, and an
--    RSVP already saved with a turned-off answer keeps it: nothing here
--    rewrites raid_rsvps.

-- 1.
create or replace function public.rsvp_answer_off(p_team_id integer, p_status text)
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce(
    (select (ts.config -> 'rsvpOff') ? p_status from public.team_settings ts where ts.team_id = p_team_id),
    false
  );
$$;

comment on function public.rsvp_answer_off(integer, text) is
  'Whether a team has turned an RSVP answer off (#1932): the answer is in team_settings.config.rsvpOff. Not SECURITY DEFINER: team_settings is public to read, so it grants no access of its own.';

revoke all on function public.rsvp_answer_off(integer, text) from public, anon;
grant execute on function public.rsvp_answer_off(integer, text) to authenticated, service_role;

-- 2.
create or replace function public.set_team_rsvp_off(p_team_id integer, p_off text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_off jsonb;
  v_config jsonb;
begin
  if not (
    public.has_team_permission(p_team_id, 'promote_assistants')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if exists (
    select 1 from unnest(coalesce(p_off, '{}'::text[])) a
    where a is null or a not in ('Late', 'Leaving Early', 'Tentative')
  ) then
    raise exception 'Only Late, Leaving Early and Tentative can be turned off.';
  end if;

  select coalesce(jsonb_agg(d.a order by d.a), '[]'::jsonb) into v_off
  from (select distinct a from unnest(coalesce(p_off, '{}'::text[])) a) d;

  update public.team_settings
  set config = config || jsonb_build_object('rsvpOff', v_off)
  where team_id = p_team_id
  returning config into v_config;

  if not found then
    raise exception 'Not authorized';
  end if;

  perform public.write_audit_log(p_team_id, 'RSVP Answers Saved', 'team_settings', null, v_off);

  return v_config;
end;
$$;

comment on function public.set_team_rsvp_off(integer, text[]) is
  'Saves which RSVP answers a team has turned off (#1932): any of Late, Leaving Early and Tentative. team_settings.config.rsvpOff. Present, Attending and Absent cannot be turned off.';

revoke all on function public.set_team_rsvp_off(integer, text[]) from public, anon;
grant execute on function public.set_team_rsvp_off(integer, text[]) to authenticated;

-- 3. The three writes, each as it was with one new check after the status check.
create or replace function public.set_own_rsvp(p_team_id integer, p_raid_date date, p_status text, p_note text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_player_id integer;
  v_is_bench boolean;
  v_is_optional boolean;
  v_name_realm text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select p.id, p.is_bench, p.name_realm into v_player_id, v_is_bench, v_name_realm
  from players p
  join team_members tm on tm.id = p.team_member_id
  where tm.person_id = public.my_person_id()
    and tm.archived_at is null
    and p.team_id = p_team_id
    and p.archived_at is null;

  if v_player_id is null then
    raise exception 'No active roster character found for this team.';
  end if;

  v_is_optional := is_optional_raid_night(p_team_id, p_raid_date);

  if v_is_bench and not v_is_optional then
    raise exception 'Bench players cannot set an RSVP status.';
  end if;

  if p_status is null then
    delete from raid_rsvps where team_id = p_team_id and player_id = v_player_id and raid_date = p_raid_date;
    return;
  end if;

  if p_status not in ('Attending', 'Late', 'Leaving Early', 'Tentative', 'Absent') then
    raise exception 'Invalid RSVP status: %', p_status;
  end if;

  if public.rsvp_answer_off(p_team_id, p_status) then
    raise exception 'Your team has turned off the % answer.', p_status;
  end if;

  if p_status = 'Attending' and not v_is_optional then
    raise exception 'Attending is only valid on an optional raid night.';
  end if;

  insert into raid_rsvps (team_id, player_id, raid_date, status, note)
  values (p_team_id, v_player_id, p_raid_date, p_status, p_note)
  on conflict (team_id, player_id, raid_date)
  do update set status = excluded.status, note = excluded.note, updated_at = now();

  perform queue_discord_post(p_team_id, 'rsvp_changes', 'rsvp', jsonb_build_object(
    'charName', v_name_realm, 'raidDate', p_raid_date::text, 'status', p_status, 'note', p_note));
end;
$function$;

create or replace function public.discord_set_rsvp(
  p_discord_id text,
  p_team_id integer,
  p_raid_date date,
  p_status text,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_person_id integer;
  v_player_id integer;
  v_is_bench boolean;
  v_is_optional boolean;
  v_name_realm text;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;

  select id into v_person_id from people where discord_id = p_discord_id;
  if v_person_id is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;

  select p.id, p.is_bench, p.name_realm into v_player_id, v_is_bench, v_name_realm
  from players p
  join team_members tm on tm.id = p.team_member_id
  where tm.person_id = v_person_id
    and tm.archived_at is null
    and p.team_id = p_team_id
    and p.archived_at is null;

  if v_player_id is null then
    raise exception 'No active roster character found for this team.';
  end if;

  v_is_optional := is_optional_raid_night(p_team_id, p_raid_date);

  if v_is_bench and not v_is_optional then
    raise exception 'Bench players cannot set an RSVP status.';
  end if;

  if p_status is null then
    delete from raid_rsvps where team_id = p_team_id and player_id = v_player_id and raid_date = p_raid_date;
    return;
  end if;

  if p_status not in ('Attending', 'Late', 'Leaving Early', 'Tentative', 'Absent') then
    raise exception 'Invalid RSVP status: %', p_status;
  end if;

  if public.rsvp_answer_off(p_team_id, p_status) then
    raise exception 'Your team has turned off the % answer.', p_status;
  end if;

  if p_status = 'Attending' and not v_is_optional then
    raise exception 'Attending is only valid on an optional raid night.';
  end if;

  -- The site asks for a note on every answer but Attending; here the pop-up
  -- does, and a note of only spaces is no note (CodeRabbit on #1758).
  if p_status <> 'Attending' and nullif(btrim(p_note), '') is null then
    raise exception 'A note is required so officers know why.';
  end if;

  insert into raid_rsvps (team_id, player_id, raid_date, status, note)
  values (p_team_id, v_player_id, p_raid_date, p_status, p_note)
  on conflict (team_id, player_id, raid_date)
  do update set status = excluded.status, note = excluded.note, updated_at = now();

  perform queue_discord_post(p_team_id, 'rsvp_changes', 'rsvp', jsonb_build_object(
    'charName', v_name_realm, 'raidDate', p_raid_date::text, 'status', p_status, 'note', p_note));
end;
$$;

create or replace function public.officer_set_rsvp(p_team_id integer, p_player_id integer, p_raid_date date, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  if not (
    public.has_team_permission(p_team_id, 'attendance')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if p_status is not null and p_status not in ('Attending', 'Late', 'Leaving Early', 'Tentative', 'Absent') then
    raise exception 'Invalid RSVP status: %', p_status;
  end if;

  if p_status is not null and public.rsvp_answer_off(p_team_id, p_status) then
    raise exception 'This team has turned off the % answer.', p_status;
  end if;

  if p_status = 'Attending' and not public.is_optional_raid_night(p_team_id, p_raid_date) then
    raise exception 'Attending is only valid on an optional raid night.';
  end if;

  if p_status is not null and coalesce(trim(p_note), '') = '' then
    raise exception 'A note is required so the raider knows why this was changed.';
  end if;

  if p_status is null then
    delete from raid_rsvps where team_id = p_team_id and player_id = p_player_id and raid_date = p_raid_date;
  else
    insert into raid_rsvps (team_id, player_id, raid_date, status, note)
    values (p_team_id, p_player_id, p_raid_date, p_status, p_note)
    on conflict (team_id, player_id, raid_date)
    do update set status = excluded.status, note = excluded.note, updated_at = now();
  end if;

  perform public.write_audit_log(
    p_team_id,
    'Officer Set RSVP',
    'raid_rsvps',
    p_player_id,
    jsonb_build_object('raid_date', p_raid_date, 'status', p_status, 'note', p_note)
  );
end;
$function$;
