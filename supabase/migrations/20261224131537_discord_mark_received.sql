-- #1744: a raider marks an item received from Discord with /raider received.
--
-- The bot has no signed-in user: discord-interactions runs on the service
-- role and names the raider by their Discord account, the way
-- discord_set_leave() does (#1985). So the report rules move out of
-- submit_self_received() into one inner function both paths call.
--
-- 1. record_self_received(): the rules, the audit row and the officers'
--    notice, for a person the caller has already identified. Not callable by
--    any client role.
-- 2. submit_self_received(): unchanged for both sites; it passes on the
--    signed-in caller.
-- 3. discord_character(), self_received_choices(), discord_received_items():
--    the raider's character on a team, the items it can report this season,
--    and what the command's item box lists.
-- 4. discord_submit_self_received(): the report itself. Always the raider's
--    own character, found from their Discord account.
-- All of 1, 3 and 4 are for the service role only.

-- 1.
create function public.record_self_received(
  p_team_id integer, p_name_realm text, p_item_name text, p_track text, p_source text, p_note text, p_slot text,
  p_myth_top boolean, p_person_id integer, p_actor_uid uuid)
 returns table(id integer, auto_approved boolean)
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_player_id integer;
  v_item_id integer;
  v_existing_status text;
  v_track_label text := case p_track
    when 'Myth' then case when p_myth_top then ' at Mythic 9/6' else ' at Mythic' end when 'Hero' then ' at Heroic' when 'Champion' then ' on the Champion track'
    else '' end;
  v_auto_approved boolean := false;
  v_request_id integer;
begin
  select p.id into v_player_id
  from public.players p
  where p.team_id = p_team_id and p.name_realm = p_name_realm and p.archived_at is null
  for update;
  if not found then
    raise exception 'Character not found on roster';
  end if;

  if coalesce(p_source, '') = 'Other' and btrim(coalesce(p_note, '')) = '' then
    raise exception 'Say where the item came from in the note. An officer reviews Other reports.';
  end if;

  select i.id into v_item_id from public.items i where i.name = p_item_name;
  if not found then
    raise exception 'Unknown item: %', p_item_name;
  end if;

  -- 9/6 is a Mythic copy of an item a Mythic kill drops at 9/6 (#2086).
  if coalesce(p_myth_top, false)
    and (p_track is distinct from 'Myth' or not (select i.drops_myth_top from public.items i where i.id = v_item_id)) then
    raise exception 'Only a Mythic item from a boss that drops 9/6 can be marked 9/6.';
  end if;

  select r.status into v_existing_status
  from public.self_received_requests r
  where r.player_id = v_player_id
    and r.self_item_id = v_item_id
    and r.slot is not distinct from nullif(p_slot, '')
    and r.track is not distinct from p_track
    and r.myth_top = coalesce(p_myth_top, false)
    and r.status in ('pending', 'approved')
  order by r.status
  limit 1;
  if v_existing_status = 'approved' then
    raise exception 'This item is already marked received% for this character.', v_track_label;
  elsif v_existing_status = 'pending' then
    raise exception 'You already reported this item%. It is waiting for an officer to review it.', v_track_label;
  end if;

  if p_person_id is not null
    and coalesce(p_source, '') <> 'Other'
    and (coalesce(p_source, '') = 'Pug raid' or coalesce(p_note, '') !~* '\yraid\y') then
    select true into v_auto_approved
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id
    where p.id = v_player_id and tm.person_id = p_person_id and tm.archived_at is null;
  end if;

  insert into public.self_received_requests
    (team_id, player_id, self_item_id, track, myth_top, source, note, slot, status)
  values
    (p_team_id, v_player_id, v_item_id, p_track, coalesce(p_myth_top, false), nullif(p_source, ''), nullif(p_note, ''),
     nullif(p_slot, ''),
     case when coalesce(v_auto_approved, false) then 'approved' else 'pending' end)
  returning self_received_requests.id into v_request_id;

  if coalesce(v_auto_approved, false) then
    insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
    values (
      p_team_id,
      p_actor_uid,
      'Self-Received Auto-Approved',
      'players',
      v_player_id,
      jsonb_build_object('item', p_item_name, 'track', p_track, 'myth_top', coalesce(p_myth_top, false), 'source', p_source)
        -- Someone who has only used Discord has no account to name as the actor.
        || case when p_actor_uid is null then jsonb_build_object('person_id', p_person_id) else '{}'::jsonb end
    );
  else
    -- Only a report an officer has to review goes to Discord.
    perform queue_discord_post(p_team_id, 'officer_requests', 'selfreceived', jsonb_build_object(
      'player', p_name_realm, 'item', p_item_name, 'slot', nullif(p_slot, ''),
      'source', nullif(p_source, ''), 'notes', nullif(p_note, '')));
  end if;

  return query select v_request_id, coalesce(v_auto_approved, false);
end $function$;

revoke all on function public.record_self_received(integer, text, text, text, text, text, text, boolean, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.record_self_received(integer, text, text, text, text, text, text, boolean, integer, uuid) to service_role;

-- 2.
create or replace function public.submit_self_received(p_team_id integer, p_name_realm text, p_item_name text, p_track text default null::text, p_source text default null::text, p_note text default null::text, p_slot text default null::text, p_myth_top boolean default false)
 returns table(id integer, auto_approved boolean)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  return query select r.id, r.auto_approved
    from public.record_self_received(p_team_id, p_name_realm, p_item_name, p_track, p_source, p_note, p_slot,
                                     p_myth_top, public.my_person_id(), auth.uid()) r;
end $function$;

-- 3.
create function public.discord_character(p_discord_id text, p_team_id integer)
 returns integer
 language sql
 stable
 set search_path to 'public'
as $function$
  select p.id
  from public.people pe
  join public.team_members tm on tm.person_id = pe.id and tm.archived_at is null
  join public.players p on p.team_member_id = tm.id and p.archived_at is null
  where pe.discord_id = p_discord_id and p.team_id = p_team_id
  order by p.id
  limit 1
$function$;

revoke all on function public.discord_character(text, integer) from public, anon, authenticated;
grant execute on function public.discord_character(text, integer) to service_role;

-- What a character can report in the live season, as the profile offers it
-- (inSeason() and lootPriority() in app/src/profile/lootPriority.ts): raid
-- items by their raid, dungeon and crafted ones by their season or expansion,
-- a tier token under the name of the piece it becomes for the raider's class.
-- A stand-in (M+, Crafted, Catalyst) is there only for the slots the raider
-- picked it for. `pick` is the wishlist mark: bis, ok (a sidegrade) or null.
create function public.self_received_choices(p_player_id integer)
 returns table(item_name text, shown_name text, slot text, is_placeholder boolean, pick text)
 language sql
 stable
 set search_path to 'public'
as $function$
  with season as (
    select s.code, s.expansion from public.seasons s where s.code = public.current_season()
  ),
  me as (
    select cs.class
    from public.players p
    left join public.classes_specs cs on cs.id = p.class_spec_id
    where p.id = p_player_id
  ),
  picks as (
    select ip.item_id, ip.slot, ip.status
    from public.item_preferences ip
    join season on season.code = ip.season
    where ip.player_id = p_player_id and ip.status in ('bis', 'ok')
  )
  select i.name, coalesce(piece.name, i.name), i.slot, false,
    -- 'bis' sorts before 'ok'.
    (select min(k.status) from picks k where k.item_id = i.id)
  from public.items i
  cross join season
  cross join me
  left join public.tier_token_map t on t.token_item_id = i.id and t.season = season.code and t.class = me.class
  left join public.items piece on piece.id = t.resolved_item_id
  where not i.is_placeholder
    and case when i.source in ('dungeon', 'crafted')
      then i.expansion = season.expansion
        or exists (select 1 from public.item_seasons s where s.item_id = i.id and s.season = season.code)
      else i.wcl_zone_id is null
        or exists (select 1 from public.raid_zones z where z.wcl_zone_id = i.wcl_zone_id and z.season = season.code)
      end
    -- Not another class's token, nor the pieces: the token stands for them.
    and (t.id is not null or not exists (
      select 1 from public.tier_token_map o
      where o.season = season.code and i.id in (o.token_item_id, o.resolved_item_id)))
  union all
  select i.name, i.name, k.slot, true, min(k.status)
  from picks k
  join public.items i on i.id = k.item_id
  where i.is_placeholder and k.slot is not null
  group by i.name, k.slot
$function$;

revoke all on function public.self_received_choices(integer) from public, anon, authenticated;
grant execute on function public.self_received_choices(integer) to service_role;

-- The item box: the raider's wishlist items before they type, then every item
-- of the season with what they typed in its name. Spaces, capitals and
-- punctuation don't matter. 25 is the most Discord shows.
create function public.discord_received_items(p_discord_id text, p_team_id integer, p_search text default null)
 returns table(item_name text, shown_name text, slot text, is_placeholder boolean)
 language sql
 stable
 set search_path to 'public'
as $function$
  with typed as (
    select regexp_replace(lower(coalesce(p_search, '')), '[^a-z0-9]+', '', 'g') as word
  ),
  choices as (
    select c.*,
      regexp_replace(lower(c.shown_name), '[^a-z0-9]+', '', 'g') as shown_word,
      regexp_replace(lower(c.item_name), '[^a-z0-9]+', '', 'g') as item_word
    from public.self_received_choices(public.discord_character(p_discord_id, p_team_id)) c
  )
  select c.item_name, c.shown_name, c.slot, c.is_placeholder
  from choices c
  cross join typed t
  where case when t.word = '' then c.pick is not null
    else strpos(c.shown_word, t.word) > 0 or strpos(c.item_word, t.word) > 0 end
  order by c.pick nulls last, (t.word <> '' and strpos(c.shown_word, t.word) = 1) desc,
    array_position(array['Head', 'Neck', 'Shoulder', 'Back', 'Chest', 'Wrist', 'Hands', 'Waist', 'Legs', 'Feet',
      'Finger', 'Finger 1', 'Finger 2', 'Trinket', 'Trinket 1', 'Trinket 2', 'Weapon', 'One-Hand', 'Two-Hand',
      'Ranged', 'Off Hand', 'Held In Off-hand'], c.slot),
    c.shown_name
  limit 25
$function$;

revoke all on function public.discord_received_items(text, integer, text) from public, anon, authenticated;
grant execute on function public.discord_received_items(text, integer, text) to service_role;

-- 4.
create function public.discord_submit_self_received(
  p_discord_id text, p_team_id integer, p_item text, p_track text, p_source text, p_note text default null,
  p_slot text default null, p_myth_top boolean default false)
 returns table(item text, slot text, auto_approved boolean)
 language plpgsql
 set search_path to 'public'
as $function$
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

revoke all on function public.discord_submit_self_received(text, integer, text, text, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.discord_submit_self_received(text, integer, text, text, text, text, text, boolean)
  to service_role;
