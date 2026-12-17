-- Function public.set_guild_discord_post: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_guild_discord_post(p_guild_id integer, p_kind text, p_server_id text, p_channel_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_old text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not (has_guild_permission(p_guild_id, 'edit_boe_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_kind is null or p_kind not in ('boe_found', 'boe_sold') then
    raise exception 'That is not a kind of post';
  end if;
  -- Locked, so two saves at once each log the change they made. No key update,
  -- so adding a team to the guild meanwhile doesn't wait.
  perform 1 from guilds g where g.id = p_guild_id for no key update;
  if not found then
    raise exception 'There is no such guild';
  end if;

  select p.channel_id into v_old from guild_discord_posts p where p.guild_id = p_guild_id and p.kind = p_kind;

  if p_channel_id is null then
    delete from guild_discord_posts p where p.guild_id = p_guild_id and p.kind = p_kind;
  else
    if p_channel_id !~ '^[0-9]{17,20}$' then
      raise exception 'That is not a Discord channel id';
    end if;
    -- Only a server one of the guild's own teams posts in, so a guild can't
    -- aim its posts at another guild's Discord.
    if not exists (select 1 from team_discord_config c
                     join teams t on t.id = c.team_id
                    where t.guild_id = p_guild_id and t.archived_at is null and c.guild_id = p_server_id) then
      raise exception 'Pick a channel in a Discord server one of your teams uses';
    end if;
    insert into guild_discord_posts (guild_id, kind, server_id, channel_id)
    values (p_guild_id, p_kind, p_server_id, p_channel_id)
    on conflict (guild_id, kind) do update
      set server_id = excluded.server_id, channel_id = excluded.channel_id, updated_at = now();
  end if;

  if v_old is distinct from p_channel_id then
    insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
    values (null, v_uid, 'Guild Discord Post Set', 'guilds', p_guild_id,
            jsonb_build_object('kind', p_kind, 'from', v_old, 'to', p_channel_id));
  end if;
end;
$function$;
