-- Function public.create_mplus_group: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.create_mplus_group(p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_id integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select p.team_id into v_team_id
  from players p
  where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or not public.is_own_player(p_player_id) then
    raise exception 'Not authorized';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'A group starts in the future.';
  end if;
  if p_key_min is null or p_key_min < 2 or p_key_min > 40
     or (p_key_max is not null and (p_key_max < p_key_min or p_key_max > 40)) then
    raise exception 'Choose a key level between 2 and 40, and a range that does not run backwards.';
  end if;
  if coalesce(p_need_tank, 0) < 0 or coalesce(p_need_healer, 0) < 0 or coalesce(p_need_dps, 0) < 0
     or coalesce(p_need_tank, 0) + coalesce(p_need_healer, 0) + coalesce(p_need_dps, 0) > 4 then
    raise exception 'A group of five has at most 4 places to fill beside you.';
  end if;
  if p_armor_type is not null and p_armor_type not in ('Plate', 'Mail', 'Leather', 'Cloth') then
    raise exception 'Choose Plate, Mail, Leather or Cloth.';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) > 200 then
    raise exception 'A note is at most 200 characters.';
  end if;
  if p_dungeon_id is not null
     and not exists (select 1 from mplus_dungeons d where d.dungeon_id = p_dungeon_id) then
    raise exception 'That dungeon is not on the list.';
  end if;

  insert into mplus_groups (
    team_id, leader_player_id, starts_at, dungeon_id, key_min, key_max,
    need_tank, need_healer, need_dps, armor_type, note
  ) values (
    v_team_id, p_player_id, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    coalesce(p_need_tank, 0), coalesce(p_need_healer, 0), coalesce(p_need_dps, 0),
    p_armor_type, nullif(btrim(p_note), '')
  ) returning id into v_id;

  insert into mplus_group_members (group_id, player_id, role, status)
  values (v_id, p_player_id, p_role, 'member');

  return v_id;
end;
$function$;
