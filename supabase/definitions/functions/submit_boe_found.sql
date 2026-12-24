-- Function public.submit_boe_found: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): anon, authenticated

CREATE OR REPLACE FUNCTION public.submit_boe_found(p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_donate boolean DEFAULT false, p_upgrade_rank text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.record_boe_found(p_team_id,
    (select p.id from public.players p
     where p.team_id = p_team_id and p.name_realm = trim(p_name_realm) and p.archived_at is null),
    p_name_realm, p_item_name, p_track, p_note, p_donate, p_upgrade_rank,
    public.current_discord_id())
$function$;
