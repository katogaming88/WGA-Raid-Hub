-- Function public.discord_character: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_character(p_discord_id text, p_team_id integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select p.id
  from public.people pe
  join public.team_members tm on tm.person_id = pe.id and tm.archived_at is null
  join public.players p on p.team_member_id = tm.id and p.archived_at is null
  where pe.discord_id = p_discord_id and p.team_id = p_team_id
  order by p.id
  limit 1
$function$;
