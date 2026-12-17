-- Function public.attendance_alt_exclusion: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.attendance_alt_exclusion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from attendance a
                where a.team_id = new.team_id and a.raid_date = new.raid_date and a.excluded_for_alt) then
      new.report_excluded := true;
      new.excluded_for_alt := true;
    end if;
  elsif new.report_excluded is distinct from old.report_excluded
        and new.excluded_for_alt = old.excluded_for_alt then
    new.excluded_for_alt := false;
  end if;
  return new;
end;
$function$;
