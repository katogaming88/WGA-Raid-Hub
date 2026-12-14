-- Function public.from_mythic_kill: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.from_mythic_kill(l rclc_loot)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- The stored award, by id: never the fields handed in, so a made-up row
  -- learns nothing (CodeRabbit on PR #2103).
  with a as (
    select s.* from public.rclc_loot s where s.id = l.id
  ),
  night as (
    select k.difficulty
      from a
      join public.team_raid_kills k on k.team_id = a.team_id
      join public.team_raid_reports r on r.team_id = k.team_id and r.report_code = k.report_code
      join public.raid_encounters e on e.id = k.encounter_id
      join public.item_bosses b on b.boss = e.name and b.item_id = a.item_id
     where r.effective_kind = 'main'
       and k.raid_date = ((a.awarded_at at time zone 'America/New_York') - interval '6 hours')::date
  )
  select coalesce((
    select case
      when a.track is distinct from 'Myth' or lower(btrim(coalesce(a.response, ''))) <> 'bonus loot' then false
      when not exists (select 1 from public.items i where i.id = a.item_id and i.drops_myth_top) then false
      when not exists (select 1 from night where difficulty = 'mythic') then false
      when exists (select 1 from night where difficulty = 'heroic') then false
      else coalesce(public.has_team_permission(a.team_id, 'view_loot') or public.is_site_admin(), false)
    end
    from a
  ), false);
$function$;
