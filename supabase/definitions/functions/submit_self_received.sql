-- Function public.submit_self_received: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): anon, authenticated

CREATE OR REPLACE FUNCTION public.submit_self_received(p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text, p_myth_top boolean DEFAULT false)
 RETURNS TABLE(id integer, auto_approved boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return query select r.id, r.auto_approved
    from public.record_self_received(p_team_id, p_name_realm, p_item_name, p_track, p_source, p_note, p_slot,
                                     p_myth_top, public.my_person_id(), auth.uid()) r;
end $function$;
