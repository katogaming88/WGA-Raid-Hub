-- #2328: the public apply pages name the guild ("Join We Go Again").
--
-- Those pages are open to anyone, and the guilds table closes to signed-out
-- visitors at go-live (#1699), so the name comes from a function that gives
-- the name and nothing else. Without it the pages can't say whose teams they
-- list, or tell a wrong guild address from a guild with no teams listed.

-- The guild an address names, with its current key, or no row when there is
-- none. resolve_address() does the lookup, so capitals and a retired key
-- still reach the guild.
create function public.guild_public_name(p_guild_key text)
returns table (guild_key text, name text)
language sql
stable
security definer
set search_path = public
as $$
  select g.url_key, g.name
    from resolve_address(p_guild_key) a
    join guilds g on g.id = a.guild_id;
$$;

comment on function public.guild_public_name(text) is
  'The guild an apply page''s address names (#2328): its current key and its name, or no row when no guild has that key. Capitals and a retired key work. For anyone, signed out included.';

revoke all on function public.guild_public_name(text) from public;
grant execute on function public.guild_public_name(text) to anon, authenticated;
