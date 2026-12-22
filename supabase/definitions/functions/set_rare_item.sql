-- Function public.set_rare_item: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_rare_item(p_team_id integer, p_season text, p_item_id integer, p_rare boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_item_name text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (public.has_team_permission(p_team_id, 'manage_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  if not exists (select 1 from public.teams where id = p_team_id) then
    raise exception 'That team is not in the team list. Reload the page.';
  end if;
  select name into v_item_name from public.items where id = p_item_id;
  if not found then
    raise exception 'That item is not in the item list. Reload the page.';
  end if;
  if not exists (select 1 from public.seasons where code = p_season) then
    raise exception 'That season is not in the season list. Reload the page.';
  end if;

  if p_rare is null then
    delete from public.team_rare_items
     where team_id = p_team_id and season = p_season and item_id = p_item_id;
    if not found then
      return;
    end if;
  else
    insert into public.team_rare_items (team_id, season, item_id, rare, set_by, set_at)
    values (p_team_id, p_season, p_item_id, p_rare, public.my_person_id(), now())
    on conflict (team_id, season, item_id) do update
      set rare = excluded.rare, set_by = excluded.set_by, set_at = excluded.set_at;
  end if;

  perform public.write_audit_log(
    p_team_id,
    'Rare Item Set',
    'items',
    p_item_id,
    jsonb_build_object('item', v_item_name, 'season', p_season, 'rare', p_rare)
  );
end $function$;
