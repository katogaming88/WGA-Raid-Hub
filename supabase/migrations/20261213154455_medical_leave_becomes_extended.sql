-- #1986: at the switch, Medical Leave becomes Extended Leave. The two count
-- the same on every team, and the new app offers only Extended Leave (#1860),
-- so nobody's attendance changes.
--
--   * Every attendance night marked Medical Leave becomes Extended Leave.
--   * Every saved share for Medical Leave goes, so an older set reads
--     without it, and both status checks refuse it.
--   * set_team_attendance_shares() asks for seven marks, not eight, and a new
--     team is seeded with seven.
--
-- Merged before the switch (Kat, 2026-12-13): the current site still offers
-- Medical Leave and is left as it is; saving it there is refused.

begin;

lock table public.attendance, public.team_attendance_shares in share row exclusive mode;

-- Off for this rewrite only: it drops writes for a team with attendance
-- turned off, which would leave that team's old nights in place.
alter table public.attendance disable trigger attendance_skip_when_off;
update public.attendance set status = 'Extended Leave' where status = 'Medical Leave';
alter table public.attendance enable trigger attendance_skip_when_off;

delete from public.team_attendance_shares where status = 'Medical Leave';

alter table public.attendance drop constraint attendance_status_check;
alter table public.attendance add constraint attendance_status_check
  check (status = any (array['Present', 'Bench', 'Excused', 'Extended Leave', 'Late (with notice)',
                             'Late (no notice)', 'No Show', 'Not on Roster']));
alter table public.team_attendance_shares drop constraint team_attendance_shares_status_check;
alter table public.team_attendance_shares add constraint team_attendance_shares_status_check
  check (status = any (array['Present', 'Bench', 'Extended Leave', 'Excused', 'Late (with notice)',
                             'Late (no notice)', 'No Show']));

CREATE OR REPLACE FUNCTION public.set_team_attendance_shares(p_team_id integer, p_shares jsonb, p_mode text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_today date := (now() at time zone 'America/New_York')::date;
  v_status text;
  v_old_mode text;
  v_newest date;
begin
  if not (
    public.has_team_permission(p_team_id, 'promote_assistants')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if p_mode is null or p_mode not in ('recount', 'from_change') then
    raise exception 'A change either recounts the season or applies from the change on';
  end if;

  if p_shares is null or jsonb_typeof(p_shares) <> 'object' then
    raise exception 'Give a percentage for every mark';
  end if;
  foreach v_status in array array['Present', 'Bench', 'Extended Leave', 'Excused',
                                  'Late (with notice)', 'Late (no notice)', 'No Show'] loop
    if coalesce(jsonb_typeof(p_shares -> v_status), 'missing') <> 'number'
       or (p_shares ->> v_status)::numeric not between 0 and 1 then
      raise exception '% needs a percentage from 0%% to 100%%', v_status;
    end if;
  end loop;
  if (select count(*) from jsonb_object_keys(p_shares)) <> 7 then
    raise exception 'Only the seven marks have a percentage';
  end if;

  -- Locked, so two saves for one team run one after the other.
  select coalesce(config ->> 'attendanceShares', 'recount') into v_old_mode
    from public.team_settings where team_id = p_team_id
    for update;
  if not found then
    raise exception 'Not authorized';
  end if;

  -- Switching from recount to from_change moves no night (Kat, 2026-11-30,
  -- on the review): under recount every night already counts by the newest
  -- set, so that set becomes the one in force for every night so far, and
  -- the older sets go. Only a change saved from here on applies from its date.
  if v_old_mode = 'recount' and p_mode = 'from_change' then
    select max(effective_from) into v_newest
      from public.team_attendance_shares where team_id = p_team_id;
    delete from public.team_attendance_shares
     where team_id = p_team_id and effective_from <> v_newest;
    update public.team_attendance_shares
       set effective_from = date '2000-01-01'
     where team_id = p_team_id;
  end if;

  update public.team_settings
     set config = config || jsonb_build_object('attendanceShares', p_mode)
   where team_id = p_team_id;

  -- A change counts from today, today's raid included (Kat, 2026-11-30).
  delete from public.team_attendance_shares where team_id = p_team_id and effective_from = v_today;
  insert into public.team_attendance_shares (team_id, effective_from, status, share)
  select p_team_id, v_today, k, round((p_shares ->> k)::numeric, 3)
    from jsonb_object_keys(p_shares) as k;

  perform public.write_audit_log(
    p_team_id, 'Attendance Shares Saved', 'team_settings', null,
    jsonb_build_object('shares', p_shares, 'mode', p_mode)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.seed_team_attendance_shares()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.team_attendance_shares (team_id, effective_from, status, share)
  select new.id, date '2000-01-01', s.status, s.share
    from (values ('Present', 1.0), ('Bench', 1.0), ('Extended Leave', 1.0),
                 ('Excused', 0.8), ('Late (with notice)', 0.9), ('Late (no notice)', 0.5), ('No Show', 0.0))
         as s (status, share);
  return new;
end;
$function$;

commit;
