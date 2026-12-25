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
  v_starts_at timestamp with time zone;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id, g.starts_at into v_team_id, v_leader, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  if v_team_id is null
     or not (public.is_own_player(v_leader)
             or public.has_team_permission(v_team_id, 'edit_schedule')
             or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Someone other than the leader deleting it, an officer or a site admin, is
  -- recorded with who did it (an officer's write).
  if not public.is_own_player(v_leader) then
    perform public.write_audit_log(
      v_team_id,
      'M+ Group Deleted',
      'mplus_groups',
      p_group_id,
      jsonb_build_object('starts_at', v_starts_at, 'leader_player_id', v_leader)
    );
  end if;

  -- Its post, if the bot has not made it yet (quiet hours can hold one).
  update discord_post_queue
  set status = 'skipped', last_error = 'The group was deleted'
  where team_id = v_team_id and action = 'mplusGroup' and status = 'queued'
    and (payload->>'groupId')::integer = p_group_id;

  delete from mplus_groups where id = p_group_id;
end;
$function$;
