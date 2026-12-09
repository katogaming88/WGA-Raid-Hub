-- Function public.from_mythic_kill: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.from_mythic_kill(l rclc_loot)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with night as (
    select k.difficulty
      from public.team_raid_kills k
      join public.raid_encounters e on e.id = k.encounter_id
      join public.item_bosses b on b.boss = e.name and b.item_id = l.item_id
     where k.team_id = l.team_id
       and k.raid_date = ((l.awarded_at at time zone 'America/New_York') - interval '6 hours')::date
  )
  select exists (select 1 from night where difficulty = 'mythic')
     and not exists (select 1 from night where difficulty = 'heroic');
$function$;
