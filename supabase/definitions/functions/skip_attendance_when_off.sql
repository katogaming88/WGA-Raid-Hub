-- Function public.skip_attendance_when_off: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.skip_attendance_when_off()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from public.teams t where t.id = new.team_id and not t.attendance_and_loot) then
    return null;
  end if;
  return new;
end;
$function$;
