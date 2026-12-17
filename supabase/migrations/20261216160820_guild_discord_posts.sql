-- #1087, #1695: where a guild's BoE posts go. The BoE Found and BoE Sold
-- channels were webhook URLs among the Edge Function secrets, one pair for the
-- whole site, so only someone with the Supabase dashboard could move them and
-- every guild's finds landed in We Go Again's Discord. Each guild now picks its
-- own, on Guild settings, and the bot posts there.
--
-- A row per kind, the guild's team_discord_posts. No row means that post is off.
create table public.guild_discord_posts (
  guild_id integer not null references public.guilds(id) on delete cascade,
  kind text not null
    constraint guild_discord_posts_kind check (kind in ('boe_found', 'boe_sold')),
  server_id text not null
    constraint guild_discord_posts_server_id check (server_id ~ '^[0-9]{17,20}$'),
  channel_id text not null
    constraint guild_discord_posts_channel_id check (channel_id ~ '^[0-9]{17,20}$'),
  updated_at timestamp with time zone not null default now(),
  primary key (guild_id, kind)
);

comment on table public.guild_discord_posts is
  'The Discord channel each of a guild''s own posts goes to (#1087): boe_found and boe_sold. No row means that post is off. Read through guild_discord_settings() and changed through set_guild_discord_post(); the BoE posting functions read it through guild_discord_post_channel().';
comment on column public.guild_discord_posts.server_id is
  'The Discord server the channel is in. The posting functions check the channel is still there before they post.';

alter table public.guild_discord_posts owner to postgres;
alter table public.guild_discord_posts enable row level security;

create policy "Claude readers read guild_discord_posts" on public.guild_discord_posts
  for select to claude_readers using (true);

revoke all on table public.guild_discord_posts from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.guild_discord_posts to service_role;

-- What Guild settings reads: the saved channels, and the Discord servers the
-- guild's teams already post in, which are the ones a channel may be picked from.
create function public.guild_discord_settings(p_guild_id integer) returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
$$;

comment on function public.guild_discord_settings(integer) is
  'A guild''s BoE post channels and the Discord servers they may be picked from (#1087), for whoever may edit its BoE settings. The discord-settings Edge Function calls it as the caller.';

revoke all on function public.guild_discord_settings(integer) from public, anon;
grant execute on function public.guild_discord_settings(integer) to authenticated;

-- Picks a post's channel, or turns the post off with no channel.
create function public.set_guild_discord_post(p_guild_id integer, p_kind text, p_server_id text, p_channel_id text)
returns void
language plpgsql security definer set search_path = public as $$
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
$$;

comment on function public.set_guild_discord_post(integer, text, text, text) is
  'Sets the Discord channel one of a guild''s BoE posts goes to, or turns it off with no channel (#1087). The server must be one the guild''s teams use; whether the channel is in it is Discord''s to say, so the posting functions check that before they post. Edit BoE payout settings, or a site admin.';

revoke all on function public.set_guild_discord_post(integer, text, text, text) from public, anon;
grant execute on function public.set_guild_discord_post(integer, text, text, text) to authenticated;

-- Where a post goes right now. A saved channel counts only while one of the
-- guild's current teams still uses its server, so posts stop when the last one
-- leaves it, whichever way it left: moved, archived or disconnected.
create function public.guild_discord_post_channel(p_guild_id integer, p_kind text)
returns table (server_id text, channel_id text)
language sql stable set search_path = public as $$
  select p.server_id, p.channel_id
    from guild_discord_posts p
   where p.guild_id = p_guild_id and p.kind = p_kind
     and exists (select 1 from team_discord_config c
                   join teams t on t.id = c.team_id
                  where t.guild_id = p.guild_id and t.archived_at is null and c.guild_id = p.server_id);
$$;

comment on function public.guild_discord_post_channel(integer, text) is
  'The channel one of a guild''s BoE posts goes to now (#1087): no row when it is off, or when none of the guild''s current teams uses that Discord server any more. For the BoE posting functions, service role only.';

revoke all on function public.guild_discord_post_channel(integer, text) from public, anon, authenticated;
grant execute on function public.guild_discord_post_channel(integer, text) to service_role;

-- Another guild's sales post now too, so a finder's name is only looked up in
-- the find's own guild (#1695): the guild check on step 3 is the one change.
CREATE OR REPLACE FUNCTION public.resolve_boe_finder_discord_id(p_boe_id integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_row public.boe_items%rowtype;
  v_discord_id text;
  v_first text;
  v_distinct integer;
begin
  select * into v_row from public.boe_items where id = p_boe_id;

  -- The same check boe_record_sale makes, so this admits exactly the people
  -- who could have caused the message it feeds.
  if v_row.id is null then
    if not (cardinality(public.my_guild_permission_team_ids('record_boe')) > 0 or public.is_site_admin()) then
      raise exception 'Not authorized';
    end if;
    return null;
  end if;
  if not (v_row.team_id = any (public.my_guild_permission_team_ids('record_boe')) or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- 1. Stamped at submit, when the finder was signed in (#889). Trusted over
  -- everything below: it is the finder saying who they are.
  if v_row.finder_discord_id is not null then
    return v_row.finder_discord_id;
  end if;

  -- 2. The claimed character submit_boe_found resolved on the finding team.
  if v_row.player_id is not null then
    select pe.discord_id
    into v_discord_id
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id
    join public.people pe on pe.id = tm.person_id
    where p.id = v_row.player_id;

    if v_discord_id is not null then
      return v_discord_id;
    end if;
  end if;

  -- 3. The name, matched across every team of the find's own guild (#1695).
  --
  -- Compare first name segments: a finder_name may be bare ("Brugamen") or
  -- carry a realm ("Glizzygary-Dalaran", "Warbird-Burning Blade"), so neither
  -- side compares whole.
  v_first := lower(btrim(split_part(coalesce(v_row.finder_name, ''), '-', 1)));
  if v_first = '' then
    return null;
  end if;

  -- Two rules that look like bugs and are not.
  --
  -- Removed characters count. The find that prompted this was reported a
  -- month after its character left the roster, so archived_at is not filtered
  -- here: the person is still in the guild's Discord and still owed their cut.
  --
  -- Ambiguity is judged on distinct discord_id, not on matching rows. A person
  -- with two character rows pointing at one member row is the common shape
  -- (a realm rename leaves one behind), and refusing that would help nobody.
  -- Two rows reaching two different people is the case worth refusing, and it
  -- falls back to the finder's name in bold rather than pinging a guess.
  select count(distinct pe.discord_id), min(pe.discord_id)
  into v_distinct, v_discord_id
  from public.players p
  join public.teams t on t.id = p.team_id
  join public.team_members tm on tm.id = p.team_member_id
  join public.people pe on pe.id = tm.person_id
  where t.guild_id = (select f.guild_id from public.teams f where f.id = v_row.team_id)
    and lower(btrim(split_part(p.name_realm, '-', 1))) = v_first;

  if v_distinct = 1 then
    return v_discord_id;
  end if;

  return null;
end;
$function$;
