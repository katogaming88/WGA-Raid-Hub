-- Function public.team_open_roster_join: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_open_roster_join(p_team_id integer, p_blizzard_id bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_person_id integer := public.my_person_id();
  v_discord_id text;
  v_team public.teams%rowtype;
  v_member_id integer;
  v_character public.characters%rowtype;
  v_spec_id integer;
  v_player_id integer;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select * into v_team from public.teams t where t.id = p_team_id;
  if not found or not v_team.open_roster or v_team.archived_at is not null then
    raise exception 'This team does not take sign-ups from its guild';
  end if;

  -- In the guild: a current membership on one of its teams, or a guild rank.
  if not exists (
       select 1 from public.team_members m
         join public.teams t on t.id = m.team_id
        where t.guild_id = v_team.guild_id and m.person_id = v_person_id and m.archived_at is null)
     and not exists (
       select 1 from public.guild_ranks g
        where g.guild_id = v_team.guild_id and g.person_id = v_person_id
          -- A Member row is what is left of a revoked rank; a current Member
          -- is on a team and passes above (CodeRabbit on PR #2019).
          and g.rank <> 'member') then
    raise exception 'Only members of this guild can join this team';
  end if;

  -- team_members is keyed on the Discord id, as claim_character() is.
  v_discord_id := public.current_discord_id();
  if v_discord_id is null then
    raise exception 'Connect Discord before joining a team';
  end if;

  -- One Blizzard confirmed for this person, of the team's game and ruleset.
  -- The name is read from this row, never from the caller.
  select * into v_character
    from public.characters c
   where c.blizzard_id = p_blizzard_id
     and c.game = v_team.game
     and c.person_id = v_person_id;
  if not found then
    raise exception 'That character is not on your account';
  end if;
  if v_team.ruleset is not null and v_character.ruleset is distinct from v_team.ruleset then
    raise exception 'This team plays on % servers; % is on %', v_team.ruleset, v_character.name_realm,
      coalesce(v_character.ruleset, 'another ruleset');
  end if;

  select cs.id into v_spec_id
    from public.classes_specs cs
   where cs.class = v_character.class_name and cs.spec = v_character.spec_name;

  -- As in team_invite_link_join(): one statement, so two tabs cannot both
  -- insert; an archived membership comes back as a raider, a current one is
  -- left alone.
  insert into public.team_members (team_id, discord_id, role)
  values (p_team_id, v_discord_id, 'raider')
  on conflict (team_id, person_id) do update
     set role = 'raider', archived_at = null
   where team_members.archived_at is not null
  returning id into v_member_id;

  if v_member_id is null then
    select tm.id into v_member_id
      from public.team_members tm
     where tm.team_id = p_team_id and tm.person_id = v_person_id;
  end if;

  insert into public.players (team_id, name_realm, class_spec_id, is_trial, join_date, team_member_id)
  values (p_team_id, v_character.name_realm, v_spec_id, false, v_today, v_member_id)
  on conflict (team_id, name_realm_key) do update
     set team_member_id = excluded.team_member_id,
         class_spec_id = coalesce(excluded.class_spec_id, players.class_spec_id),
         -- Never on trial here, an unclaimed or archived trial row included.
         is_trial = false,
         join_date = case when players.archived_at is not null then excluded.join_date else players.join_date end,
         is_backup_tank = case when players.archived_at is not null then false else players.is_backup_tank end,
         is_backup_healer = case when players.archived_at is not null then false else players.is_backup_healer end,
         wishlist_allowed = case when players.archived_at is not null then false else players.wishlist_allowed end,
         bis_allowed = case when players.archived_at is not null then false else players.bis_allowed end,
         archived_at = null
   -- Never take over a character that belongs to someone else.
   where players.team_member_id is null or players.team_member_id = excluded.team_member_id
  returning id into v_player_id;

  if v_player_id is null then
    raise exception '% is already claimed', v_character.name_realm;
  end if;

  -- The caller is a raider, so write_audit_log()'s officer gate would refuse
  -- them; like team_invite_link_join(), this writes its own row.
  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Joined Open Roster', 'players', v_player_id, to_jsonb(v_character.name_realm));

  return 'joined';
end;
$function$;
