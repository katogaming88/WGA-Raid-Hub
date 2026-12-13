-- Function public.set_guild_boe_sales: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_guild_boe_sales(p_guild_id integer, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_was boolean;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'edit_boe_settings') then
    raise exception 'Not authorized';
  end if;
  if p_on is null then
    raise exception 'Say whether the guild uses BoE sales';
  end if;
  -- Locked, so two saves at once write one audit line, not two.
  select g.boe_sales into v_was from public.guilds g where g.id = p_guild_id for update;
  if v_was is null then
    raise exception 'Not authorized';
  end if;
  if p_on = v_was then
    return;
  end if;

  update public.guilds set boe_sales = p_on where id = p_guild_id;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, v_uid, case when p_on then 'BoE Sales On' else 'BoE Sales Off' end, 'guilds', p_guild_id, null);
end;
$function$;
