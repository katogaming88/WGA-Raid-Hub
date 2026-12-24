-- #1745: a raider reports a BoE they found from Discord with /boe found.
--
-- The bot has no signed-in user: discord-interactions runs on the service
-- role and names the raider by their Discord account, as /raider received
-- does (#1744). So the report rules move out of submit_boe_found() into one
-- inner function both paths call.
--
-- 1. record_boe_found(): the rules and the insert, for a roster character and
--    a finder's Discord id the caller has already worked out. Not callable by
--    any client role.
-- 2. submit_boe_found(): unchanged for both sites; it passes on the signed-in
--    account's Discord id.
-- 3. boe_season_items() and discord_boe_characters(): what the command's item
--    and character boxes list, and what a report is checked against.
-- 4. discord_submit_boe_found(): the report itself, always for one of the
--    raider's own characters.
-- 5. The finder_discord_id column's description names the new path.
-- All of 1, 3 and 4 are for the service role only.

-- 1.
create function public.record_boe_found(
  p_team_id integer, p_player_id integer, p_name_realm text, p_item_name text, p_track text, p_note text, p_donate boolean,
  p_upgrade_rank text, p_finder_discord_id text)
 returns integer
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_item_id integer;
  v_item_name text;
  v_season text;
  v_rank text;
  v_id integer;
begin
  if trim(coalesce(p_name_realm, '')) = '' then
    raise exception 'Character name is required';
  end if;
  if trim(coalesce(p_item_name, '')) = '' then
    raise exception 'Item name is required';
  end if;
  if p_track is null then
    raise exception 'Track is required';
  end if;
  if p_track <> all (array['Champion', 'Hero', 'Myth']) then
    raise exception 'Unknown track: %', p_track;
  end if;
  v_rank := nullif(regexp_replace(coalesce(p_upgrade_rank, ''), '\s', '', 'g'), '');
  if v_rank is null then
    raise exception 'Upgrade rank is required';
  end if;
  if v_rank <> all (array['1/6', '2/6', '3/6', '4/6', '5/6', '6/6']) then
    raise exception 'Upgrade rank must be one of 1/6 to 6/6';
  end if;

  select i.id, i.name into v_item_id, v_item_name
  from public.items i
  where i.is_boe and lower(i.name) = lower(trim(p_item_name));

  v_season := public.current_season();

  insert into public.boe_items (team_id, player_id, finder_name, finder_discord_id, item_id, item_name, track, upgrade_rank, season, note, payout_donated)
  values (p_team_id, p_player_id, trim(p_name_realm), p_finder_discord_id, v_item_id, coalesce(v_item_name, trim(p_item_name)), p_track, v_rank,
          v_season, nullif(trim(coalesce(p_note, '')), ''), coalesce(p_donate, false))
  returning boe_items.id into v_id;

  return v_id;
end $function$;

revoke all on function public.record_boe_found(integer, integer, text, text, text, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.record_boe_found(integer, integer, text, text, text, text, boolean, text, text) to service_role;

-- 2.
create or replace function public.submit_boe_found(p_team_id integer, p_name_realm text, p_item_name text, p_track text default null::text, p_note text default null::text, p_donate boolean default false, p_upgrade_rank text default null::text)
 returns integer
 language sql
 security definer
 set search_path to 'public'
as $function$
  select public.record_boe_found(p_team_id,
    (select p.id from public.players p
     where p.team_id = p_team_id and p.name_realm = trim(p_name_realm) and p.archived_at is null),
    p_name_realm, p_item_name, p_track, p_note, p_donate, p_upgrade_rank,
    public.current_discord_id())
$function$;

-- 3.
-- The live season's BoEs plus any with no raid, or every BoE while the season
-- has no raids recorded: the form's rule (boeSeasonCatalog() in app/src/boe/boe.ts).
create function public.boe_season_items()
 returns table(item_name text)
 language sql
 stable
 set search_path to 'public'
as $function$
  with zones as (select z.wcl_zone_id from public.raid_zones z where z.season = public.current_season())
  select i.name
  from public.items i
  where i.is_boe
    and (i.wcl_zone_id is null or not exists (select 1 from zones) or i.wcl_zone_id in (select wcl_zone_id from zones))
  order by i.name
$function$;

revoke all on function public.boe_season_items() from public, anon, authenticated;
grant execute on function public.boe_season_items() to service_role;

-- The raider's own characters: the ones on this team's roster, then the ones
-- saved from their Battle.net, so an alt that isn't on the roster can be the
-- finder. player_id is null for those, even when someone else holds that name
-- on the roster. Nothing for someone who isn't on the team.
create function public.discord_boe_characters(p_discord_id text, p_team_id integer)
 returns table(name_realm text, player_id integer)
 language sql
 stable
 set search_path to 'public'
as $function$
  with member as (
    select tm.id, tm.person_id
    from public.team_members tm
    join public.people pe on pe.id = tm.person_id
    where pe.discord_id = p_discord_id and tm.team_id = p_team_id and tm.archived_at is null
  ),
  roster as (
    select p.id, p.name_realm, p.name_realm_key
    from public.players p
    join member m on m.id = p.team_member_id
    where p.team_id = p_team_id and p.archived_at is null
  )
  select r.name_realm, r.id from roster r
  union all
  select c.name_realm, null
  from public.characters c
  join member m on m.person_id = c.person_id
  where c.game = 'retail' and not exists (select 1 from roster r where r.name_realm_key = c.name_realm_key)
  order by 2 nulls last, 1
$function$;

revoke all on function public.discord_boe_characters(text, integer) from public, anon, authenticated;
grant execute on function public.discord_boe_characters(text, integer) to service_role;

-- 4.
create function public.discord_submit_boe_found(
  p_discord_id text, p_team_id integer, p_item text, p_track text, p_upgrade_rank text,
  p_character text default null, p_note text default null, p_donate boolean default false)
 returns table(id integer, item text, finder text)
 language plpgsql
 set search_path to 'public'
as $function$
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

revoke all on function public.discord_submit_boe_found(text, integer, text, text, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.discord_submit_boe_found(text, integer, text, text, text, text, text, boolean)
  to service_role;

-- 5.
comment on column public.boe_items.finder_discord_id is
  'Discord id of the signed-in account that submitted the find, stamped by submit_boe_found(), or by discord_submit_boe_found() (#1745) and never client-supplied (#889); null for a signed-out submit. Backfilled from the player chain for rows whose player reached a member.';
