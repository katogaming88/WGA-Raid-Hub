-- Function public.discord_boe_characters: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_boe_characters(p_discord_id text, p_team_id integer)
 RETURNS TABLE(name_realm text, player_id integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with member as (
    select tm.id, tm.person_id
    from public.team_members tm
    join public.people pe on pe.id = tm.person_id
    where pe.discord_id = p_discord_id and tm.team_id = p_team_id and tm.archived_at is null
  ),
  roster as (
    select p.id, p.name_realm, p.name_realm_key
    from public.players p
    join member m on m.id = p.team_member_id
    where p.team_id = p_team_id and p.archived_at is null
  )
  select r.name_realm, r.id from roster r
  union all
  select c.name_realm, null
  from public.characters c
  join member m on m.person_id = c.person_id
  where c.game = 'retail' and not exists (select 1 from roster r where r.name_realm_key = c.name_realm_key)
  order by 2 nulls last, 1
$function$;
