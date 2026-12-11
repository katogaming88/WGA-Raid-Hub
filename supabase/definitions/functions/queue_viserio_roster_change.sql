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
  v_new_team integer;
  v_new_member integer;
  v_old_team integer;
  v_old_member integer;
  v_removed text[];
begin
  -- The Member before and after the change: a character (or a Name) moved
  -- from one Member to another changes both. new is null on a delete, old on
  -- an insert. players and names both carry team_id and team_member_id.
  if tg_table_name = 'team_members' then
    v_new_team := new.team_id; v_new_member := new.id;
    v_old_team := old.team_id; v_old_member := old.id;
    -- Removed outright: keep their characters for finding them in Viserio.
    -- This runs before the delete, while players still point at them.
    if tg_op = 'DELETE' then
      select array_agg(p.name_realm order by p.name_realm) into v_removed
        from players p where p.team_member_id = old.id;
    end if;
  else
    v_new_team := new.team_id; v_new_member := new.team_member_id;
    v_old_team := old.team_id; v_old_member := old.team_member_id;
  end if;
  insert into viserio_roster_queue as q (team_id, team_member_id, viserio_member_id, fetched_at, removed_characters)
  select distinct m.team_id, m.member_id, l.viserio_member_id, l.fetched_at, v_removed
    from (values (v_new_team, v_new_member), (v_old_team, v_old_member)) m(team_id, member_id)
    join team_viserio_keys k on k.team_id = m.team_id
    left join viserio_member_links l on l.team_id = m.team_id and l.team_member_id = m.member_id
   where m.member_id is not null
  on conflict (team_id, team_member_id) do update
    set queued_at = now(),
        viserio_member_id = coalesce(excluded.viserio_member_id, q.viserio_member_id),
        fetched_at = case when excluded.viserio_member_id is not null then excluded.fetched_at else q.fetched_at end,
        removed_characters = coalesce(excluded.removed_characters, q.removed_characters);
  -- A before-delete trigger must hand the row back, or the delete is skipped.
  return coalesce(new, old);
end;
$function$;
