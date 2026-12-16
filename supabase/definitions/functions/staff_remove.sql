-- Function public.staff_remove: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_remove(p_person_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_grant guild_grants%rowtype;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_grant from guild_grants where person_id = p_person_id and grant_type = 'site_admin';
  if not found then
    raise exception 'That person is not Staff';
  end if;
  if v_grant.staff_rank = 'owner' then
    raise exception 'The Owner cannot be removed, only handed over';
  end if;
  if coalesce(v_grant.staff_rank, 'admin') = 'admin'
     and (select count(*) from guild_grants
           where grant_type = 'site_admin' and coalesce(staff_rank, 'admin') in ('owner', 'admin')) <= 1 then
    raise exception 'Cannot revoke the last remaining site admin';
  end if;

  delete from guild_grants where id = v_grant.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_removed', 'guild_grant', v_grant.id,
          jsonb_build_object('rank', coalesce(v_grant.staff_rank, 'admin'), 'person_id', p_person_id));
end;
$function$;
