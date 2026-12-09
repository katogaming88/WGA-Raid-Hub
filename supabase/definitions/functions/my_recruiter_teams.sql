-- Function public.my_recruiter_teams: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.my_recruiter_teams(p_guild_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
