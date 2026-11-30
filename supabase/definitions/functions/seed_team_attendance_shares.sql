-- Function public.seed_team_attendance_shares: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.seed_team_attendance_shares()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.team_attendance_shares (team_id, effective_from, status, share)
  select new.id, date '2000-01-01', s.status, s.share
    from (values ('Present', 1.0), ('Bench', 1.0), ('Medical Leave', 1.0), ('Extended Leave', 1.0),
                 ('Excused', 0.8), ('Late (with notice)', 0.9), ('Late (no notice)', 0.5), ('No Show', 0.0))
         as s (status, share);
  return new;
end;
$function$;
