-- Function public.set_viserio_lineup_setups: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_viserio_lineup_setups(p_team_id integer, p_setups text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_viserio_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_setups is null or p_setups not in ('night', 'difficulty') then
    raise exception 'Pick one setup per night or one per difficulty.';
  end if;

  update team_viserio_keys set lineup_setups = p_setups where team_id = p_team_id;
  if not found then
    raise exception 'Add the team''s Viserio key first.';
  end if;

  perform write_audit_log(p_team_id, 'Viserio Lineup Setups Changed', null, null,
                          jsonb_build_object('lineup_setups', p_setups));
end;
$function$;
