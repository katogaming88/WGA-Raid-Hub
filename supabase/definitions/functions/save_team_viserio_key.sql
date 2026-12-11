-- Function public.save_team_viserio_key: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.save_team_viserio_key(p_team_id integer, p_api_key text, p_group_id text, p_group_name text, p_added_by integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_secret uuid;
begin
  if p_api_key is null or char_length(p_api_key) < 4 then
    raise exception 'A Viserio key is needed';
  end if;
  select k.key_secret_id into v_secret from team_viserio_keys k where k.team_id = p_team_id;
  if v_secret is null then
    v_secret := vault.create_secret(p_api_key, 'viserio_key_team_' || p_team_id, 'Viserio API key, #1514');
  else
    perform vault.update_secret(v_secret, p_api_key);
  end if;
  insert into team_viserio_keys (team_id, key_secret_id, key_hint, group_id, group_name, added_by)
  values (p_team_id, v_secret, right(p_api_key, 4), p_group_id, p_group_name, p_added_by)
  on conflict (team_id) do update
    set key_hint = excluded.key_hint,
        group_id = excluded.group_id,
        group_name = excluded.group_name,
        added_by = excluded.added_by,
        added_at = now(),
        last_error = null,
        last_error_at = null;
end;
$function$;
