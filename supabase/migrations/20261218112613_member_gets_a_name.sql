-- #2201: everyone on a roster with a character has a Member (a names row).
--
-- Names arrived with #1355, after the old roster had put characters straight
-- onto memberships, and only create_own_name(), claim_name() and an officer's
-- Assign ever linked one. So on every real team the Roster told raiders "You
-- don't have a Member yet", and the button there made a second, empty row.

-- The Name for a membership that has an active character and none yet, after
-- the main's nickname, else its character name. Does nothing for anyone else:
-- an ended membership, one with no character (the Roster's box is right for
-- them), or one that holds a Name.
create function public.give_member_name(p_team_member_id integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id integer;
  v_name_realm text;
  v_label text;
  v_tries integer := 0;
begin
  loop
    select tm.team_id, p.name_realm, nullif(btrim(p.nickname), '')
      into v_team_id, v_name_realm, v_label
      from public.team_members tm
      join public.players p
        on p.team_member_id = tm.id and p.team_id = tm.team_id and p.archived_at is null
     where tm.id = p_team_member_id
       and tm.archived_at is null
       and not exists (select 1 from public.names n where n.team_member_id = tm.id)
     -- The main: the character the membership names, else the earliest joined.
     order by (p.name_realm_key = lower(replace(tm.name_realm, ' ', ''))) desc nulls last,
              p.join_date nulls last, p.id
     limit 1;
    if not found then
      return;
    end if;

    if v_label is null or exists (
      select 1 from public.names n where n.team_id = v_team_id and lower(btrim(n.label)) = lower(v_label)
    ) then
      v_label := public.free_name_label(v_team_id, v_name_realm);
    end if;

    -- Two people can land on one label at once, and one person can get two
    -- characters at once. The second waits on the first, then looks again: at
    -- another label, or at nothing left to do.
    begin
      insert into public.names (team_id, label, team_member_id)
      values (v_team_id, v_label, p_team_member_id);
      return;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.give_member_name(integer) from public, anon, authenticated;

-- A trigger, as players_unclaimed_get_member is for characters nobody has
-- claimed, so every way a character lands on a membership is covered: a
-- signup, the invite link, an open roster, a trial, Add character, a main
-- swap, a claim, the Battle.net import, an officer's re-add.
create function public.players_member_gets_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.give_member_name(new.team_member_id);
  return null;
end;
$$;

revoke all on function public.players_member_gets_name() from public, anon, authenticated;

-- Triggers on one event run in name order, so this one comes after
-- players_claim_takes_member: someone claiming a character takes over the
-- Member it already had, and only someone still without one is given a new one.
create trigger players_member_gets_name
  after insert or update of team_member_id, archived_at, team_id on public.players
  for each row
  when (new.team_member_id is not null and new.archived_at is null)
  execute function public.players_member_gets_name();

-- Everyone on a roster today.
select public.give_member_name(tm.id)
  from public.team_members tm
 where tm.archived_at is null
 order by tm.team_id, tm.id;
