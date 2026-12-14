-- #2109: a recruiter's links on My recruits cover every team taking
-- applications in the guild, unlisted ones included.
--
-- My recruits built its team list from team_recruiting_page() with no team,
-- the guild apply page's list, which leaves unlisted teams out so visitors
-- don't see them. A recruiter's link is a direct way in, which is how an
-- unlisted team recruits, so the page reads this instead. The guild apply page
-- is unchanged and still hides unlisted teams.
--
-- Only an active recruiter of the guild gets the list (the same test as
-- my_recruiter_code()); anyone else gets an empty one, so unlisted team names
-- stay hidden from everyone else.

create or replace function public.my_recruiter_teams(p_guild_id integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if public.my_recruiter_code(p_guild_id) is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', t.name, 'slug', t.slug) order by t.name)
      from public.teams t
      join public.team_recruiting r on r.team_id = t.id
     where t.guild_id = p_guild_id
       and t.archived_at is null
       and r.taking_applications
  ), '[]'::jsonb);
end;
$$;

comment on function public.my_recruiter_teams(integer) is
  'My recruits (#2109): name and slug of every team in the guild taking applications, unlisted ones included, for an active recruiter of that guild; empty for anyone else.';

revoke all on function public.my_recruiter_teams(integer) from public, anon;
grant execute on function public.my_recruiter_teams(integer) to authenticated;
