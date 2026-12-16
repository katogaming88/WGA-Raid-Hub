-- Function public.staff_make_invite: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_make_invite(p_rank text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_code text;
  v_id integer;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;
  if p_rank not in ('admin', 'moderator', 'support') then
    raise exception 'That is not a rank an invite can give';
  end if;
  if p_rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner invites an Admin';
  end if;

  v_code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into staff_invites (code_hash, rank, made_by, expires_at)
  values (encode(sha256(convert_to(v_code, 'utf8')), 'hex'), p_rank, public.my_person_id(), now() + interval '24 hours')
  returning id into v_id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_invite_made', 'staff_invite', v_id, jsonb_build_object('rank', p_rank));

  return v_code;
end;
$function$;
