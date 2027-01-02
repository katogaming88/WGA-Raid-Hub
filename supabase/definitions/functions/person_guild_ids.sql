-- Function public.person_guild_ids: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.person_guild_ids(p_person_id integer)
 RETURNS integer[]
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(m.guild_id), '{}')
    from (
      select r.guild_id from guild_ranks r
       where r.person_id = p_person_id and r.rank <> 'member'
      union
      select g.guild_id from guild_grants g
       where g.person_id = p_person_id and g.grant_type <> 'site_admin'
      union
      select t.guild_id
        from team_members tm
        join teams t on t.id = tm.team_id
       where tm.person_id = p_person_id and tm.archived_at is null
    ) m;
$function$;
