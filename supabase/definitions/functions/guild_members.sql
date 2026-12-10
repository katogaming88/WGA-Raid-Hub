-- Function public.guild_members: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.guild_members(p_guild_id integer)
 RETURNS TABLE(person_id integer, display_name text, rank text, is_you boolean, teams jsonb, last_sign_in timestamp with time zone, characters text[], battletag text, discord_name text, main text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
