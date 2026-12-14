-- Function public.replace_boss_setups: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.replace_boss_setups(p_encounter_id integer, p_rows jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  delete from boss_setups where encounter_id = p_encounter_id;
  insert into boss_setups (encounter_id, role, raiders, kills)
  select p_encounter_id, r.role, r.raiders, r.kills
  from jsonb_to_recordset(p_rows) as r(role text, raiders smallint, kills integer);
end;
$function$;
