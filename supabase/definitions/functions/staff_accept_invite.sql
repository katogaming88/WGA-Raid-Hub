-- Function public.staff_accept_invite: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_accept_invite(p_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me integer := public.my_person_id();
  v_invite staff_invites%rowtype;
begin
  if auth.uid() is null or v_me is null then
    raise exception 'Not signed in';
  end if;
  if public.is_staff() then
    raise exception 'You are already Staff';
  end if;

  select * into v_invite
    from staff_invites
   where code_hash = encode(sha256(convert_to(coalesce(p_code, ''), 'utf8')), 'hex')
   for update;
  if not found or v_invite.status <> 'open' or v_invite.expires_at <= now() then
    raise exception 'That invite link does not work any more';
  end if;

  update staff_invites
     set status = 'waiting', accepted_by = v_me, accepted_at = now()
   where id = v_invite.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_invite_accepted', 'staff_invite', v_invite.id, jsonb_build_object('rank', v_invite.rank));

  return v_invite.rank;
end;
$function$;
