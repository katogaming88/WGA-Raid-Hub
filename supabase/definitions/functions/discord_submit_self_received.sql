-- Function public.discord_submit_self_received: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_submit_self_received(p_discord_id text, p_team_id integer, p_item text, p_track text, p_source text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text, p_myth_top boolean DEFAULT false)
 RETURNS TABLE(item text, slot text, auto_approved boolean)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_person integer;
  v_uid uuid;
  v_player integer;
  v_choice record;
  v_approved boolean;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  select pe.id, pe.auth_user_id into v_person, v_uid from public.people pe where pe.discord_id = p_discord_id;
  if v_person is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  v_player := public.discord_character(p_discord_id, p_team_id);
  if v_player is null then
    raise exception 'No active roster character found for this team.';
  end if;
  -- We Go Forever's join link can put two of someone's characters on one team,
  -- and the command has no way to say which.
  if (
    select count(*)
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id and tm.archived_at is null
    where tm.person_id = v_person and p.team_id = p_team_id and p.archived_at is null
  ) > 1 then
    raise exception 'You have more than one character on this team. Mark it received on your profile on the site instead.';
  end if;
  -- The team's own switch, which takes the button off the profile too.
  if exists (
    select 1 from public.team_settings ts
    where ts.team_id = p_team_id and ts.config->'features'->>'requests' = 'false'
  ) then
    raise exception 'This team has received item requests turned off.';
  end if;

  select c.* into v_choice
  from public.self_received_choices(v_player) c
  where lower(btrim(p_item)) in (lower(c.item_name), lower(c.shown_name))
    and (not c.is_placeholder or c.slot = p_slot)
  order by c.pick nulls last
  limit 1;
  if not found then
    raise exception 'That is not one of this season''s items. Click the item box and pick one from the list.';
  end if;

  select r.auto_approved into v_approved
  from public.players p
  cross join lateral public.record_self_received(p_team_id, p.name_realm, v_choice.item_name, p_track, p_source,
    p_note, v_choice.slot, p_myth_top, v_person, v_uid) r
  where p.id = v_player;

  return query select v_choice.shown_name, v_choice.slot, v_approved;
end $function$;
