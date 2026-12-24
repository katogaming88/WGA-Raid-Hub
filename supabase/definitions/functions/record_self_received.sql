-- Function public.record_self_received: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.record_self_received(p_team_id integer, p_name_realm text, p_item_name text, p_track text, p_source text, p_note text, p_slot text, p_myth_top boolean, p_person_id integer, p_actor_uid uuid)
 RETURNS TABLE(id integer, auto_approved boolean)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
