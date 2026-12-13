-- Function public.players_unclaimed_get_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.players_unclaimed_get_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- A character moved to another team leaves its old team's Member behind.
  if tg_op = 'UPDATE' and new.team_id is distinct from old.team_id then
    new.name_id := null;
  end if;
  if new.team_member_id is not null then
    new.name_id := null;
  elsif new.name_id is null and new.archived_at is null then
    insert into public.names (team_id, label)
    values (new.team_id, public.free_name_label(new.team_id, new.name_realm))
    returning id into new.name_id;
  end if;
  return new;
end;
$function$;
