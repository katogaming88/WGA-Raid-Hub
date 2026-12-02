-- Function public.redeem_sync_link_code: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.redeem_sync_link_code(p_code text, p_verifier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_row sync_link_codes;
  v_key text;
begin
  update sync_link_codes
     set used_at = now()
   where code_hash = sha256(convert_to(coalesce(p_code, ''), 'UTF8'))
     and used_at is null
  returning * into v_row;
  if v_row.code_hash is null or v_row.expires_at <= now() then
    return jsonb_build_object('error', 'expired');
  end if;
  if p_verifier is null
     or rtrim(translate(encode(sha256(convert_to(p_verifier, 'UTF8')), 'base64'), '+/', '-_'), '=') <> v_row.challenge then
    return jsonb_build_object('error', 'wrong_secret');
  end if;
  v_key := 'wgas_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into sync_devices (person_id, name, system, key_hash)
  values (v_row.person_id, v_row.device_name, v_row.device_system, sha256(convert_to(v_key, 'UTF8')));
  -- Old codes are only kept long enough to refuse a second use.
  delete from sync_link_codes where expires_at < now() - interval '1 day';
  return jsonb_build_object('key', v_key);
end;
$function$;
