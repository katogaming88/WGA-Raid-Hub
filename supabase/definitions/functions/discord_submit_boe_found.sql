-- Function public.discord_submit_boe_found: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_submit_boe_found(p_discord_id text, p_team_id integer, p_item text, p_track text, p_upgrade_rank text, p_character text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_donate boolean DEFAULT false)
 RETURNS TABLE(id integer, item text, finder text)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_item text;
  v_finder text;
  v_roster integer;
  v_player_id integer;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  if not exists (select 1 from public.people pe where pe.discord_id = p_discord_id) then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  if not exists (
    select 1 from public.team_members tm
    join public.people pe on pe.id = tm.person_id
    where pe.discord_id = p_discord_id and tm.team_id = p_team_id and tm.archived_at is null
  ) then
    raise exception 'You are not on this team''s roster.';
  end if;

  if nullif(btrim(p_character), '') is null then
    -- Left out: their character on the team, when there is exactly one.
    select count(*), min(c.name_realm), min(c.player_id) into v_roster, v_finder, v_player_id
    from public.discord_boe_characters(p_discord_id, p_team_id) c
    where c.player_id is not null;
    if not exists (select 1 from public.discord_boe_characters(p_discord_id, p_team_id)) then
      raise exception 'No active roster character found for this team.';
    end if;
    if v_roster <> 1 then
      raise exception 'Pick which of your characters found it in the character box.';
    end if;
  else
    select c.name_realm, c.player_id into v_finder, v_player_id
    from public.discord_boe_characters(p_discord_id, p_team_id) c
    where lower(replace(c.name_realm, ' ', '')) = lower(replace(p_character, ' ', ''));
    if v_finder is null then
      raise exception 'That is not one of your characters. Click the character box and pick one from the list.';
    end if;
  end if;

  select b.item_name into v_item
  from public.boe_season_items() b
  where lower(b.item_name) = lower(btrim(p_item));
  if v_item is null then
    raise exception 'That is not one of this season''s BoEs. Click the item box and pick one from the list.';
  end if;

  return query select public.record_boe_found(p_team_id, v_player_id, v_finder, v_item, p_track, p_note, p_donate,
    p_upgrade_rank, p_discord_id), v_item, v_finder;
end $function$;
