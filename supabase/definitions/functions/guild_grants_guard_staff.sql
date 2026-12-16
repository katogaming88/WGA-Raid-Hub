-- Function public.guild_grants_guard_staff: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.guild_grants_guard_staff()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user = 'authenticated' then
    if tg_op = 'DELETE' then
      if old.staff_rank = 'owner' then
        raise exception 'The Owner cannot be removed, only handed over';
      end if;
      return old;
    end if;
    if tg_op = 'INSERT' and new.staff_rank is not null then
      raise exception 'Staff ranks are given through an invite';
    end if;
    if tg_op = 'UPDATE' and (new.staff_rank is distinct from old.staff_rank or old.staff_rank = 'owner') then
      raise exception 'Staff ranks are given through an invite';
    end if;
  end if;
  return coalesce(new, old);
end;
$function$;
