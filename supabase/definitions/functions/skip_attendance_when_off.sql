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
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'player_id') = (to_jsonb(old) - 'player_id') then
    return new;
  end if;
  if exists (
    select 1 from public.team_settings s
     where s.team_id = new.team_id and s.config -> 'features' -> 'attendance' = 'false'::jsonb
  ) then
    return null;
  end if;
  return new;
end;
$function$;
