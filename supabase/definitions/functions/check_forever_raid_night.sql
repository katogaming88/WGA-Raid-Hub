-- Function public.check_forever_raid_night: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): public

CREATE OR REPLACE FUNCTION public.check_forever_raid_night()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_max integer;
  v_name text;
begin
  if new.forever_raid_id is null then
    if new.raid_size is not null then
      raise exception 'A night''s size comes with its raid';
    end if;
    return new;
  end if;

  if not exists (select 1 from public.teams t where t.id = new.team_id and t.game = 'forever') then
    raise exception 'Only a WoW: Forever team''s night names a Forever raid';
  end if;

  select r.max_players, r.name into v_max, v_name from public.forever_raids r where r.id = new.forever_raid_id;
  if new.raid_size is not null and new.raid_size > v_max then
    raise exception '% takes at most % players', v_name, v_max;
  end if;
  return new;
end;
$function$;
