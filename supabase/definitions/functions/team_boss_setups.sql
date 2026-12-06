-- Function public.team_boss_setups: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_boss_setups(p_team_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_plan boolean;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (
    public.has_team_permission(p_team_id, 'edit_schedule')
    or exists (
      select 1 from players p
      where p.id = any (public.my_active_player_ids()) and p.team_id = p_team_id
    )
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  select t.team_plan into v_plan from teams t where t.id = p_team_id;
  if not coalesce(v_plan, false) then
    return jsonb_build_object('team_plan', false, 'setups', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'team_plan', true,
    'setups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'encounter_id', s.encounter_id, 'role', s.role, 'raiders', s.raiders, 'kills', s.kills
             ) order by s.encounter_id, s.role, s.raiders)
      from boss_setups s
    ), '[]'::jsonb)
  );
end;
$function$;
