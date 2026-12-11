-- Function public.team_viserio_settings: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_viserio_settings(p_team_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_key team_viserio_keys%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_viserio_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  select * into v_key from team_viserio_keys k where k.team_id = p_team_id;
  if not found then
    return jsonb_build_object('connected', false);
  end if;

  return jsonb_build_object(
    'connected', true,
    'key_hint', v_key.key_hint,
    'group_name', v_key.group_name,
    'added_at', v_key.added_at,
    'last_sent_at', v_key.last_sent_at,
    'last_error', v_key.last_error,
    'last_error_at', v_key.last_error_at,
    'lineup_setups', v_key.lineup_setups,
    'waiting', (select count(*) from viserio_roster_queue q where q.team_id = p_team_id),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'team_member_id', m.id,
               'name', team_member_name(p_team_id, m.id),
               'viserio_member_id', l.viserio_member_id,
               'viserio_name', l.viserio_name,
               'matched_by', l.matched_by
             ) order by team_member_name(p_team_id, m.id))
        from team_members m
        left join viserio_member_links l on l.team_id = p_team_id and l.team_member_id = m.id
       where m.team_id = p_team_id and m.archived_at is null
    ), '[]'::jsonb)
  );
end;
$function$;
