-- Function public.mark_not_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.mark_not_welcome_back(p_team_id integer, p_team_member_id integer, p_why_not text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_role text;
  v_rank text;
  v_archived_at timestamptz;
begin
  if not (public.has_team_permission(p_team_id, 'edit_roster') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Locked, as archive_team_member() and restore_team_member() lock it, so a
  -- restore cannot land between this check and the mark.
  select team_id, role, rank, archived_at into v_team_id, v_role, v_rank, v_archived_at
    from public.team_members where id = p_team_member_id
    for update;
  if v_team_id is null or v_team_id <> p_team_id then
    raise exception 'That membership is not on this team';
  end if;
  if v_archived_at is null then
    raise exception 'They are still on the team. Archive them to answer Welcome back?';
  end if;

  if v_role = 'team_leader' and not public.is_site_admin() then
    raise exception 'Only a site admin can mark the team leader';
  end if;
  if v_role = 'officer'
     and not (p_team_id = any (public.my_leader_team_ids()) or public.is_site_admin()) then
    raise exception 'Only the team leader or a site admin can mark an officer';
  end if;
  if v_rank = 'assistant'
     and not (public.has_team_permission(p_team_id, 'promote_assistants')
              or public.is_site_admin()) then
    raise exception 'Only someone who can promote Assistants can mark one';
  end if;

  perform public.record_not_welcome_back(p_team_id, p_team_member_id, p_why_not);
end;
$function$;
