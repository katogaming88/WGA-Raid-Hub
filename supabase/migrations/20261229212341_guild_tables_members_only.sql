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
