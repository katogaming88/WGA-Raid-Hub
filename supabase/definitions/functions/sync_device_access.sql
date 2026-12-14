-- Function public.sync_device_access: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.sync_device_access(p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_device sync_devices;
begin
  update sync_devices
     set last_used_at = now()
   where key_hash = sha256(convert_to(coalesce(p_key, ''), 'UTF8'))
     and unlinked_at is null
  returning * into v_device;
  if v_device.id is null then
    return null;
  end if;
  -- The teams it may act for are read now, from the account's current ranks:
  -- manage_loot, the loot council (Kat, 2026-12-01, #1440).
  return jsonb_build_object(
    'device_id', v_device.id,
    'person_id', v_device.person_id,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
        from teams t
       where t.archived_at is null
         and t.id in (
           select m.team_id from team_members m
            where m.person_id = v_device.person_id and m.archived_at is null
              and (m.rank = 'owner'
                   or exists (select 1 from team_rank_permissions p
                               where p.team_id = m.team_id and p.rank = m.rank
                                 and p.permission = 'manage_loot')))
    ), '[]'::jsonb)
  );
end;
$function$;
