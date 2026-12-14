-- Function public.viserio_queue_team: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_queue_team(p_team_id integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into viserio_roster_queue (team_id, team_member_id)
  select m.team_id, m.id
    from team_members m
    join team_viserio_keys k on k.team_id = m.team_id
   where m.team_id = p_team_id and m.archived_at is null
  on conflict (team_id, team_member_id) do update set queued_at = now();
$function$;
