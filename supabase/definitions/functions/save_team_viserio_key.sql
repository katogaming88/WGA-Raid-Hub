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
  v_group text;
begin
  if p_api_key is null or char_length(p_api_key) < 4 then
    raise exception 'A Viserio key is needed';
  end if;
  select k.key_secret_id, k.group_id into v_secret, v_group
    from team_viserio_keys k where k.team_id = p_team_id;
  -- The nightly backup holds the public schema only, not Vault: after a
  -- restore the row can point at a secret that is gone, and update_secret
  -- would do nothing without an error. Make a new one then, after removing
  -- any stray secret left under the same name.
  if v_secret is not null and exists (select 1 from vault.secrets s where s.id = v_secret) then
    perform vault.update_secret(v_secret, p_api_key);
  else
    delete from vault.secrets s where s.name = 'viserio_key_team_' || p_team_id;
    v_secret := vault.create_secret(p_api_key, 'viserio_key_team_' || p_team_id, 'Viserio API key, #1514');
  end if;
  -- A key for another Viserio group: the old group's member ids mean
  -- nothing there, so its links go and queued changes lose their old id.
  if v_group is distinct from p_group_id then
    delete from viserio_member_links l where l.team_id = p_team_id;
    update viserio_roster_queue q set viserio_member_id = null, fetched_at = null where q.team_id = p_team_id;
  end if;
  insert into team_viserio_keys (team_id, key_secret_id, key_hint, group_id, group_name, added_by)
  values (p_team_id, v_secret, right(p_api_key, 4), p_group_id, p_group_name, p_added_by)
  on conflict (team_id) do update
    set key_secret_id = excluded.key_secret_id,
        key_hint = excluded.key_hint,
        last_sent_at = case when team_viserio_keys.group_id = excluded.group_id then team_viserio_keys.last_sent_at end,
        group_id = excluded.group_id,
        group_name = excluded.group_name,
        added_by = excluded.added_by,
        added_at = now(),
        last_error = null,
        last_error_at = null;
end;
$function$;
