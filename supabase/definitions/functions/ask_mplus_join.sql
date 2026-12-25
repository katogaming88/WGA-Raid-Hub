-- Function public.ask_mplus_join: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.ask_mplus_join(p_person_id integer, p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_starts_at timestamp with time zone;
  v_player_team integer;
  v_status text;
begin
  select g.team_id, g.starts_at into v_team_id, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  select p.team_id into v_player_team
  from players p where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or v_player_team is distinct from v_team_id
     or not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if exists (
    select 1 from team_settings ts
    where ts.team_id = v_team_id and ts.config->'features'->>'mplus' = 'false'
  ) then
    raise exception 'This team has M+ turned off.';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if p_remind_minutes is not null and p_remind_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;
  if (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status in ('requested', 'member') then
    raise exception 'This character is already in the group or has asked.';
  end if;

  insert into mplus_group_members (group_id, player_id, role, status, remind_minutes)
  values (p_group_id, p_player_id, p_role, 'requested', p_remind_minutes)
  on conflict (group_id, player_id)
  do update set role = excluded.role, status = 'requested',
                remind_minutes = excluded.remind_minutes, reminded_at = null, updated_at = now();
end;
$function$;
