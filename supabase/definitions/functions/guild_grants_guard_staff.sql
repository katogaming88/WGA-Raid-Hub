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
    -- A ranked row stays on its person, guild and type too, or an Admin could
    -- hand a rank to anyone without an invite.
    if tg_op = 'UPDATE' and (new.staff_rank is distinct from old.staff_rank or old.staff_rank = 'owner'
        or (old.staff_rank is not null
            and (new.person_id, new.guild_id, new.grant_type) is distinct from (old.person_id, old.guild_id, old.grant_type))) then
      raise exception 'Staff ranks are given through an invite';
    end if;
  end if;
  return coalesce(new, old);
end;
$function$;
