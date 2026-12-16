-- Function public.staff_list: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_list()
 RETURNS TABLE(kind text, id integer, person_id integer, rank text, display_name text, discord_id text, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  return query
    select 'staff'::text, g.id, p.id, coalesce(g.staff_rank, 'admin'),
           coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
           p.discord_id, null::timestamptz
      from guild_grants g
      join people p on p.id = g.person_id
      left join auth.users u on u.id = p.auth_user_id
     where g.grant_type = 'site_admin'
    union all
    select 'waiting'::text, i.id, p.id, i.rank,
           coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
           p.discord_id, i.expires_at
      from staff_invites i
      join people p on p.id = i.accepted_by
      left join auth.users u on u.id = p.auth_user_id
     where i.status = 'waiting'
    union all
    select 'invite'::text, i.id, null::integer, i.rank, null::text, null::text, i.expires_at
      from staff_invites i
     where i.status = 'open' and i.expires_at > now()
    order by 1, 2;
end;
$function$;
