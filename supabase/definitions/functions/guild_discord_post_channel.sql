-- Function public.guild_discord_post_channel: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.guild_discord_post_channel(p_guild_id integer, p_kind text)
 RETURNS TABLE(server_id text, channel_id text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select p.server_id, p.channel_id
    from guild_discord_posts p
   where p.guild_id = p_guild_id and p.kind = p_kind
     and exists (select 1 from team_discord_config c
                   join teams t on t.id = c.team_id
                  where t.guild_id = p.guild_id and t.archived_at is null and c.guild_id = p.server_id);
$function$;
