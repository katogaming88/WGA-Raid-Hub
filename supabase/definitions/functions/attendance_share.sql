-- Function public.attendance_share: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): public

CREATE OR REPLACE FUNCTION public.attendance_share(p_team_id integer, p_status text, p_raid_date date)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select s.share
    from public.team_attendance_shares s
   where s.team_id = p_team_id
     and s.status = p_status
     and (coalesce((select ts.config ->> 'attendanceShares' from public.team_settings ts
                     where ts.team_id = p_team_id), 'recount') = 'recount'
          or s.effective_from <= p_raid_date)
   order by s.effective_from desc
   limit 1;
$function$;
