-- Function public.mplus_group_path: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.mplus_group_path(p_team_id integer, p_group_id integer)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select '/g/' || gu.url_key || '/t/' || t.slug || '/calendar/mplus#group-' || p_group_id
  from teams t
  join guilds gu on gu.id = t.guild_id
  where t.id = p_team_id;
$function$;
