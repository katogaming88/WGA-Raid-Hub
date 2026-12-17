-- Function public.alt_report_attendance: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.alt_report_attendance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
