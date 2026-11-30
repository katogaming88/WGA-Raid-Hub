-- Function public.add_mplus_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.add_mplus_member(p_group_id integer, p_player_id integer, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_leader integer;
  v_starts_at timestamp with time zone;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id, g.starts_at into v_team_id, v_leader, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not public.is_own_player(v_leader) then
    raise exception 'Not authorized';
  end if;

  if not exists (
    select 1 from players p where p.id = p_player_id and p.team_id = v_team_id and p.archived_at is null
  ) then
    raise exception 'That character is not on this team.';
  end if;
  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status = 'member' then
    raise exception 'This character is already in the group.';
  end if;
  if (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;

  insert into mplus_group_members (group_id, player_id, role, status)
  values (p_group_id, p_player_id, p_role, 'member')
  on conflict (group_id, player_id)
  do update set role = excluded.role, status = 'member', updated_at = now();
end;
$function$;
