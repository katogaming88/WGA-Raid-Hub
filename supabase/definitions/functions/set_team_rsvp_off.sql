-- Function public.set_team_rsvp_off: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_team_rsvp_off(p_team_id integer, p_off text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_off jsonb;
  v_config jsonb;
begin
  if not (
    public.has_team_permission(p_team_id, 'promote_assistants')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if exists (
    select 1 from unnest(coalesce(p_off, '{}'::text[])) a
    where a is null or a not in ('Late', 'Leaving Early', 'Tentative')
  ) then
    raise exception 'Only Late, Leaving Early and Tentative can be turned off.';
  end if;

  select coalesce(jsonb_agg(d.a order by d.a), '[]'::jsonb) into v_off
  from (select distinct a from unnest(coalesce(p_off, '{}'::text[])) a) d;

  update public.team_settings
  set config = config || jsonb_build_object('rsvpOff', v_off)
  where team_id = p_team_id
  returning config into v_config;

  if not found then
    raise exception 'Not authorized';
  end if;

  perform public.write_audit_log(p_team_id, 'RSVP Answers Saved', 'team_settings', null, v_off);

  return v_config;
end;
$function$;
