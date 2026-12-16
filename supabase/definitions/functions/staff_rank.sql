-- Function public.staff_rank: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.staff_rank()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(g.staff_rank, 'admin')
    from guild_grants g
    join people p on p.id = g.person_id
   where p.auth_user_id = auth.uid()
     and g.grant_type = 'site_admin';
$function$;
