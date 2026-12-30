-- Function public.set_guild_team_order: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_guild_team_order(p_guild_id integer, p_team_ids integer[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_was integer[];
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'rename_archive_teams') then
    raise exception 'Not authorized';
  end if;

  -- Locked, so two saves run one after the other. Not a full lock, which would
  -- hold up every write that points at the guild; a team added meanwhile has no
  -- place yet, so it goes last.
  perform 1 from guilds g where g.id = p_guild_id for no key update;

  select array_agg(t.id order by t.sort_order nulls last, t.id) into v_was
    from teams t where t.guild_id = p_guild_id;

  if (select array_agg(x order by x) from unnest(p_team_ids) as x)
     is distinct from (select array_agg(x order by x) from unnest(v_was) as x) then
    raise exception 'The guild''s teams changed since you opened this page. Reload and try again.';
  end if;
  -- No change, no write and no audit line.
  if p_team_ids is not distinct from v_was then
    return;
  end if;

  update teams t
     set sort_order = o.ord
    from unnest(p_team_ids) with ordinality as o(team_id, ord)
   where t.id = o.team_id and t.guild_id = p_guild_id;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, v_uid, 'Team Order Changed', 'guilds', p_guild_id,
          jsonb_build_object('order', to_jsonb(p_team_ids), 'was', to_jsonb(v_was)));
end;
$function$;
