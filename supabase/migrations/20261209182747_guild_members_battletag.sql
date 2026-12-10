-- #2082: Guild settings > Members names people by BattleTag, with the
-- Discord name and main character underneath. Discord names change often and
-- some are only emoji, so a row could not be told apart.
--
-- guild_members() also returns battletag, discord_name and main (a main on a
-- current, unarchived team in this guild; the first by name when there are
-- several). The return type changes, so the function is dropped and made
-- again with the same body, checks and grants: signed in, and the guild
-- Owner or anyone whose rank has edit_guild_profile. display_name is
-- unchanged (a Name, else the Discord name), as the page's last fallback.

drop function public.guild_members(integer);

create function public.guild_members(p_guild_id integer)
returns table (
  person_id integer,
  display_name text,
  rank text,
  is_you boolean,
  teams jsonb,
  last_sign_in timestamptz,
  characters text[],
  battletag text,
  discord_name text,
  main text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'edit_guild_profile') then
    raise exception 'Not authorized';
  end if;

  return query
  with members as (
    select g.person_id from guild_ranks g where g.guild_id = p_guild_id and g.rank <> 'member'
    union
    select m.person_id
      from team_members m
      join teams t on t.id = m.team_id
     where t.guild_id = p_guild_id and m.archived_at is null and m.person_id is not null
  )
  select
    pe.id,
    -- Their Name on a current team in this guild, else their Discord name,
    -- as team_unnamed_members() reads it.
    coalesce(
      (select min(n.label)
         from names n
         join team_members m on m.id = n.team_member_id
         join teams t on t.id = m.team_id
        where m.person_id = pe.id and t.guild_id = p_guild_id and m.archived_at is null),
      (select coalesce(nullif(i.identity_data -> 'custom_claims' ->> 'global_name', ''),
                       nullif(i.identity_data ->> 'full_name', ''),
                       nullif(i.identity_data ->> 'name', ''))
         from auth.identities i
        where i.user_id = pe.auth_user_id and i.provider = 'discord'
        order by i.created_at desc
        limit 1),
      'Unnamed'),
    coalesce(g.rank, 'member'),
    pe.id = my_person_id(),
    coalesce(
      (select jsonb_agg(jsonb_build_object('team_id', t.id, 'name', t.name, 'rank', m.rank)
                        order by t.name)
         from team_members m
         join teams t on t.id = m.team_id
        where m.person_id = pe.id and t.guild_id = p_guild_id
          and m.archived_at is null and t.archived_at is null),
      '[]'::jsonb),
    (select u.last_sign_in_at from auth.users u where u.id = pe.auth_user_id),
    coalesce(
      (select array_agg(c.name_realm || case when c.game = 'forever' then ' (WoW: Forever)' else '' end
                        order by c.game desc, c.name_realm)
         from characters c
        where c.person_id = pe.id and c.name_realm is not null),
      '{}'::text[]),
    -- #2082: the BattleTag, the Discord name and the main, so the list names
    -- people by something that doesn't change and isn't only emoji.
    (select nullif(i.identity_data -> 'custom_claims' ->> 'battletag', '')
       from auth.identities i
      where i.user_id = pe.auth_user_id and i.provider = 'custom:battlenet'
      order by i.created_at desc
      limit 1),
    (select coalesce(nullif(i.identity_data -> 'custom_claims' ->> 'global_name', ''),
                     nullif(i.identity_data ->> 'full_name', ''),
                     nullif(i.identity_data ->> 'name', ''))
       from auth.identities i
      where i.user_id = pe.auth_user_id and i.provider = 'discord'
      order by i.created_at desc
      limit 1),
    -- The roster character linked to the membership, the way every current
    -- join records it, else the legacy imported team_members.name_realm,
    -- which nothing writes any more and can name an older character.
    (select coalesce(min(p.name_realm), min(m.name_realm))
       from team_members m
       join teams t on t.id = m.team_id
       left join players p on p.team_member_id = m.id and p.team_id = m.team_id
                          and p.archived_at is null
      where m.person_id = pe.id and t.guild_id = p_guild_id and m.archived_at is null
        and t.archived_at is null)
    from members s
    join people pe on pe.id = s.person_id
    left join guild_ranks g on g.guild_id = p_guild_id and g.person_id = pe.id
   order by array_position(array['owner', 'admin', 'team_lead', 'member'], coalesce(g.rank, 'member')), 2;
end;
$$;

comment on function public.guild_members(integer) is
  'Everyone in a guild (a guild_ranks row there, or on a current team of it), with a name to show, their guild rank, whether it is the caller, their current teams there with team rank, when they last signed in, their characters'' names (#1650), and their BattleTag, Discord name and main (#2082). For the Owner and anyone whose rank has edit_guild_profile.';

revoke all on function public.guild_members(integer) from public, anon;
grant execute on function public.guild_members(integer) to authenticated;

-- The Team Owner picker on Guild settings > Teams names people the same way,
-- so team_member_ranks() also returns each member's BattleTag. Same checks
-- and grants as before: promote_assistants on the team, or change_team_owner
-- on its guild.

drop function public.team_member_ranks(integer);

create function public.team_member_ranks(p_team_id integer)
returns table (
  team_member_id integer,
  display_name text,
  rank text,
  signed_in boolean,
  is_you boolean,
  battletag text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_team_permission(p_team_id, 'promote_assistants')
     and not public.has_guild_permission((select t.guild_id from teams t where t.id = p_team_id), 'change_team_owner') then
    raise exception 'Not authorized';
  end if;

  return query
  select
    m.id,
    public.team_member_name(p_team_id, m.id),
    m.rank,
    pe.auth_user_id is not null,
    pe.id = my_person_id(),
    (select nullif(i.identity_data -> 'custom_claims' ->> 'battletag', '')
       from auth.identities i
      where i.user_id = pe.auth_user_id and i.provider = 'custom:battlenet'
      order by i.created_at desc
      limit 1)
    from team_members m
    join people pe on pe.id = m.person_id
   where m.team_id = p_team_id and m.archived_at is null
   order by array_position(array['owner', 'officer', 'assistant', 'raider'], m.rank), 2;
end;
$$;

comment on function public.team_member_ranks(integer) is
  'A team''s current members, with a name to show, their rank, whether they have signed in, whether the row is the caller (#1651), and their BattleTag (#2082). For anyone who can change a rank on the team or its Team Owner: promote_assistants on the team, or change_team_owner on its guild.';

revoke all on function public.team_member_ranks(integer) from public, anon;
grant execute on function public.team_member_ranks(integer) to authenticated;
