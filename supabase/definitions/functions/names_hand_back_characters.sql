-- Function public.names_hand_back_characters: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.names_hand_back_characters()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_member_id integer := old.team_member_id;
  v_ids integer[] := old.claimed_player_ids;
begin
  -- Held against a character being added to this person at the same moment,
  -- which would otherwise miss that they no longer have a Member.
  perform 1 from public.team_members where id = v_member_id for share;

  -- One removed claim per person, so the notice names the latest.
  update public.names set claim_removed_member_id = null
   where claim_removed_member_id = v_member_id and id <> new.id;
  update public.names set claimed_player_ids = null, claim_removed_member_id = v_member_id
   where id = new.id;

  -- With the change, not after it, so neither lands without the other. No one
  -- signed in means a repair by hand, which write_audit_log() would refuse.
  if auth.uid() is not null then
    perform public.write_audit_log(new.team_id, 'Name Claim Removed', 'names', new.id,
      jsonb_build_object('label', new.label, 'team_member_id', v_member_id));
  end if;

  -- Someone who has left keeps their archived characters (#941).
  if exists (select 1 from public.team_members where id = v_member_id and archived_at is not null) then
    return null;
  end if;

  -- Nothing recorded: the Member was made for its holder, or claimed before
  -- this was kept. Every active character it shows stays on it.
  if v_ids is null then
    select coalesce(array_agg(id), '{}') into v_ids
      from public.players
     where team_member_id = v_member_id and archived_at is null;
  end if;

  -- Every write below also asks that the person still holds the character:
  -- the list is written by the claim, and a character may have moved since.

  -- The characters before the swap requests, the order an archive and
  -- review_main_swap_request() take them in, so neither deadlocks with this.
  perform 1 from public.players p
   where p.id = any (v_ids) and p.team_member_id = v_member_id
   order by p.id
     for no key update;

  -- A waiting main swap from a character they no longer hold can't be
  -- approved, and would stop them asking for another.
  update public.main_swap_requests r
     set status = 'cancelled', reviewed_at = now(), reviewed_by = public.my_person_id(),
         officer_note = 'Claim removed'
    from public.players p
   where r.from_player_id = p.id and r.status = 'pending'
     and p.id = any (v_ids) and p.team_member_id = v_member_id;

  -- Active ones go back, and so does one that is archived only because the
  -- person swapped mains from it to one of their own, whatever became of that
  -- one since. The approval and the archive share one now(), so an older swap
  -- of a character restored and archived again doesn't count. Nor does a swap
  -- closed by the archive itself (cancel_waiting_main_swaps_on_archive): an
  -- officer removed that character. Coming back resets the officer's wishlist
  -- and BiS exceptions (#1618).
  update public.players p
     set team_member_id = null, name_id = new.id, archived_at = null,
         wishlist_allowed = p.wishlist_allowed and p.archived_at is null,
         bis_allowed = p.bis_allowed and p.archived_at is null
   where p.id = any (v_ids) and p.team_member_id = v_member_id
     and (p.archived_at is null
          or exists (select 1
                       from public.main_swap_requests r
                      where r.from_player_id = p.id and r.status = 'approved'
                        and r.reviewed_at = p.archived_at
                        and r.officer_note is distinct from 'Already on the roster'
                        and r.approved_player_id <> all (v_ids)));

  -- The other archived ones follow an active one. With none they belong to no
  -- one, so nobody claims the Member and takes their history (#1485).
  update public.players p
     set team_member_id = null,
         name_id = (select new.id where exists (
           select 1 from public.players a where a.name_id = new.id and a.archived_at is null))
   where p.id = any (v_ids) and p.team_member_id = v_member_id;

  -- A Member of their own for a character that stayed with them.
  perform public.give_member_name(v_member_id);
  return null;
end;
$function$;
