-- #2346: Remove claim puts the Member back to how it was before the claim.
--
-- Claiming a Member hands its characters to the person
-- (names_hand_over_characters). Remove claim only cleared
-- names.team_member_id, so the characters stayed with whoever had claimed
-- them and the Member was left empty.
--
-- Decided with Kat (2026-12-29):
--   * The Member comes back unclaimed with the characters it had, so someone
--     else can claim it.
--   * A character the person added themselves stays with them, on a Member of
--     their own. With none, they stay on the team with no Member.
--   * They are told an officer removed the claim.
--   * A Member made for its holder (add yourself, or #2201's trigger) has no
--     claim to undo, so the whole row is what the officer is resetting: it
--     keeps every active character it shows.
--
-- names.team_member_id going from someone to no one is what runs it, so the
-- one update both frontends could make is the whole job.

alter table public.names
  add column claimed_player_ids integer[],
  add column claim_removed_member_id integer references public.team_members (id) on delete set null;

comment on column public.names.claimed_player_ids is
  'The characters that came with the current claim (#2346), so Remove claim knows which to hand back. Null on an unclaimed Member, on one made for its holder, and on one claimed before this column existed.';
comment on column public.names.claim_removed_member_id is
  'The membership whose claim on this Member an officer last removed (#2346). The app tells that person while they hold no Member on the team. At most one row per membership.';

create index names_claim_removed_member_id_idx
  on public.names (claim_removed_member_id) where claim_removed_member_id is not null;

-- As #1485 wrote it, and now it keeps which characters it handed over.
create or replace function public.names_hand_over_characters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids integer[];
begin
  with moved as (
    update public.players
       set team_member_id = new.team_member_id
     where name_id = new.id and team_member_id is null
    returning id
  )
  select array_agg(id) into v_ids from moved;

  -- claimed_player_ids already holds the character when the character itself
  -- was claimed (players_claim_takes_member).
  update public.names
     set claimed_player_ids = coalesce(new.claimed_player_ids, '{}') || coalesce(v_ids, '{}')
   where id = new.id;
  return null;
end;
$$;

-- As #1485 wrote it, and now the claimed character is kept with the Member it
-- brought along.
create or replace function public.players_claim_takes_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.names where id = old.name_id and team_member_id is null) then
    return null;
  end if;
  begin
    update public.names set team_member_id = new.team_member_id, claimed_player_ids = array[new.id]
     where id = old.name_id
       and not exists (select 1 from public.names where team_member_id = new.team_member_id);
    if found then
      return null;
    end if;
  exception when unique_violation then
    null;
  end;
  update public.players set team_member_id = new.team_member_id
   where name_id = old.name_id and team_member_id is null;
  delete from public.names where id = old.name_id;
  return null;
end;
$$;

create function public.names_hand_back_characters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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
$$;

revoke all on function public.names_hand_back_characters() from public, anon, authenticated;

create trigger names_hand_back_characters
  after update of team_member_id on public.names
  for each row
  when (old.team_member_id is not null and new.team_member_id is null)
  execute function public.names_hand_back_characters();

comment on column public.players.archived_at is
  'Set when the character leaves the roster: archive_player() (the Roster tab''s Remove, with a reason), Archive Member (archive_team_member()), a main swap''s old character (add_signup_to_roster(), review_main_swap_request()) or the season-start job. Cleared when an officer brings it back (restore_player(), add_signup_to_roster(), an approved main swap onto it in review_main_swap_request()), when an officer removes the claim it came with after its person swapped mains from it (names_hand_back_characters(), #2346), or its owner rejoins through the invite link (team_invite_link_join()). Also set on insert for a placeholder row: import_rclc_loot() and the import scripts add a character already removed for a loot name that matches nobody on the roster. A direct change from the site is refused (players_archived_at_through_functions, #1434).';
