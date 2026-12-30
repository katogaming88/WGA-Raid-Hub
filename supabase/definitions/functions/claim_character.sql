-- Function public.claim_character: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.claim_character(p_team_id integer, p_name_realm text)
 RETURNS TABLE(name_realm text, role text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_player_id integer;
  v_member_id integer;
  v_member_role text;
  v_member_archived_at timestamptz;
  v_discord_id text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  -- A place on a team is what opens the guild's data (#1699), so a claim
  -- cannot be how a stranger gets one: in the guild already, or through the
  -- team's invite link first.
  if not (p_team_id = any (public.my_guild_team_ids()))
     and not exists (select 1 from public.team_members tm
                      where tm.team_id = p_team_id and tm.person_id = public.my_person_id()) then
    raise exception 'You are not in this guild yet. Ask an officer for the team''s invite link.';
  end if;

  -- The target character must be an active roster member of this team.
  select p.id into v_player_id
  from public.players p
  where p.team_id = p_team_id
    and p.name_realm = p_name_realm
    and p.archived_at is null;
  if v_player_id is null then
    raise exception 'Character not found on roster';
  end if;

  -- for share: archive_team_member() locks this row before it reads which
  -- characters to sweep, so the check and the link below land wholly before
  -- or wholly after an archive, never in between (#1401).
  select tm.id, tm.role, tm.archived_at into v_member_id, v_member_role, v_member_archived_at
  from public.team_members tm
  where tm.team_id = p_team_id and tm.person_id = public.my_person_id()
  for share;

  -- An archived membership comes back only through an officer (#1401).
  if v_member_archived_at is not null then
    raise exception 'Your membership on this team has ended. Ask one of its officers to add you back.';
  end if;

  if v_member_id is null then
    v_discord_id := public.current_discord_id();

    if v_discord_id is null then
      raise exception 'This account has no Discord identity to claim a character with';
    end if;

    -- The trigger resolves the person and its account from the Discord id.
    insert into public.team_members (team_id, discord_id, role)
    values (p_team_id, v_discord_id, 'raider')
    returning id into v_member_id;
    v_member_role := 'raider';
  end if;

  -- Never silently take over a character already linked to someone. The guard
  -- rides on the write itself (team_member_id is null) rather than a separate
  -- prior select, so two concurrent claims on the same character cannot both
  -- pass a check and then both write under read-committed isolation: the second
  -- update matches no row and raises.
  update public.players p set team_member_id = v_member_id
  where p.id = v_player_id and p.team_member_id is null;

  if not found then
    raise exception '% is already claimed', p_name_realm;
  end if;

  return query select p_name_realm, v_member_role;
end;
$function$;
