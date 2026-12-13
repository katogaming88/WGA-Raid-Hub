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
-- cleared. When an unclaimed Member's last active character is archived, the
-- Member is deleted with it (Kat, 2026-12-13), so nobody can claim it and take
-- the archived character's history; re-adding the character makes a new one.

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

  -- name_id only ever names an unclaimed Member of the character's team. A
  -- claimed one is refused rather than followed: linking the character to
  -- that membership is a team_member_id write, which runs the triggers that
  -- watch it (Viserio, lineup alts, the no-character notice).
  if new.team_member_id is null and new.name_id is not null
     and (tg_op = 'INSERT' or new.name_id is distinct from old.name_id) then
    select team_member_id into v_holder
      from public.names where id = new.name_id and team_id = new.team_id;
    if not found then
      raise exception 'That Member is not on this team';
    end if;
    if v_holder is not null then
      raise exception 'That Member has been claimed. Link the character to them instead.';
    end if;
  end if;

  if new.team_member_id is not null then
    new.name_id := null;
    return new;
  end if;
  if new.name_id is not null or new.archived_at is not null then
    return new;
  end if;

  -- An insert that meets a character already on the team (the on conflict
  -- in add_signup_to_roster() and recruit_trial_start()) makes no Member:
  -- the insert turns into an update of that row, which keeps its owner or,
  -- archived with none, gets a Member from this trigger on that update. The
  -- checks run on the inserted row before the conflict is found, so it
  -- borrows that row's owner, or with none is marked archived. No on conflict
  -- update may read excluded.team_member_id, excluded.name_id or
  -- excluded.archived_at from an insert that set none of them.
  if tg_op = 'INSERT' then
    -- Two adds of the same new character at once (a manual add and a signup
    -- add) take turns here, so the second sees the first's row and borrows
    -- its Member instead of making one that is left empty.
    perform pg_advisory_xact_lock(hashtext('players_unclaimed_get_member'),
                                  hashtext(new.team_id || ':' || lower(replace(new.name_realm, ' ', ''))));
    select p.team_member_id, p.name_id into new.team_member_id, new.name_id
      from public.players p
     where p.team_id = new.team_id and p.name_realm_key = lower(replace(new.name_realm, ' ', ''));
    if found then
      if new.team_member_id is null and new.name_id is null then
        new.archived_at := now();
      end if;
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
  when (old.team_member_id is null and new.team_member_id is not null and old.name_id is not null
        and new.team_id = old.team_id)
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

-- After an unclaimed character is archived: a Member left with no active
-- character is deleted, and the foreign key clears name_id on the archived
-- ones. Otherwise anyone signed in could claim it (claim_name) and take the
-- archived characters' loot and attendance history (the fresh-agent review on
-- PR #2136; Kat, 2026-12-13: remove it with the character). Re-adding the
-- character later makes a new Member, by the same name when it is free.
create function public.players_archive_drops_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The Member first, so two of its characters archived at once see each
  -- other: the second waits, then finds none active and deletes it.
  perform 1 from public.names where id = new.name_id for update;
  if not exists (select 1 from public.players where name_id = new.name_id and archived_at is null) then
    delete from public.names where id = new.name_id and team_member_id is null;
  end if;
  return null;
end;
$$;

revoke all on function public.players_archive_drops_member() from public, anon, authenticated;

create trigger players_archive_drops_member
  after update of archived_at on public.players
  for each row
  when (old.archived_at is null and new.archived_at is not null and new.name_id is not null)
  execute function public.players_archive_drops_member();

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

-- recruit_trial_start() inserts a recruit's character with no membership
-- when it isn't theirs, then compared excluded.team_member_id to the row it
-- met. players_unclaimed_get_member copies that row's owner into the insert
-- (so the checks pass before the conflict turns it into an update), which
-- would make the comparison always match and bring back someone else's
-- archived character (the fresh-agent review on PR #2136). It now compares
-- against the membership it meant to give. Nothing else compares
-- excluded.team_member_id with an insert that had none: every other caller
-- inserts with a membership.
CREATE OR REPLACE FUNCTION public.recruit_trial_start(p_application_id integer, p_actor integer)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_app recruit_applications;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_ends date;
  v_name text;
  v_class text;
  v_spec text;
  v_spec_id integer;
  v_theirs boolean;
  v_discord text;
  v_member integer;
  v_restored boolean := false;
  v_added integer;
  v_player integer;
begin
  v_app := recruit_lock(p_application_id, p_actor);
  if v_app.status not in ('waiting_on_officers', 'waiting_on_applicant') then
    raise exception 'Only an open recruit who isn''t on trial can start one';
  end if;
  select v_today + r.trial_days into v_ends from team_recruiting r where r.team_id = v_app.team_id;

  -- The character applied with, by its name now while it is still theirs
  -- (for an officer's ticket-only record, theirs by name); otherwise the copy
  -- taken when they applied, which goes on the roster unlinked, as the signup
  -- add does with a character that has moved to someone else.
  select c.name_realm, c.class_name, c.spec_name into v_name, v_class, v_spec
    from characters c
   where c.person_id = v_app.person_id
     and (c.id = v_app.character_id
          or (v_app.character_id is null and c.name_realm_key = lower(replace(v_app.name_realm, ' ', ''))))
   limit 1;
  v_theirs := found;
  if not v_theirs then
    v_name := v_app.name_realm;
    v_class := v_app.class_name;
    v_spec := v_app.spec_name;
  end if;
  select cs.id into v_spec_id from classes_specs cs where cs.class = v_class and cs.spec = v_spec;

  -- The membership, by the person: made or brought back as a raider, as
  -- through the invite link; a current one stays as it is. Making one needs
  -- their Discord id (team_members is keyed on it); a ticket-only recruit
  -- with neither goes on the roster unlinked, as an officer's hand add.
  if v_app.person_id is not null then
    select m.id, m.archived_at is not null into v_member, v_restored
      from team_members m
     where m.team_id = v_app.team_id and m.person_id = v_app.person_id
       for update;
    if v_member is null then
      select p.discord_id into v_discord from people p where p.id = v_app.person_id;
      if v_discord is not null then
        insert into team_members (team_id, discord_id, role)
        values (v_app.team_id, v_discord, 'raider')
        on conflict (team_id, person_id) do nothing
        returning id into v_added;
        v_member := v_added;
        -- An invite-link join in the same instant made it first.
        if v_member is null then
          select m.id, m.archived_at is not null into v_member, v_restored
            from team_members m
           where m.team_id = v_app.team_id and m.person_id = v_app.person_id
             for update;
        end if;
      end if;
    end if;
    if v_restored then
      update team_members set archived_at = null, role = 'raider' where id = v_member;
      v_added := v_member;
    end if;
  end if;

  -- New, or back from the archive: a new stint, on trial, without the flags
  -- an officer set for the last one, as the invite link resets them. Never a
  -- character on the roster now, or one someone else holds.
  insert into players (team_id, name_realm, class_spec_id, is_trial, join_date, team_member_id)
  values (v_app.team_id, v_name, v_spec_id, true, v_today, case when v_theirs then v_member end)
  on conflict (team_id, name_realm_key) do update
     set team_member_id = case when v_theirs then v_member end,
         class_spec_id = coalesce(excluded.class_spec_id, players.class_spec_id),
         is_trial = true,
         -- Bench from the last stint would outrank Trial in loot priority
         -- (CodeRabbit).
         is_bench = false,
         join_date = excluded.join_date,
         is_backup_tank = false,
         is_backup_healer = false,
         wishlist_allowed = false,
         bis_allowed = false,
         archived_at = null
   where players.archived_at is not null
     and (players.team_member_id is null or players.team_member_id = case when v_theirs then v_member end)
  returning id into v_player;

  if v_player is null then
    if exists (select 1 from players p
                where p.team_id = v_app.team_id and p.name_realm_key = lower(replace(v_name, ' ', ''))
                  and p.archived_at is null) then
      raise exception '% is already on the roster', v_name;
    end if;
    raise exception '% is someone else''s character on this team', v_name;
  end if;

  update recruit_applications
     set status = 'on_trial', trial_starts_on = v_today, trial_ends_on = v_ends, trial_player_id = v_player,
         trial_team_member_id = v_added
   where id = p_application_id;
  insert into recruit_events (application_id, kind, actor_person_id, detail)
  values (p_application_id, 'trial_started', p_actor, 'Until ' || v_ends);
  perform recruit_log(v_app.team_id, p_actor, 'Recruit Trial Started', p_application_id,
                      jsonb_build_object('name_realm', v_name, 'player_id', v_player,
                                         'trial_ends_on', v_ends, 'membership_restored', coalesce(v_restored, false)));
  return v_player;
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
