-- #1934: the gear sync marks an equipped BiS wishlist item as received.
--
-- When blizzard-gear-sync writes a player_equipped_gear row, any BiS pick on
-- that raider's wishlist for the item they are wearing gets an approved
-- self_received_requests row with source 'Gear sync', so the profile shows it
-- as received without the raider reporting it. Kat, 2026-12-04: no officer
-- review, it goes straight through.
--
-- - Items match by Blizzard id (items.wow_item_id = the gear row's). A tier
--   token matches through the piece it becomes in the current season's
--   tier_token_map rows.
-- - It only adds. The gear row changing or going away never touches a
--   receipt, so taking an item off never un-marks it.
-- - A receipt is skipped when the raider already has a pending or approved
--   one for the item at the same or a higher track, so the daily re-sync of
--   the same gear adds nothing and an upgrade to a higher track adds one row.
-- - The receipt's slot is the wishlist item's catalog slot, the one the
--   profile's BiS row matches receipts by, and its track only one the table
--   accepts (Champion, Hero, Myth); a lower track is saved with none.
-- - Like Mark Received, a receipt is gear from outside guild raids, so it is
--   never guild loot and never counts toward loot counts.
--
-- - Only this season's wishlist picks match (Kat, 2026-12-04): an old
--   season's pick still worn is left alone.
-- - A receipt an officer rejects or deletes comes back at the next sync while
--   the item is still worn (Kat, 2026-12-04): the raider is wearing it.
--
-- A trigger rather than a call from the Edge Function: the sweep writes with
-- the service role and an officer's sync with the officer's own token, and
-- both reach this table. self_received_requests takes no direct inserts, so
-- the function is security definer; it takes no identity, since it only acts
-- on the row the write already made, and nobody can call it directly.
--
-- It locks the player row before its check, so a Mark Received (which takes
-- the row for update) or a second sync for the same raider finishes first
-- and its receipt is seen. "For no key update", not "for update": the gear
-- rows being written hold a key-share lock on the same player row through
-- their foreign key, and a full update lock would wait on (and could
-- deadlock with) another slot's insert in the same sync.
-- Every receipt it adds gets an audit row: an officer's sync names the
-- officer as the actor, the nightly sweep has no caller and is marked
-- automatic, as other scheduled jobs are (#1608). Kat, 2026-12-04.
create function public.mark_equipped_bis_received()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_track text := case when new.track in ('Champion', 'Hero', 'Myth') then new.track end;
  v_rank integer := coalesce(array_position(array['Champion', 'Hero', 'Myth'], new.track), 0);
begin
  if new.wow_item_id is null then
    return new;
  end if;

  perform 1 from public.players p where p.id = new.player_id for no key update;

  with added as (
  insert into public.self_received_requests (team_id, player_id, self_item_id, track, source, slot, status)
  select distinct new.team_id, new.player_id, i.id, v_track, 'Gear sync', i.slot, 'approved'
    from public.item_preferences ip
    join public.items i on i.id = ip.item_id
   where ip.player_id = new.player_id
     and ip.status = 'bis'
     and ip.season = public.current_season()
     and (
       i.wow_item_id = new.wow_item_id
       or exists (
         select 1
           from public.tier_token_map ttm
           join public.items piece on piece.id = ttm.resolved_item_id
          where ttm.token_item_id = i.id
            and ttm.season = public.current_season()
            and piece.wow_item_id = new.wow_item_id
       )
     )
     and not exists (
       select 1
         from public.self_received_requests r
        where r.player_id = new.player_id
          and r.self_item_id = i.id
          and r.status in ('pending', 'approved')
          and coalesce(array_position(array['Champion', 'Hero', 'Myth'], r.track), 0) >= v_rank
     )
  returning self_item_id, track
  )
  insert into public.audit_log (team_id, actor_id, automatic, action, target_type, target_id, detail)
  select new.team_id, auth.uid(), auth.uid() is null, 'Self-Received Gear Sync', 'players', new.player_id,
         jsonb_build_object('item', i.name, 'track', a.track, 'source', 'Gear sync')
    from added a
    join public.items i on i.id = a.self_item_id;

  return new;
end;
$function$;

revoke all on function public.mark_equipped_bis_received() from public, anon, authenticated;

create trigger player_equipped_gear_marks_bis_received
  after insert or update of wow_item_id, track on public.player_equipped_gear
  for each row execute function public.mark_equipped_bis_received();
