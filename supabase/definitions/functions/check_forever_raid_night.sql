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
  if not found then
    raise exception 'That raid isn''t in the WoW: Forever raid list';
  end if;
  -- An edit that leaves the raid and its size alone is not held to the size:
  -- the daily sync may have lowered the raid's size since the night was saved,
  -- and moving the night's start time shouldn't fail over it.
  if tg_op = 'UPDATE' and new.forever_raid_id = old.forever_raid_id
     and new.raid_size is not distinct from old.raid_size then
    return new;
  end if;
  if new.raid_size is not null and new.raid_size > v_max then
    raise exception '% takes at most % players', v_name, v_max;
  end if;
  return new;
end;
$function$;
