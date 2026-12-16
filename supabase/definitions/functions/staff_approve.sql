-- Function public.staff_approve: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_approve(p_invite_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_invite staff_invites%rowtype;
  v_grant integer;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_invite from staff_invites where id = p_invite_id for update;
  if not found or v_invite.status <> 'waiting' then
    raise exception 'Nobody is waiting on that invite';
  end if;
  if v_invite.rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner approves an Admin';
  end if;
  if exists (select 1 from guild_grants where person_id = v_invite.accepted_by and grant_type = 'site_admin') then
    raise exception 'That person is already Staff';
  end if;

  insert into guild_grants (person_id, guild_id, grant_type, staff_rank)
  values (v_invite.accepted_by, (select min(id) from guilds), 'site_admin', v_invite.rank)
  returning id into v_grant;

  update staff_invites
     set status = 'approved', decided_by = public.my_person_id(), decided_at = now()
   where id = v_invite.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_approved', 'staff_invite', v_invite.id,
          jsonb_build_object('rank', v_invite.rank, 'person_id', v_invite.accepted_by));
end;
$function$;
