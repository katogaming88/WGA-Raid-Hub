-- Function public.free_name_label: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.free_name_label(p_team_id integer, p_name_realm text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_label text := btrim(split_part(p_name_realm, '-', 1));
  v_n integer := 1;
begin
  if v_label = '' then
    v_label := btrim(p_name_realm);
  end if;
  if exists (select 1 from public.names where team_id = p_team_id and lower(btrim(label)) = lower(v_label)) then
    v_label := btrim(p_name_realm);
  end if;
  while exists (select 1 from public.names where team_id = p_team_id
                  and lower(btrim(label)) = lower(case when v_n = 1 then v_label else v_label || ' ' || v_n end)) loop
    v_n := v_n + 1;
  end loop;
  return case when v_n = 1 then v_label else v_label || ' ' || v_n end;
end;
$function$;
