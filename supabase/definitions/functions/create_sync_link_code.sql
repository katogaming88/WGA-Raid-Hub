-- Function public.create_sync_link_code: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.create_sync_link_code(p_challenge text, p_device_name text, p_device_system text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person integer := my_person_id();
  v_code text;
begin
  if v_person is null then
    raise exception 'Sign in to link the Sync app.';
  end if;
  if p_challenge is null or p_challenge !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'The Sync app sent a link request this page cannot read. Start the link again from the Sync app.';
  end if;
  if coalesce(btrim(p_device_name), '') = '' or coalesce(btrim(p_device_system), '') = '' then
    raise exception 'The Sync app did not say which computer it is on. Start the link again from the Sync app.';
  end if;
  -- Old codes are only kept long enough to refuse a second use.
  delete from sync_link_codes where expires_at < now() - interval '1 day';
  -- 244 random bits from two v4 uuids; no extension needed.
  v_code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into sync_link_codes (code_hash, person_id, challenge, device_name, device_system, expires_at)
  values (sha256(convert_to(v_code, 'UTF8')), v_person, p_challenge,
          left(btrim(p_device_name), 64), left(btrim(p_device_system), 32), now() + interval '5 minutes');
  return v_code;
end;
$function$;
