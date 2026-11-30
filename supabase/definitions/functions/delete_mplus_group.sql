-- Function public.delete_mplus_group: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.delete_mplus_group(p_group_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_leader integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id into v_team_id, v_leader
  from mplus_groups g where g.id = p_group_id for update;
  if v_team_id is null
     or not (public.is_own_player(v_leader)
             or public.has_team_permission(v_team_id, 'edit_schedule')
             or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  delete from mplus_groups where id = p_group_id;
end;
$function$;
