-- Function public.players_claim_takes_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.players_claim_takes_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from public.names where id = old.name_id and team_member_id is null) then
    return null;
  end if;
  if not exists (select 1 from public.names where team_member_id = new.team_member_id) then
    update public.names set team_member_id = new.team_member_id where id = old.name_id;
  elsif not exists (select 1 from public.players where name_id = old.name_id and archived_at is null) then
    delete from public.names where id = old.name_id;
  end if;
  return null;
end;
$function$;
