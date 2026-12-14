-- Function public.players_unclaimed_get_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.players_unclaimed_get_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
