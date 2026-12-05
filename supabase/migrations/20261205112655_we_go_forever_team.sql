-- #2001: a WoW: Forever team, We Go Forever, with an open roster run by the
-- guild's Admins. The database half; the app follows in its own PR.
--
-- teams gets:
-- - game: 'retail' or 'forever', default 'retail', so every team on file stays
--   retail. Characters already carry the same column (#2000).
-- - ruleset: Forever only, the server ruleset Battle.net names (Normal, PvP,
--   ...). Players group only within a ruleset, so only characters on it join.
--   Null means any ruleset.
-- - ingame_guild_name: the in-game guild the team raids as, when it is not the
--   guild's own; We Go Forever is a separate in-game guild from WGA's.
-- - open_roster: anyone in the team's guild adds themselves with a character
--   of the team's game, no officer needed (team_open_roster_join()).
-- - attendance_and_loot: false keeps the team out of attendance; loot pages
--   are hidden for it in the app. Default true, as every team runs today.
--
-- Left out on purpose: a team region (the guild already has one, and both
-- teams are US) and a team clock (raid nights already carry their own time
-- zone, Eastern by default, which is what Forever US runs on).
--
-- Kat, 2026-12-05: in-game guild rank decides nothing; signups on a Forever
-- night work as on retail; the raid on a night is picked in #2002, so here an
-- officer names it in the night's title.

alter table public.teams
  add column game text not null default 'retail',
  add column ruleset text,
  add column ingame_guild_name text,
  add column open_roster boolean not null default false,
  add column attendance_and_loot boolean not null default true,
  add constraint teams_game_check check (game in ('retail', 'forever')),
  add constraint teams_ruleset_check check (ruleset is null or game = 'forever');

comment on column public.teams.game is
  'Which game the team plays: retail or forever (WoW: Forever, #2001). Only characters of the same game join it.';
comment on column public.teams.ruleset is
  'WoW: Forever only: the server ruleset its characters must be on (Normal, PvP, ...), since players group only within one. Null means any (#2001).';
comment on column public.teams.ingame_guild_name is
  'The in-game guild the team raids as, when it is not the guild''s own, such as We Go Forever (#2001).';
comment on column public.teams.open_roster is
  'Anyone with a current membership in the team''s guild, or a guild rank in it, adds themselves with team_open_roster_join(), no officer needed. The guild''s Admins run the team as officers (#2001).';
comment on column public.teams.attendance_and_loot is
  'False keeps the team out of attendance (no row is written for it) and hides its loot pages (#2001). Default true.';

-- The guild's Admins act as officers on an open-roster team (#2001), the way
-- "See every team, read-only" works below: asked live, so a new Admin needs
-- nothing done. "Rename, archive and unlist teams" is the guild permission
-- that stands for running the guild's teams; Admins hold it by default and the
-- Owner holds every permission. They count at the Officer rank, so the team's
-- own Officer column on the rank grid decides what they may do.
create or replace function public.my_permission_team_ids(p_permission text)
 returns integer[]
 language sql
 stable security definer
 set search_path = public
as $function$
  with ranks as (
    select m.team_id, m.rank
      from team_members m
     where m.person_id = my_person_id() and m.archived_at is null
    union all
    -- "See every team, read-only" on the guild grid (#1647): the read-only
    -- permissions, as an Officer. Nothing that writes asks any of these four.
    select t.id, 'officer'
      from teams t
     where p_permission in ('see_rsvps', 'view_reports', 'view_loot', 'view_team_audit_log')
       and has_guild_permission(t.guild_id, 'view_every_team')
    union all
    select t.id, 'officer'
      from teams t
     where t.open_roster and t.archived_at is null
       and has_guild_permission(t.guild_id, 'rename_archive_teams')
  )
  select coalesce(array_agg(distinct r.team_id), '{}')
    from ranks r
   where exists (select 1 from rank_permissions k where k.permission = p_permission and k.scope = 'team')
     and (r.rank = 'owner'
          or exists (select 1 from team_rank_permissions p
                      where p.team_id = r.team_id and p.rank = r.rank
                        and p.permission = p_permission));
$function$;

-- Joining an open-roster team with one of your own characters (#2001). Built
-- on team_invite_link_join(): the same membership and roster writes, the same
-- guards, but the team is open to its guild instead of to whoever holds a code.
-- A raider, never on trial: an open roster has no trial to pass. Officers
-- remove a mistake with the roster's own tools.
create function public.team_open_roster_join(p_team_id integer, p_blizzard_id bigint)
 returns text
 language plpgsql
 security definer
 set search_path = public
as $function$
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

revoke all on function public.team_open_roster_join(integer, bigint) from public, anon;
grant execute on function public.team_open_roster_join(integer, bigint) to authenticated;

-- With attendance off, no attendance row is written or changed for the team,
-- by any path: the RSVP and leave fills (save_team_leave() updates rows),
-- Warcraft Logs, an officer's edit. A row written before it was turned off
-- stays as it was. Security definer so the check reads
-- the team whoever writes; it acts only on the row being written.
create function public.skip_attendance_when_off()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $function$
begin
  if exists (select 1 from public.teams t where t.id = new.team_id and not t.attendance_and_loot) then
    return null;
  end if;
  return new;
end;
$function$;

revoke all on function public.skip_attendance_when_off() from public, anon, authenticated;

create trigger attendance_skip_when_off
  before insert or update on public.attendance
  for each row execute function public.skip_attendance_when_off();

-- From the fresh-agent review of #2010: a lineup pick takes a character of
-- the team's own game, so a hand-made call cannot put a Forever alt on a
-- retail night or the other way round.
create or replace function public.check_lineup_picks(p_team_id integer, p_player_ids integer[], p_picks jsonb)
 returns void
 language plpgsql
 stable
 set search_path = public
as $function$
declare
  v_name text;
begin
  if p_picks is null or jsonb_typeof(p_picks) <> 'array' then
    raise exception 'The picks must be a list.';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_picks) as x(player_id integer)
    where x.player_id is null or not (x.player_id = any (p_player_ids))
  ) then
    raise exception 'A character or spec was picked for someone not in the lineup.';
  end if;

  if (select count(*) from jsonb_array_elements(p_picks))
     <> (select count(distinct x.player_id) from jsonb_to_recordset(p_picks) as x(player_id integer)) then
    raise exception 'A raider has two picks for one boss.';
  end if;

  -- Each refusal names the raider, so an officer knows whose pick to fix.
  select coalesce(p.nickname, split_part(p.name_realm, '-', 1)) into v_name
  from jsonb_to_recordset(p_picks) as x(player_id integer, character_id integer)
  left join players p on p.id = x.player_id
  where x.character_id is not null
    and not exists (
      select 1
      from players p2
      join team_members tm on tm.id = p2.team_member_id
      join characters c on c.person_id = tm.person_id
      join teams t on t.id = p2.team_id
      where p2.id = x.player_id and p2.team_id = p_team_id and c.id = x.character_id
        and c.game = t.game
    )
  limit 1;
  if found then
    raise exception 'That character isn''t one of %''s own. Reload to see their characters.', v_name;
  end if;

  select coalesce(p.nickname, split_part(p.name_realm, '-', 1)) into v_name
    from jsonb_to_recordset(p_picks) as x(player_id integer, character_id integer, class_spec_id integer)
    join players p on p.id = x.player_id and p.team_id = p_team_id
    left join classes_specs main on main.id = p.class_spec_id
    left join characters c on c.id = x.character_id
    where x.class_spec_id is not null
      and not exists (
        -- The class of the row it is stored on: a character with the
        -- roster row's own name is stored as the roster row
        -- (lineup_picks_norm()), so its spec must be one of the roster
        -- class's (CodeRabbit on PR #1874).
        select 1 from classes_specs cs
        where cs.id = x.class_spec_id
          and cs.class = case
                when c.id is null or c.name_realm_key = lower(replace(p.name_realm, ' ', '')) then main.class
                else c.class_name
              end
      )
  limit 1;
  if found then
    raise exception 'That spec isn''t one %''s character''s class has.', v_name;
  end if;
end;
$function$;

-- An invite link to an open-roster or Forever team does not join it
-- (CodeRabbit on PR #2019): the current function with one check added.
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

-- The team itself, in WGA, made as create_team() makes one (the triggers on
-- teams seed its rank grid, recruiting and attendance shares). The id comes
-- from the sequence, so it cannot meet a team made on production meanwhile or
-- the seeded ones. No team leader: the guild's Admins run it, and an Admin can
-- name an owner later with Change team owner. Listed at /t/forever (Kat).
insert into public.teams (name, slug, guild_id, game, ruleset, ingame_guild_name, open_roster, attendance_and_loot)
select 'We Go Forever', 'forever', g.id, 'forever', 'Normal', 'We Go Forever', true, false
  from public.guilds g
 where g.url_key = 'wga';

insert into public.team_settings (team_id, config)
select t.id, '{}'::jsonb
  from public.teams t
  join public.guilds g on g.id = t.guild_id
 where g.url_key = 'wga' and t.slug = 'forever';

-- People join an open roster directly, not by applying, so the team stays off
-- the guild's recruiting page (its recruiting row is made by the insert's
-- trigger, listed by default).
update public.team_recruiting r
   set listed_on_guild_page = false
  from public.teams t
  join public.guilds g on g.id = t.guild_id
 where r.team_id = t.id and g.url_key = 'wga' and t.slug = 'forever';
