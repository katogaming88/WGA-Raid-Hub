-- Function public.admin_set_team_plan: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.admin_set_team_plan(p_team_id integer, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_was boolean;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;
  if p_on is null then
    raise exception 'Say whether the team is on the team plan.';
  end if;
  -- Locked, so two site admins at once write one audit line, not two.
  select t.team_plan into v_was from teams t where t.id = p_team_id for update;
  if v_was is null then
    raise exception 'There is no such team.';
  end if;
  -- No change, no write and no audit line.
  if v_was = p_on then
    return;
  end if;

  update teams set team_plan = p_on where id = p_team_id;

  perform public.write_audit_log(
    p_team_id,
    case when p_on then 'Team Plan On' else 'Team Plan Off' end,
    'teams',
    p_team_id,
    null
  );
end;
$function$;
