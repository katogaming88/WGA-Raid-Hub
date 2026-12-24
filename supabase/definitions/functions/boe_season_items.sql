-- Function public.boe_season_items: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.boe_season_items()
 RETURNS TABLE(item_name text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with zones as (select z.wcl_zone_id from public.raid_zones z where z.season = public.current_season())
  select i.name
  from public.items i
  where i.is_boe
    and (i.wcl_zone_id is null or not exists (select 1 from zones) or i.wcl_zone_id in (select wcl_zone_id from zones))
  order by i.name
$function$;
