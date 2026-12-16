-- Function public.guild_discord_settings: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.guild_discord_settings(p_guild_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_guild_permission(p_guild_id, 'edit_boe_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  return jsonb_build_object(
    'posts', coalesce((
      select jsonb_agg(jsonb_build_object('kind', p.kind, 'server_id', p.server_id, 'channel_id', p.channel_id)
                       order by p.kind)
        from guild_discord_posts p
       where p.guild_id = p_guild_id), '[]'::jsonb),
    'server_ids', coalesce((
      select jsonb_agg(s.guild_id order by s.first_team)
        from (select c.guild_id, min(t.id) as first_team
                from team_discord_config c
                join teams t on t.id = c.team_id
               where t.guild_id = p_guild_id and t.archived_at is null
               group by c.guild_id) s), '[]'::jsonb)
  );
end;
$function$;
