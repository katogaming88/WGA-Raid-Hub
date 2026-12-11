-- Function public.viserio_replace_key: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_replace_key(p_team_id integer, p_api_key text, p_group_id text, p_group_name text, p_added_by integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform 1 from team_viserio_keys k where k.team_id = p_team_id for update;
  if exists (select 1 from team_viserio_keys k where k.team_id = p_team_id and k.sending_until > now()) then
    return false;
  end if;
  perform save_team_viserio_key(p_team_id, p_api_key, p_group_id, p_group_name, p_added_by);
  perform viserio_queue_team(p_team_id);
  return true;
end;
$function$;
