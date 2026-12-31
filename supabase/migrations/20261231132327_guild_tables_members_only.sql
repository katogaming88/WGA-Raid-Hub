-- #1699: a guild's data is for its members.
--
-- The old site read these 26 tables signed out, so anyone could. The new app
-- is for members (#1264): 20 tables go to the members of the guild, and six
-- go to the team's officers, two of those (three with a sim's results) also
-- to the raider the rows are about. Reference data that is the same for every
-- guild stays open to anyone (24 tables, unchanged).
--
-- Merges only after the new site is live (#1105): the old site stops working
-- signed out the moment this runs.

-- The guilds the caller belongs to: a rank above Member, a current place on
-- one of its teams, or a job the guild gave them (the BoE manager can be on
-- no team). Staff are not members; the rules below let site admins in.
create function public.my_guild_ids()
returns integer[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(m.guild_id), '{}')
    from (
      select r.guild_id from guild_ranks r
       where r.person_id = my_person_id() and r.rank <> 'member'
      union
      select g.guild_id from guild_grants g
       where g.person_id = my_person_id() and g.grant_type <> 'site_admin'
      union
      select t.guild_id
        from team_members tm
        join teams t on t.id = tm.team_id
       where tm.person_id = my_person_id() and tm.archived_at is null
    ) m;
$$;

comment on function public.my_guild_ids() is
  'The guilds the caller belongs to (#1699): a rank above Member, a current place on one of its teams, or a job in it such as BoE manager. Empty for everyone else. Read rules call it once per query.';

-- Every team of those guilds, archived ones too.
create function public.my_guild_team_ids()
returns integer[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(t.id), '{}')
    from teams t
   where t.guild_id = any (my_guild_ids());
$$;

comment on function public.my_guild_team_ids() is
  'Every team in the guilds the caller belongs to (#1699), archived teams included. Read rules call it once per query.';

revoke all on function public.my_guild_ids() from public, anon;
revoke all on function public.my_guild_team_ids() from public, anon;
grant execute on function public.my_guild_ids() to authenticated;
grant execute on function public.my_guild_team_ids() to authenticated;

-- 1. Members of the guild.

drop policy "Public read guilds" on public.guilds;
create policy "Guild members read guilds" on public.guilds
  for select to authenticated
  using (id = any ((select my_guild_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read teams" on public.teams;
create policy "Guild members read teams" on public.teams
  for select to authenticated
  using (guild_id = any ((select my_guild_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read retired_url_keys" on public.retired_url_keys;
create policy "Guild members read retired_url_keys" on public.retired_url_keys
  for select to authenticated
  using (guild_id = any ((select my_guild_ids())::integer[])
    or (select is_site_admin()));

drop policy "Anyone reads guild_rank_permissions" on public.guild_rank_permissions;
create policy "Guild members read guild_rank_permissions" on public.guild_rank_permissions
  for select to authenticated
  using (guild_id = any ((select my_guild_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read attendance" on public.attendance;
create policy "Guild members read attendance" on public.attendance
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read names" on public.names;
create policy "Guild members read names" on public.names
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read player_equipped_gear" on public.player_equipped_gear;
create policy "Guild members read player_equipped_gear" on public.player_equipped_gear
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read players" on public.players;
create policy "Guild members read players" on public.players
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read raid_night_titles" on public.raid_night_titles;
create policy "Guild members read raid_night_titles" on public.raid_night_titles
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read raid_schedule" on public.raid_schedule;
create policy "Guild members read raid_schedule" on public.raid_schedule
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read raid_schedule_exceptions" on public.raid_schedule_exceptions;
create policy "Guild members read raid_schedule_exceptions" on public.raid_schedule_exceptions
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read loot" on public.rclc_loot;
create policy "Guild members read rclc_loot" on public.rclc_loot
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read streamers" on public.streamers;
create policy "Guild members read streamers" on public.streamers
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read team_attendance_shares" on public.team_attendance_shares;
create policy "Guild members read team_attendance_shares" on public.team_attendance_shares
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read team_lineup_settings" on public.team_lineup_settings;
create policy "Guild members read team_lineup_settings" on public.team_lineup_settings
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read team_raid_progress" on public.team_raid_progress;
create policy "Guild members read team_raid_progress" on public.team_raid_progress
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Anyone reads team_rank_permissions" on public.team_rank_permissions;
create policy "Guild members read team_rank_permissions" on public.team_rank_permissions
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read team_schedule_settings" on public.team_schedule_settings;
create policy "Guild members read team_schedule_settings" on public.team_schedule_settings
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read team_seasons" on public.team_seasons;
create policy "Guild members read team_seasons" on public.team_seasons
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

drop policy "Public read settings" on public.team_settings;
create policy "Guild members read team_settings" on public.team_settings
  for select to authenticated
  using (team_id = any ((select my_guild_team_ids())::integer[])
    or (select is_site_admin()));

-- 2. The team's officers, and a raider's own rows. An officer here is whoever
-- may see the team's loot or change it: the team grid offers "View wishlists,
-- priority order and loot history" on its own (Assistants hold it), and "See
-- every team" on the guild grid carries it too.

drop policy "Public read priority_order" on public.priority_order;
create policy "Raiders and officers read priority_order" on public.priority_order
  for select to authenticated
  using (player_id = any ((select my_active_player_ids())::integer[])
    or team_id = any ((select my_permission_team_ids('view_loot'))::integer[])
    or team_id = any ((select my_permission_team_ids('manage_loot'))::integer[])
    or (select is_site_admin()));

drop policy "Anyone reads character_sims" on public.character_sims;
create policy "Raiders and officers read character_sims" on public.character_sims
  for select to authenticated
  using (player_id = any ((select my_active_player_ids())::integer[])
    or team_id = any ((select my_permission_team_ids('view_loot'))::integer[])
    or team_id = any ((select my_permission_team_ids('manage_loot'))::integer[])
    or (select is_site_admin()));

drop policy "Anyone reads character_sim_results" on public.character_sim_results;
-- A result follows its sim: the subquery sees only the sims the caller may.
create policy "Raiders and officers read character_sim_results" on public.character_sim_results
  for select to authenticated
  using (sim_id in (select s.id from public.character_sims s));

drop policy "Public read priority_order_confirmed_empty" on public.priority_order_confirmed_empty;
create policy "Officers read priority_order_confirmed_empty" on public.priority_order_confirmed_empty
  for select to authenticated
  using (team_id = any ((select my_permission_team_ids('view_loot'))::integer[])
    or team_id = any ((select my_permission_team_ids('manage_loot'))::integer[])
    or (select is_site_admin()));

drop policy "Public read scoring" on public.scoring;
create policy "Officers read scoring" on public.scoring
  for select to authenticated
  using (team_id = any ((select my_permission_team_ids('view_loot'))::integer[])
    or team_id = any ((select my_permission_team_ids('manage_loot'))::integer[])
    or (select is_site_admin()));

drop policy "Public read player_wcl_season_perf" on public.player_wcl_season_perf;
create policy "Officers read player_wcl_season_perf" on public.player_wcl_season_perf
  for select to authenticated
  using (team_id = any ((select my_permission_team_ids('view_loot'))::integer[])
    or team_id = any ((select my_permission_team_ids('manage_loot'))::integer[])
    or (select is_site_admin()));

-- The two sims tables leaned on the open rule for the read-only database role.
create policy "Claude readers read character_sims" on public.character_sims
  for select to claude_readers using (true);
create policy "Claude readers read character_sim_results" on public.character_sim_results
  for select to claude_readers using (true);

-- 3. Signed out, a read of any of the 26 is refused rather than empty.
revoke all on public.attendance from anon;
revoke all on public.character_sim_results from anon;
revoke all on public.character_sims from anon;
revoke all on public.guild_rank_permissions from anon;
revoke all on public.guilds from anon;
revoke all on public.names from anon;
revoke all on public.player_equipped_gear from anon;
revoke all on public.player_wcl_season_perf from anon;
revoke all on public.players from anon;
revoke all on public.priority_order from anon;
revoke all on public.priority_order_confirmed_empty from anon;
revoke all on public.raid_night_titles from anon;
revoke all on public.raid_schedule from anon;
revoke all on public.raid_schedule_exceptions from anon;
revoke all on public.rclc_loot from anon;
revoke all on public.retired_url_keys from anon;
revoke all on public.scoring from anon;
revoke all on public.streamers from anon;
revoke all on public.team_attendance_shares from anon;
revoke all on public.team_lineup_settings from anon;
revoke all on public.team_raid_progress from anon;
revoke all on public.team_rank_permissions from anon;
revoke all on public.team_schedule_settings from anon;
revoke all on public.team_seasons from anon;
revoke all on public.team_settings from anon;
revoke all on public.teams from anon;

-- 4. Who is joining next (#503): the view runs as its owner, so the guild's
-- rule goes in the view itself. Signed in, and in the guild.
create or replace view public.incoming_roster with (security_barrier = true) as
 select s.id as signup_id,
    s.team_id,
    s.signup_name_realm,
    cs.class,
    cs.spec,
    cs.role,
    s.swap_from_name_realm,
    s.status
   from public.season_signups s
     join public.team_seasons ts on ts.team_id = s.team_id and ts.season_code = s.season
     left join public.classes_specs cs on cs.id = coalesce(s.swap_class_spec_id, s.class_spec_id)
  where s.approved_player_id is null
    and (s.team_id = any ((select public.my_guild_team_ids())::integer[]) or (select public.is_site_admin()))
    and (s.status = 'approved'
         or s.status = 'pending'
            and (public.my_team_role(s.team_id) is not null
                 or s.team_id = any (public.my_permission_team_ids('manage_signups'))
                 or s.team_id = any (public.my_guild_permission_team_ids('view_every_team'))
                 or public.is_site_admin()));

revoke all on public.incoming_roster from anon;

-- 5. Claiming a Member or a character on a team you are not on yet gives you
-- a place there. Only for someone the guild already has.

create or replace function public.claim_name(p_team_id integer, p_name_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_member_id integer;
  v_member_archived_at timestamp with time zone;
  v_discord_id text;
  v_label text;
  v_membership_created boolean := false;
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

  -- The Name first, so a wrong team or Name creates no membership. No lock:
  -- the update below is what decides a race for the same Name.
  perform 1 from public.names
   where id = p_name_id and team_id = p_team_id and team_member_id is null;
  if not found then
    raise exception 'That Name is not available to claim';
  end if;

  -- for share, as in claim_character(): archive_team_member() locks this row
  -- first, so the check and the link land wholly before or after an archive.
  select tm.id, tm.archived_at into v_member_id, v_member_archived_at
    from public.team_members tm
   where tm.team_id = p_team_id and tm.person_id = public.my_person_id()
     for share;

  if v_member_archived_at is not null then
    raise exception 'Your membership on this team has ended. Ask one of its officers to add you back.';
  end if;

  if v_member_id is null then
    v_discord_id := public.current_discord_id();
    if v_discord_id is null then
      raise exception 'This account has no Discord identity to claim with';
    end if;
    insert into public.team_members (team_id, discord_id, role)
    values (p_team_id, v_discord_id, 'raider')
    returning id into v_member_id;
    v_membership_created := true;
  end if;

  -- One membership holds one Name (team_member_id is unique), so a second
  -- claim by the same person stops here, in words.
  begin
    update public.names
       set team_member_id = v_member_id
     where id = p_name_id and team_id = p_team_id and team_member_id is null
    returning label into v_label;
  exception when unique_violation then
    raise exception 'You already have a Name on this team. Ask an officer if it needs changing.';
  end;

  if not found then
    raise exception 'That Name is not available to claim';
  end if;

  -- Its own row, since write_audit_log() refuses a raider, the same way
  -- team_invite_link_join() logs a join.
  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Name Claimed', 'names', p_name_id,
          jsonb_build_object('label', v_label, 'team_member_id', v_member_id,
                             'membership_created', v_membership_created));
end;
$function$;

create or replace function public.claim_character(p_team_id integer, p_name_realm text)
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
