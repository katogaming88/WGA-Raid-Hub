-- Function public.players_archive_drops_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.players_archive_drops_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- The Member first, so two of its characters archived at once see each
  -- other: the second waits, then finds none active and deletes it.
  perform 1 from public.names where id = new.name_id for update;
  if not exists (select 1 from public.players where name_id = new.name_id and archived_at is null) then
    delete from public.names where id = new.name_id and team_member_id is null;
  end if;
  return null;
end;
$function$;
