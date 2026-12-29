-- Function public.guild_public_name: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): anon, authenticated

CREATE OR REPLACE FUNCTION public.guild_public_name(p_guild_key text)
 RETURNS TABLE(guild_key text, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select g.url_key, g.name
    from resolve_address(p_guild_key) a
    join guilds g on g.id = a.guild_id;
$function$;
