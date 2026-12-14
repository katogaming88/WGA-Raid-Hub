-- Function public.answer_mplus_request: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.answer_mplus_request(p_group_id integer, p_player_id integer, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_leader integer;
  v_team_id integer;
  v_status text;
  v_starts_at timestamp with time zone;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.leader_player_id, g.team_id, g.starts_at into v_leader, v_team_id, v_starts_at from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not public.is_own_player(v_leader) then
    raise exception 'Not authorized';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status is distinct from 'requested' then
    raise exception 'There is no waiting request from this character.';
  end if;

  if p_accept is null then
    raise exception 'Accept or decline.';
  end if;
  if p_accept and v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;
  if p_accept
     and (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;
  -- A character archived since it asked is not taken in.
  if p_accept and not exists (
    select 1 from players p where p.id = p_player_id and p.team_id = v_team_id and p.archived_at is null
  ) then
    raise exception 'That character is archived or no longer on this team.';
  end if;

  update mplus_group_members
  set status = case when p_accept then 'member' else 'declined' end, updated_at = now()
  where group_id = p_group_id and player_id = p_player_id;
end;
$function$;
