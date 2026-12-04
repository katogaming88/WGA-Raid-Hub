-- Function public.mark_equipped_bis_received: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.mark_equipped_bis_received()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
