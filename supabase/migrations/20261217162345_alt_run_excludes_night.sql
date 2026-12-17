-- #2169: marking a report as an alt run also leaves its night out of
-- attendance.
--
-- set_report_kind() (#1472) moved the lineup and the progression card but not
-- attendance, so a night the hourly refresh had already saved kept counting
-- and kept waiting under Needs a look. Triggers rather than a new body for
-- that function: its one write to team_raid_reports.kind_override is the
-- event.
--
-- excluded_for_alt tells this exclusion from one an officer made by hand, so
-- marking the report as the team's raid again brings back only its own.
-- Statuses are never touched.

alter table public.attendance
  add column excluded_for_alt boolean not null default false;

comment on column public.attendance.excluded_for_alt is
  'True where report_excluded was set because the night''s reports became alt runs (#2169); cleared by any other change to report_excluded.';

-- A row added to an excluded night (a status an officer sets, a raider a later
-- refresh adds) is excluded with it, here rather than in the refresh: its
-- upsert carried a flag read before the officer's last change. A night's first
-- rows are excluded if its reports are already all alt runs. And a hand change
-- to report_excluded takes the night out of the alt mark's care.
create function public.attendance_alt_exclusion()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_alt boolean;
begin
  if tg_op = 'INSERT' then
    -- A hand exclusion (false sorts first) wins over the alt mark's.
    select a.excluded_for_alt into v_alt from attendance a
     where a.team_id = new.team_id and a.raid_date = new.raid_date and a.report_excluded
     order by a.excluded_for_alt limit 1;
    if found then
      new.report_excluded := true;
      new.excluded_for_alt := v_alt;
    elsif not exists (select 1 from attendance a
                       where a.team_id = new.team_id and a.raid_date = new.raid_date)
          and exists (select 1 from team_raid_reports r
                       where r.team_id = new.team_id and r.raid_date = new.raid_date and r.kind_override = 'alt')
          and not exists (select 1 from team_raid_reports r
                           where r.team_id = new.team_id and r.raid_date = new.raid_date
                             and r.effective_kind = 'main') then
      new.report_excluded := true;
      new.excluded_for_alt := true;
    end if;
  elsif not new.report_excluded
        or (new.report_excluded is distinct from old.report_excluded
            and new.excluded_for_alt = old.excluded_for_alt) then
    new.excluded_for_alt := false;
  end if;
  return new;
end;
$$;

revoke all on function public.attendance_alt_exclusion() from public, anon;

create trigger attendance_alt_exclusion
  before insert or update on public.attendance
  for each row execute function public.attendance_alt_exclusion();

create function public.alt_report_attendance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if old.effective_kind = new.effective_kind then
      return null;
    end if;
  end if;

  -- A team raid report, marked back or newly synced, ends the alt exclusion.
  if new.effective_kind = 'main' then
    update attendance set report_excluded = false, excluded_for_alt = false
     where team_id = new.team_id and raid_date = new.raid_date and excluded_for_alt;
  -- A night with another report that is the team's raid stays counted, and a
  -- night already excluded by hand is left as the officer's. A report that
  -- arrives as an alt run excludes nothing by itself.
  elsif tg_op = 'UPDATE'
        and not exists (select 1 from team_raid_reports r
                         where r.team_id = new.team_id and r.raid_date = new.raid_date and r.effective_kind = 'main')
        and not exists (select 1 from attendance a
                         where a.team_id = new.team_id and a.raid_date = new.raid_date and a.report_excluded) then
    update attendance set report_excluded = true, excluded_for_alt = true
     where team_id = new.team_id and raid_date = new.raid_date;
  end if;
  return null;
end;
$$;

revoke all on function public.alt_report_attendance() from public, anon, authenticated;

create trigger alt_report_attendance
  after insert or update on public.team_raid_reports
  for each row execute function public.alt_report_attendance();

-- Nights an officer already marked as alt runs, before this existed. The
-- Attendance feature switch would silently drop these updates for a team that
-- has it off (#2021), and nothing repeats them.
alter table public.attendance disable trigger attendance_skip_when_off;

update public.attendance a
   set report_excluded = true, excluded_for_alt = true
 where exists (select 1 from public.team_raid_reports r
                where r.team_id = a.team_id and r.raid_date = a.raid_date and r.kind_override = 'alt')
   and not exists (select 1 from public.team_raid_reports r
                    where r.team_id = a.team_id and r.raid_date = a.raid_date and r.effective_kind = 'main')
   and not exists (select 1 from public.attendance x
                    where x.team_id = a.team_id and x.raid_date = a.raid_date and x.report_excluded);

alter table public.attendance enable trigger attendance_skip_when_off;
