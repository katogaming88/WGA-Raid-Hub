-- Function public.queue_viserio_roster_change: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.queue_viserio_roster_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team integer;
  v_member integer;
  v_viserio text;
begin
  if tg_table_name = 'team_members' then
    v_team := coalesce(new.team_id, old.team_id);
    v_member := coalesce(new.id, old.id);
  else
    v_team := coalesce(new.team_id, old.team_id);
    v_member := coalesce(new.team_member_id, old.team_member_id);
  end if;
  if v_member is null or not exists (select 1 from team_viserio_keys k where k.team_id = v_team) then
    return coalesce(new, old);
  end if;
  select l.viserio_member_id into v_viserio
    from viserio_member_links l where l.team_id = v_team and l.team_member_id = v_member;
  insert into viserio_roster_queue (team_id, team_member_id, viserio_member_id)
  values (v_team, v_member, v_viserio)
  on conflict (team_id, team_member_id) do update
    set queued_at = now(),
        viserio_member_id = coalesce(excluded.viserio_member_id, viserio_roster_queue.viserio_member_id);
  -- A before-delete trigger must hand the row back, or the delete is skipped.
  return coalesce(new, old);
end;
$function$;
