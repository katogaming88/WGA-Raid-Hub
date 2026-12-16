-- Function public.staff_turn_down: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_turn_down(p_invite_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_invite staff_invites%rowtype;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_invite from staff_invites where id = p_invite_id for update;
  if not found or v_invite.status not in ('open', 'waiting') then
    raise exception 'That invite is already settled';
  end if;
  if v_invite.rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner decides on an Admin';
  end if;

  update staff_invites
     set status = 'turned_down', decided_by = public.my_person_id(), decided_at = now()
   where id = v_invite.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_turned_down', 'staff_invite', v_invite.id,
          jsonb_build_object('rank', v_invite.rank, 'was', v_invite.status, 'person_id', v_invite.accepted_by));
end;
$function$;
