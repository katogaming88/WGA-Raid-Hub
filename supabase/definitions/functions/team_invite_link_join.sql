-- Function public.team_invite_link_join: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_invite_link_join(p_code text, p_blizzard_id bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_discord_id text;
  v_team_id integer;
  v_member_id integer;
  v_character public.characters%rowtype;
  v_spec_id integer;
  v_player_id integer;
  v_joined boolean;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select l.team_id into v_team_id
    from public.team_invite_links l
   where l.code = p_code
     and (l.expires_at is null or l.expires_at > now());
  if v_team_id is null then
    raise exception 'This invite link does not work';
  end if;

  -- An open-roster team takes people through team_open_roster_join(), which
  -- holds a character to the team's game and ruleset; this join reads retail
  -- characters only. So a link to one is refused (CodeRabbit on PR #2019).
  if exists (select 1 from public.teams t where t.id = v_team_id and (t.open_roster or t.game <> 'retail')) then
    raise exception 'This team is joined from its own page, not by invite link';
  end if;

  -- team_members is keyed on the Discord id, as claim_character() is.
  v_discord_id := public.current_discord_id();
  if v_discord_id is null then
    raise exception 'Connect Discord before joining a team';
  end if;

  -- The character has to be one Blizzard confirmed for this person, the way
  -- request_main_swap() takes a character id rather than a name. Everything
  -- below reads the name from this row, so the caller never supplies it. No
  -- character (#1355) means joining the team only; checked before the
  -- membership is written, so a wrong character joins nothing.
  if p_blizzard_id is not null then
    select * into v_character
      from public.characters c
     where c.blizzard_id = p_blizzard_id
       and c.game = 'retail'
       and c.person_id = public.my_person_id();
    if not found then
      raise exception 'That character is not on your account';
    end if;

    select cs.id into v_spec_id
      from public.classes_specs cs
     where cs.class = v_character.class_name and cs.spec = v_character.spec_name;
  end if;

  -- The membership goes the same way, for the same reason: a person opening
  -- the link in two tabs would otherwise have both find no membership and both
  -- insert, and the second would surface team_members_team_id_person_id_key
  -- instead of joining. The trigger fills person_id before the conflict is
  -- checked, so it can arbitrate on it. An existing membership is updated only
  -- when it was archived (#1355): the person is coming back, and as a raider,
  -- since the link is a raider's way in. A current one is left alone, since an
  -- update would touch its updated_at for nothing; the select below finds it.
  insert into public.team_members (team_id, discord_id, role)
  values (v_team_id, v_discord_id, 'raider')
  on conflict (team_id, person_id) do update
     set role = 'raider', archived_at = null
   where team_members.archived_at is not null
  returning id into v_member_id;

  -- A row came back only when the membership was made or brought back.
  v_joined := v_member_id is not null;

  if v_member_id is null then
    select tm.id into v_member_id
      from public.team_members tm
     where tm.team_id = v_team_id and tm.person_id = public.my_person_id();
  end if;

  if p_blizzard_id is null then
    -- The caller is a raider, so write_audit_log()'s officer gate would refuse
    -- them; this is one of the functions that writes its own row. Only for a
    -- real join: a member reopening the link, or the page's own second step,
    -- adds nothing to the log (fresh-agent review).
    if v_joined then
      insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
      values (v_team_id, v_uid, 'Joined via Invite Link', 'team_members', v_member_id, null);
    end if;
    return 'joined';
  end if;

  -- One statement for the new character and the returning one, so a join
  -- racing another on the same name cannot pass a check and then write.
  insert into public.players (team_id, name_realm, class_spec_id, is_trial, join_date, team_member_id)
  values (v_team_id, v_character.name_realm, v_spec_id, true, v_today, v_member_id)
  on conflict (team_id, name_realm_key) do update
     set team_member_id = excluded.team_member_id,
         class_spec_id = coalesce(excluded.class_spec_id, players.class_spec_id),
         -- Back from the archive: a new stint, on trial and without the flags an
         -- officer set for the last one, like any new add.
         is_trial = case when players.archived_at is not null then excluded.is_trial else players.is_trial end,
         join_date = case when players.archived_at is not null then excluded.join_date else players.join_date end,
         -- The backup flags add_signup_to_roster() resets, plus the two
         -- grants an officer made to whoever held the character before.
         is_backup_tank = case when players.archived_at is not null then false else players.is_backup_tank end,
         is_backup_healer = case when players.archived_at is not null then false else players.is_backup_healer end,
         wishlist_allowed = case when players.archived_at is not null then false else players.wishlist_allowed end,
         bis_allowed = case when players.archived_at is not null then false else players.bis_allowed end,
         archived_at = null
   -- Never take over a character that belongs to someone else, active or
   -- archived; the same guard claim_character() applies, on the write itself.
   where players.team_member_id is null or players.team_member_id = excluded.team_member_id
  returning id into v_player_id;

  if v_player_id is null then
    raise exception '% is already claimed', v_character.name_realm;
  end if;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team_id, v_uid, 'Joined via Invite Link', 'players', v_player_id, to_jsonb(v_character.name_realm));

  return 'joined';
end;
$function$;
