-- Function public.remove_mplus_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.remove_mplus_member(p_group_id integer, p_player_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_leader integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.leader_player_id into v_leader from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not (public.is_own_player(v_leader) or public.is_own_player(p_player_id)) then
    raise exception 'Not authorized';
  end if;
  if p_player_id = v_leader then
    raise exception 'The leader cannot leave their own group; delete it instead.';
  end if;

  delete from mplus_group_members where group_id = p_group_id and player_id = p_player_id;
  if not found then
    raise exception 'This character is not in the group.';
  end if;
end;
$function$;
