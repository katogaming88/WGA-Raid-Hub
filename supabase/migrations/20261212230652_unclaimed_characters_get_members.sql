-- #1485: every character on a roster belongs to a Member.
--
-- The current site lets an officer add a character nobody has claimed
-- (players.team_member_id null). Immolation set up most of its roster that
-- way, and the Sandbox's 20 fake raiders are made the same way. The new site
-- is built around Members (#1355), and a character with no Member showed on
-- its Roster with no menu, so nobody could claim, assign or remove it.
--
-- Decided with Kat (2026-10-07, 2026-12-12):
--   * Each unclaimed character sits under an unclaimed Member (a bare names
--     row) carrying it: players.name_id. Whoever claims that Member, or is
--     assigned it, gets the character with its attendance and loot history.
--   * A raider who claims the character itself (Battle.net import, or Claim
--     on the current site) gets its Member too. If they already hold a
--     Member on that team, the now-empty one is removed.
--   * Converted now, not at the switch: today's unclaimed characters below,
--     and any made later get their Member as they are made, since the
--     current site keeps making them until the switch.
--
-- name_id means something only while the character is unclaimed: once
-- team_member_id is set, the membership owns the character and name_id is
-- cleared. An archived character keeps its name_id, so re-adding it puts it
-- back under the same Member.

alter table public.players add column name_id integer;

-- The pair key, so a character can only sit under a Member of its own team.
alter table public.names add constraint names_id_team_id_key unique (id, team_id);

alter table public.players
  add constraint players_name_id_fkey foreign key (name_id, team_id)
  references public.names (id, team_id) on delete set null (name_id);

create index players_name_id_idx on public.players (name_id) where name_id is not null;

comment on column public.players.name_id is
  'The unclaimed Member (bare names row) carrying this character while nobody has claimed it (#1485). Set by players_unclaimed_get_member, which makes the Member when an active character has neither a membership nor a Member; cleared once team_member_id is set. Claiming or being assigned the Member hands its characters to that membership (names_hand_over_characters); claiming the character hands over the Member (players_claim_takes_member).';

-- A label no one on the team has: the character's first name, else the
-- whole name-realm, else that with a number after it. Volatile, so a bulk
-- update sees the Members made for the rows before it.
create function public.free_name_label(p_team_id integer, p_name_realm text)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_label text := btrim(split_part(p_name_realm, '-', 1));
  v_n integer := 1;
begin
  if v_label = '' then
    v_label := btrim(p_name_realm);
  end if;
  if exists (select 1 from public.names where team_id = p_team_id and lower(btrim(label)) = lower(v_label)) then
    v_label := btrim(p_name_realm);
  end if;
  while exists (select 1 from public.names where team_id = p_team_id
                  and lower(btrim(label)) = lower(case when v_n = 1 then v_label else v_label || ' ' || v_n end)) loop
    v_n := v_n + 1;
  end loop;
  return case when v_n = 1 then v_label else v_label || ' ' || v_n end;
end;
$$;

revoke all on function public.free_name_label(integer, text) from public, anon, authenticated;

-- Before a character is written: a claimed one drops name_id, and an active
-- unclaimed one with no Member gets a new unclaimed Member named after it.
-- Security definer, since an officer adding a character on the current site
-- writes no names rows of their own, and a trigger function is never called
-- directly. It runs on every write, not only when these columns change.
create function public.players_unclaimed_get_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_holder integer;
  v_constraint text;
  v_tries integer := 0;
begin
  -- A character moved to another team leaves its old team's Member behind.
  if tg_op = 'UPDATE' and new.team_id is distinct from old.team_id then
    new.name_id := null;
  end if;

  -- Put under a Member someone has already claimed: the character goes to
  -- that membership, as it would had the Member been claimed after.
  if new.team_member_id is null and new.name_id is not null then
    select team_member_id into v_holder
      from public.names where id = new.name_id and team_id = new.team_id;
    if not found then
      raise exception 'That Member is not on this team';
    end if;
    new.team_member_id := v_holder;
  end if;

  if new.team_member_id is not null then
    new.name_id := null;
    return new;
  end if;
  if new.name_id is not null or new.archived_at is not null then
    return new;
  end if;

  -- An insert that meets a character already on the team (the on conflict
  -- in add_signup_to_roster()) makes no Member: it borrows that row's owner,
  -- only so the checks pass before the insert turns into an update of that
  -- row, which keeps its own. One with neither (archived, its Member since
  -- deleted) still gets a Member below, which the update leaves unused: an
  -- empty Member an officer can delete.
  if tg_op = 'INSERT' then
    select p.team_member_id, p.name_id into new.team_member_id, new.name_id
      from public.players p
     where p.team_id = new.team_id and p.name_realm_key = lower(replace(new.name_realm, ' ', ''));
    if new.team_member_id is not null or new.name_id is not null then
      return new;
    end if;
  end if;

  -- Two characters added at once can pick the same name: the second waits on
  -- the first, then picks again, seeing it.
  loop
    begin
      insert into public.names (team_id, label)
      values (new.team_id, public.free_name_label(new.team_id, new.name_realm))
      returning id into new.name_id;
      return new;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      v_tries := v_tries + 1;
      if v_constraint is distinct from 'names_team_id_label_key' or v_tries >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.players_unclaimed_get_member() from public, anon, authenticated;

create trigger players_unclaimed_get_member
  before insert or update on public.players
  for each row execute function public.players_unclaimed_get_member();

-- After a character is claimed by itself: its Member goes to the same
-- membership, which brings any other character under it along
-- (names_hand_over_characters). If that membership already holds a Member,
-- the old Member's other characters, archived ones too, are the same
-- person's, so they go to the membership as well, and the emptied Member is
-- removed. Two claims by one raider at the same moment end the same way:
-- the second waits on the first's Member and then takes this path.
create function public.players_claim_takes_member()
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
    update public.names set team_member_id = new.team_member_id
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

revoke all on function public.players_claim_takes_member() from public, anon, authenticated;

create trigger players_claim_takes_member
  after update of team_member_id on public.players
  for each row
  when (old.team_member_id is null and new.team_member_id is not null and old.name_id is not null)
  execute function public.players_claim_takes_member();

-- After a Member is claimed or assigned: every character it carries, active
-- or archived, goes to that membership.
create function public.names_hand_over_characters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.players
     set team_member_id = new.team_member_id
   where name_id = new.id and team_member_id is null;
  return null;
end;
$$;

revoke all on function public.names_hand_over_characters() from public, anon, authenticated;

create trigger names_hand_over_characters
  after update of team_member_id on public.names
  for each row
  when (old.team_member_id is null and new.team_member_id is not null)
  execute function public.names_hand_over_characters();

-- A Member carrying an active character can't be deleted (Kat, 2026-12-12:
-- the Roster hides Delete there; the character comes off the roster first).
-- Without this the foreign key would clear name_id and the trigger above
-- would quietly make a new Member. Deleting the team itself still cascades:
-- by then its row is gone.
create function public.names_keep_carrying_member()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (select 1 from public.players where name_id = old.id and archived_at is null)
     and exists (select 1 from public.teams where id = old.team_id) then
    raise exception 'This Member still has a character on the roster. Remove the character first.';
  end if;
  return old;
end;
$$;

revoke all on function public.names_keep_carrying_member() from public, anon, authenticated;

create trigger names_keep_carrying_member
  before delete on public.names
  for each row execute function public.names_keep_carrying_member();

-- The Battle.net import links each of a raider's unclaimed characters in
-- turn. Linking one now hands over its Member, which can bring a later one in
-- the same import along, so a later link that finds nothing to change checks
-- whether the character is already the caller's before calling it someone
-- else's.
CREATE OR REPLACE FUNCTION public.link_battlenet_roster_characters(p_person_id integer, p_characters jsonb)
 RETURNS TABLE(player_id integer, team_id integer, name_realm text, outcome text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_discord_id text;
  v_row record;
  v_member_id integer;
  v_member_archived_at timestamptz;
begin
  select discord_id into v_discord_id from people where id = p_person_id;
  if not found then
    raise exception 'No person with id %', p_person_id;
  end if;

  for v_row in
    select p.id, p.team_id, p.name_realm, p.team_member_id, tm.person_id as holder, tm.archived_at as holder_archived_at
      from players p
      left join team_members tm on tm.id = p.team_member_id
     where p.archived_at is null
       and p.name_realm_key in (
         select lower(replace((c ->> 'name') || '-' || (c ->> 'realm'), ' ', ''))
           from jsonb_array_elements(coalesce(p_characters, '[]'::jsonb)) c
       )
     order by p.team_id, p.name_realm
  loop
    player_id := v_row.id;
    team_id := v_row.team_id;
    name_realm := v_row.name_realm;

    if v_row.team_member_id is not null then
      outcome := case
                   when v_row.holder <> p_person_id then 'claimed_by_someone_else'
                   when v_row.holder_archived_at is not null then 'membership_ended'
                   else 'already_yours'
                 end;
      return next;
      continue;
    end if;

    -- for share, as claim_character() holds it: an archive cannot slip in
    -- between this check and the link (#1401).
    select tm.id, tm.archived_at into v_member_id, v_member_archived_at
      from team_members tm
     where tm.team_id = v_row.team_id and tm.person_id = p_person_id
       for share;

    if v_member_archived_at is not null then
      outcome := 'membership_ended';
      return next;
      continue;
    end if;

    if v_member_id is null then
      if v_discord_id is null then
        outcome := 'needs_discord';
        return next;
        continue;
      end if;
      insert into team_members (team_id, discord_id, role)
      values (v_row.team_id, v_discord_id, 'raider')
      returning id into v_member_id;
    end if;

    -- The same guard claim_character() rides on: the write only lands on a row
    -- still unclaimed, so a claim racing this one cannot be overwritten.
    update players set team_member_id = v_member_id
     where id = v_row.id and team_member_id is null;

    if not found then
      -- An earlier character in this import may have brought this one along
      -- with its Member (#1485): it is the caller's now, not someone else's.
      perform 1 from players p where p.id = v_row.id and p.team_member_id = v_member_id;
    end if;
    outcome := case when found then 'linked' else 'claimed_by_someone_else' end;
    return next;
  end loop;
end;
$function$;

-- Today's unclaimed characters: setting name_id to null runs the trigger
-- above, which gives each active one its Member.
update public.players set name_id = null
 where team_member_id is null and archived_at is null;

-- The rule, now that every row keeps it: an active character belongs to a
-- membership or to an unclaimed Member, never both.
alter table public.players
  add constraint players_active_character_has_member
  check (archived_at is not null or team_member_id is not null or name_id is not null),
  add constraint players_member_or_name
  check (team_member_id is null or name_id is null);
