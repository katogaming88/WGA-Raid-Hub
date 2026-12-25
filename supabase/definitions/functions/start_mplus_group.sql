-- Function public.start_mplus_group: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.start_mplus_group(p_person_id integer, p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_name text;
  v_id integer;
begin
  select p.team_id, p.name_realm into v_team_id, v_name
  from players p
  where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if exists (
    select 1 from team_settings ts
    where ts.team_id = v_team_id and ts.config->'features'->>'mplus' = 'false'
  ) then
    raise exception 'This team has M+ turned off.';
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
  if p_remind_minutes is not null and p_remind_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;

  insert into mplus_groups (
    team_id, leader_player_id, starts_at, dungeon_id, key_min, key_max,
    need_tank, need_healer, need_dps, armor_type, note
  ) values (
    v_team_id, p_player_id, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    coalesce(p_need_tank, 0), coalesce(p_need_healer, 0), coalesce(p_need_dps, 0),
    p_armor_type, nullif(btrim(p_note), '')
  ) returning id into v_id;

  insert into mplus_group_members (group_id, player_id, role, status, remind_minutes)
  values (v_id, p_player_id, p_role, 'member', p_remind_minutes);

  -- One line in the team's M+ groups channel, when it has one.
  perform queue_discord_post(v_team_id, 'mplus_groups', 'mplusGroup', jsonb_build_object(
    'groupId', v_id,
    'path', mplus_group_path(v_team_id, v_id),
    'leader', v_name,
    'startsAt', p_starts_at,
    'dungeon', (select d.name from mplus_dungeons d where d.dungeon_id = p_dungeon_id),
    'keyMin', p_key_min,
    'keyMax', p_key_max,
    'tank', coalesce(p_need_tank, 0),
    'healer', coalesce(p_need_healer, 0),
    'dps', coalesce(p_need_dps, 0)
  ));

  return v_id;
end;
$function$;
