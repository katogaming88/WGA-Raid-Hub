-- Function public.attendance_alt_exclusion: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.attendance_alt_exclusion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$;
