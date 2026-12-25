-- #1889: M+ Groups in Discord. A reminder DM before the run, a one-line post
-- when a group starts, and the functions behind /mplus start and /mplus find.
--
-- 1. mplus_group_members gains remind_minutes (how long before the run that
--    raider wants a DM; null is no reminder) and reminded_at (when the bot
--    took it to send, so one goes out once).
-- 2. discord_dm_checks: whether the bot's last DM to a Discord account got
--    through, so the page can say so beside the checkbox. my_discord_dm_state()
--    tells a raider their own.
-- 3. The rules for starting a group, asking to join and the reminder move into
--    start_mplus_group(), ask_mplus_join() and save_mplus_reminder(), which
--    take the person as an argument. The site's functions pass the signed-in
--    person; the discord_ ones pass the person behind the Discord account the
--    signed interaction named.
-- 4. claim_mplus_reminders(): the reminders due now, for the bot's run every
--    minute.
-- 5. A sixth kind in team_discord_posts, 'mplus_groups', and its queued post.

-- 1.
alter table public.mplus_group_members
  add column remind_minutes smallint check (remind_minutes in (15, 30, 60, 120)),
  add column reminded_at timestamp with time zone;

comment on column public.mplus_group_members.remind_minutes is
  'How many minutes before the run the bot DMs this raider (#1889); null is no reminder. Sent only while they are a member.';
comment on column public.mplus_group_members.reminded_at is
  'When the bot took this reminder to send (#1889), so it goes out once. Back to null when Discord did not answer, and when a new reminder time is still to come.';

create index mplus_group_members_remind_idx on public.mplus_group_members (group_id)
  where remind_minutes is not null and reminded_at is null;

-- 2.
create table public.discord_dm_checks (
  discord_id text primary key,
  can_dm boolean not null,
  checked_at timestamp with time zone not null default now()
);

comment on table public.discord_dm_checks is
  'Whether the bot''s last direct message to a Discord account got through (#1889): false when Discord refused it because the person does not take messages from server members. One row per account, written by the Edge Functions with the service role. A raider reads their own through my_discord_dm_state().';

alter table public.discord_dm_checks owner to postgres;
alter table public.discord_dm_checks enable row level security;
create policy "Claude readers read discord_dm_checks" on public.discord_dm_checks
  for select to claude_readers using (true);
revoke all on table public.discord_dm_checks from public, anon, authenticated, service_role;
grant select, insert, update on table public.discord_dm_checks to service_role;
grant select on table public.discord_dm_checks to claude_readers;

create function public.my_discord_dm_state() returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when pe.discord_id is null then 'unlinked'
    when c.can_dm is null then 'unknown'
    when c.can_dm then 'open'
    else 'closed'
  end
  from people pe
  left join discord_dm_checks c on c.discord_id = pe.discord_id
  where pe.id = my_person_id();
$$;

comment on function public.my_discord_dm_state() is
  'Whether the bot can DM the signed-in person (#1889): unlinked (no Discord account), unknown (never tried), open or closed. Null for someone with no profile.';

revoke all on function public.my_discord_dm_state() from public, anon;
grant execute on function public.my_discord_dm_state() to authenticated;

-- 3.
-- A person's own active character: is_own_player()'s rule for a named person.
create function public.person_owns_player(p_person_id integer, p_player_id integer) returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from players p
    join team_members tm on tm.id = p.team_member_id
    where p.id = p_player_id
      and p.archived_at is null
      and tm.archived_at is null
      and tm.person_id = p_person_id
  );
$$;

comment on function public.person_owns_player(integer, integer) is
  'Whether an active character is this person''s (#1889), is_own_player()''s rule for a named person. Service role only.';

create function public.start_mplus_group(
  p_person_id integer,
  p_player_id integer,
  p_role text,
  p_starts_at timestamp with time zone,
  p_dungeon_id integer,
  p_key_min integer,
  p_key_max integer,
  p_need_tank integer,
  p_need_healer integer,
  p_need_dps integer,
  p_armor_type text,
  p_note text,
  p_remind_minutes integer
) returns integer
language plpgsql
set search_path = public
as $$
declare
  v_team_id integer;
  v_name text;
  v_id integer;
begin
  select p.team_id, p.name_realm into v_team_id, v_name
  from players p
  where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if exists (
    select 1 from team_settings ts
    where ts.team_id = v_team_id and ts.config->'features'->>'mplus' = 'false'
  ) then
    raise exception 'This team has M+ turned off.';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'A group starts in the future.';
  end if;
  if p_key_min is null or p_key_min < 2 or p_key_min > 40
     or (p_key_max is not null and (p_key_max < p_key_min or p_key_max > 40)) then
    raise exception 'Choose a key level between 2 and 40, and a range that does not run backwards.';
  end if;
  if coalesce(p_need_tank, 0) < 0 or coalesce(p_need_healer, 0) < 0 or coalesce(p_need_dps, 0) < 0
     or coalesce(p_need_tank, 0) + coalesce(p_need_healer, 0) + coalesce(p_need_dps, 0) > 4 then
    raise exception 'A group of five has at most 4 places to fill beside you.';
  end if;
  if p_armor_type is not null and p_armor_type not in ('Plate', 'Mail', 'Leather', 'Cloth') then
    raise exception 'Choose Plate, Mail, Leather or Cloth.';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) > 200 then
    raise exception 'A note is at most 200 characters.';
  end if;
  if p_dungeon_id is not null
     and not exists (select 1 from mplus_dungeons d where d.dungeon_id = p_dungeon_id) then
    raise exception 'That dungeon is not on the list.';
  end if;
  if p_remind_minutes is not null and p_remind_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;

  insert into mplus_groups (
    team_id, leader_player_id, starts_at, dungeon_id, key_min, key_max,
    need_tank, need_healer, need_dps, armor_type, note
  ) values (
    v_team_id, p_player_id, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    coalesce(p_need_tank, 0), coalesce(p_need_healer, 0), coalesce(p_need_dps, 0),
    p_armor_type, nullif(btrim(p_note), '')
  ) returning id into v_id;

  insert into mplus_group_members (group_id, player_id, role, status, remind_minutes)
  values (v_id, p_player_id, p_role, 'member', p_remind_minutes);

  -- One line in the team's M+ groups channel, when it has one.
  perform queue_discord_post(v_team_id, 'mplus_groups', 'mplusGroup', jsonb_build_object(
    'groupId', v_id,
    'path', mplus_group_path(v_team_id, v_id),
    'leader', v_name,
    'startsAt', p_starts_at,
    'dungeon', (select d.name from mplus_dungeons d where d.dungeon_id = p_dungeon_id),
    'keyMin', p_key_min,
    'keyMax', p_key_max,
    'tank', coalesce(p_need_tank, 0),
    'healer', coalesce(p_need_healer, 0),
    'dps', coalesce(p_need_dps, 0)
  ));

  return v_id;
end;
$$;

comment on function public.start_mplus_group(integer, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) is
  'Starts an M+ group for this person''s character (#1529, #1889): the rules behind create_mplus_group() and discord_start_mplus_group(), which say who the person is. Queues the team''s M+ groups post. Service role only.';

-- The group's address on the site, for the bot's links.
create function public.mplus_group_path(p_team_id integer, p_group_id integer) returns text
language sql
stable
set search_path = public
as $$
  select '/g/' || gu.url_key || '/t/' || t.slug || '/calendar/mplus#group-' || p_group_id
  from teams t
  join guilds gu on gu.id = t.guild_id
  where t.id = p_team_id;
$$;

comment on function public.mplus_group_path(integer, integer) is
  'An M+ group''s address on the site, without the host (#1889). Service role only.';

create function public.ask_mplus_join(
  p_person_id integer,
  p_group_id integer,
  p_player_id integer,
  p_role text,
  p_remind_minutes integer
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_team_id integer;
  v_starts_at timestamp with time zone;
  v_player_team integer;
  v_status text;
begin
  select g.team_id, g.starts_at into v_team_id, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  select p.team_id into v_player_team
  from players p where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or v_player_team is distinct from v_team_id
     or not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if exists (
    select 1 from team_settings ts
    where ts.team_id = v_team_id and ts.config->'features'->>'mplus' = 'false'
  ) then
    raise exception 'This team has M+ turned off.';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if p_remind_minutes is not null and p_remind_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;
  if (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status in ('requested', 'member') then
    raise exception 'This character is already in the group or has asked.';
  end if;

  insert into mplus_group_members (group_id, player_id, role, status, remind_minutes)
  values (p_group_id, p_player_id, p_role, 'requested', p_remind_minutes)
  on conflict (group_id, player_id)
  do update set role = excluded.role, status = 'requested',
                remind_minutes = excluded.remind_minutes, reminded_at = null, updated_at = now();
end;
$$;

comment on function public.ask_mplus_join(integer, integer, integer, text, integer) is
  'Asks to join an M+ group with this person''s character (#1529, #1889): the rules behind request_mplus_join() and discord_request_mplus_join(). Service role only.';

create function public.save_mplus_reminder(
  p_person_id integer,
  p_group_id integer,
  p_player_id integer,
  p_minutes integer
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_starts_at timestamp with time zone;
begin
  if not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if p_minutes is not null and p_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;
  select g.starts_at into v_starts_at from mplus_groups g where g.id = p_group_id;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;

  -- One already sent goes again only when the new time is still to come.
  update mplus_group_members m
  set remind_minutes = p_minutes,
      reminded_at = case when v_starts_at - make_interval(mins => p_minutes) > now() then null else m.reminded_at end,
      updated_at = now()
  where m.group_id = p_group_id and m.player_id = p_player_id and m.status in ('requested', 'member');
  if not found then
    raise exception 'This character is not in the group.';
  end if;
end;
$$;

comment on function public.save_mplus_reminder(integer, integer, integer, integer) is
  'Turns this person''s M+ group reminder on, off (null) or to another time (#1889): the rules behind set_mplus_reminder() and discord_set_mplus_reminder(). Service role only.';

-- The site's, for the signed-in person. create_mplus_group() and
-- request_mplus_join() gain the reminder, off when left out.
drop function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text);
create function public.create_mplus_group(
  p_player_id integer,
  p_role text,
  p_starts_at timestamp with time zone,
  p_dungeon_id integer,
  p_key_min integer,
  p_key_max integer,
  p_need_tank integer,
  p_need_healer integer,
  p_need_dps integer,
  p_armor_type text,
  p_note text,
  p_remind_minutes integer default null
) returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  return start_mplus_group(my_person_id(), p_player_id, p_role, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    p_need_tank, p_need_healer, p_need_dps, p_armor_type, p_note, p_remind_minutes);
end;
$$;

drop function public.request_mplus_join(integer, integer, text);
create function public.request_mplus_join(
  p_group_id integer,
  p_player_id integer,
  p_role text,
  p_remind_minutes integer default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  perform ask_mplus_join(my_person_id(), p_group_id, p_player_id, p_role, p_remind_minutes);
end;
$$;

create function public.set_mplus_reminder(
  p_group_id integer,
  p_player_id integer,
  p_minutes integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  perform save_mplus_reminder(my_person_id(), p_group_id, p_player_id, p_minutes);
end;
$$;

comment on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) is
  'Starts an M+ group for a character the caller owns (#1529); the leader is its first member. Refuses a start in the past, a bad key range, more than 4 places to fill and an unknown role or armor type. p_remind_minutes is the leader''s own Discord reminder (#1889).';
comment on function public.request_mplus_join(integer, integer, text, integer) is
  'Asks to join an M+ group with a character the caller owns, on the group''s team (#1529). A declined request can be sent again; a full or started group is refused. p_remind_minutes is their Discord reminder, sent only if they are accepted (#1889).';
comment on function public.set_mplus_reminder(integer, integer, integer) is
  'Turns the caller''s own Discord reminder for an M+ group on, off (null) or to 15, 30, 60 or 120 minutes before (#1889).';

-- The bot's, for the Discord account a signed interaction named.
create function public.discord_start_mplus_group(
  p_discord_id text,
  p_player_id integer,
  p_role text,
  p_starts_at timestamp with time zone,
  p_dungeon_id integer,
  p_key_min integer,
  p_key_max integer,
  p_need_tank integer,
  p_need_healer integer,
  p_need_dps integer,
  p_armor_type text,
  p_note text,
  p_remind_minutes integer
) returns integer
language sql
set search_path = public
as $$
  select start_mplus_group((select pe.id from people pe where pe.discord_id = p_discord_id), p_player_id, p_role,
    p_starts_at, p_dungeon_id, p_key_min, p_key_max, p_need_tank, p_need_healer, p_need_dps, p_armor_type, p_note,
    p_remind_minutes);
$$;

create function public.discord_request_mplus_join(
  p_discord_id text,
  p_group_id integer,
  p_player_id integer,
  p_role text,
  p_remind_minutes integer
) returns void
language sql
set search_path = public
as $$
  select ask_mplus_join((select pe.id from people pe where pe.discord_id = p_discord_id), p_group_id, p_player_id,
    p_role, p_remind_minutes);
$$;

create function public.discord_set_mplus_reminder(
  p_discord_id text,
  p_group_id integer,
  p_player_id integer,
  p_minutes integer
) returns void
language sql
set search_path = public
as $$
  select save_mplus_reminder((select pe.id from people pe where pe.discord_id = p_discord_id), p_group_id,
    p_player_id, p_minutes);
$$;

comment on function public.discord_start_mplus_group(text, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) is
  '/mplus start (#1889): create_mplus_group() for the raider behind a Discord account. Service role only.';
comment on function public.discord_request_mplus_join(text, integer, integer, text, integer) is
  '/mplus find''s Ask to join (#1889): request_mplus_join() for the raider behind a Discord account. Service role only.';
comment on function public.discord_set_mplus_reminder(text, integer, integer, integer) is
  'The reminder menu under the bot''s M+ replies (#1889): set_mplus_reminder() for the raider behind a Discord account. Service role only.';

-- 4.
-- Takes every reminder due by now, for a member of a group that has not
-- started, and answers what its DM says. Someone taken in after their time has
-- passed gets theirs at the next run. A character archived since, or one with
-- no Discord account, is left alone. The bot takes one, sends it, then takes the
-- next, so someone removed a moment ago is not messaged. claimed_at is what the
-- bot must match to give a reminder back, so it never undoes a later one.
create function public.claim_mplus_reminders(p_limit integer default 25)
returns table (
  group_id integer,
  player_id integer,
  discord_id text,
  path text,
  starts_at timestamp with time zone,
  dungeon text,
  key_min integer,
  key_max integer,
  members text[],
  claimed_at timestamp with time zone
)
language sql
set search_path = public
as $$
  with due as (
    select m.group_id, m.player_id, pe.discord_id
    from mplus_group_members m
    join mplus_groups g on g.id = m.group_id
    join players p on p.id = m.player_id and p.archived_at is null
    join team_members tm on tm.id = p.team_member_id and tm.archived_at is null
    join people pe on pe.id = tm.person_id and pe.discord_id is not null
    where m.status = 'member'
      and m.remind_minutes is not null
      and m.reminded_at is null
      and g.starts_at > now()
      and g.starts_at - make_interval(mins => m.remind_minutes) <= now()
      and not exists (
        select 1 from team_settings ts
        where ts.team_id = g.team_id and ts.config->'features'->>'mplus' = 'false'
      )
    order by g.starts_at, m.group_id, m.player_id
    limit p_limit
    for update of m skip locked
  ), taken as (
    update mplus_group_members m
    set reminded_at = now()
    from due
    where m.group_id = due.group_id and m.player_id = due.player_id
    returning m.group_id, m.player_id, due.discord_id, m.reminded_at
  )
  select t.group_id, t.player_id, t.discord_id, mplus_group_path(g.team_id, g.id), g.starts_at, d.name,
         g.key_min::integer, g.key_max::integer,
         array(
           select coalesce(nullif(btrim(p.nickname), ''), split_part(p.name_realm, '-', 1)) || ' (' || o.role || ')'
           from mplus_group_members o
           join players p on p.id = o.player_id
           where o.group_id = g.id and o.status = 'member' and p.archived_at is null
           order by o.player_id <> g.leader_player_id, o.created_at, o.player_id
         ),
         t.reminded_at
  from taken t
  join mplus_groups g on g.id = t.group_id
  left join mplus_dungeons d on d.dungeon_id = g.dungeon_id;
$$;

comment on function public.claim_mplus_reminders(integer) is
  'Takes the M+ group reminders due now (#1889), each once, with what the DM says. Only members, never someone waiting, declined or removed. Called every minute by discord-bot-webhook. Service role only.';

-- The bot's functions run as the service role, not as the owner (the
-- discord_set_leave() shape, #1985), so it needs the writes they make.
-- Update on the groups is for the row lock that keeps a sixth member out.
grant insert, update on table public.mplus_groups to service_role;
grant insert, update on table public.mplus_group_members to service_role;
grant usage on sequence public.mplus_groups_id_seq to service_role;

revoke all on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) from public, anon;
revoke all on function public.request_mplus_join(integer, integer, text, integer) from public, anon;
revoke all on function public.set_mplus_reminder(integer, integer, integer) from public, anon;
grant execute on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) to authenticated;
grant execute on function public.request_mplus_join(integer, integer, text, integer) to authenticated;
grant execute on function public.set_mplus_reminder(integer, integer, integer) to authenticated;

revoke all on function public.person_owns_player(integer, integer) from public, anon, authenticated;
revoke all on function public.mplus_group_path(integer, integer) from public, anon, authenticated;
revoke all on function public.start_mplus_group(integer, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) from public, anon, authenticated;
revoke all on function public.ask_mplus_join(integer, integer, integer, text, integer) from public, anon, authenticated;
revoke all on function public.save_mplus_reminder(integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.discord_start_mplus_group(text, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) from public, anon, authenticated;
revoke all on function public.discord_request_mplus_join(text, integer, integer, text, integer) from public, anon, authenticated;
revoke all on function public.discord_set_mplus_reminder(text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.claim_mplus_reminders(integer) from public, anon, authenticated;
grant execute on function public.person_owns_player(integer, integer) to service_role;
grant execute on function public.mplus_group_path(integer, integer) to service_role;
grant execute on function public.start_mplus_group(integer, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) to service_role;
grant execute on function public.ask_mplus_join(integer, integer, integer, text, integer) to service_role;
grant execute on function public.save_mplus_reminder(integer, integer, integer, integer) to service_role;
grant execute on function public.discord_start_mplus_group(text, integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text, integer) to service_role;
grant execute on function public.discord_request_mplus_join(text, integer, integer, text, integer) to service_role;
grant execute on function public.discord_set_mplus_reminder(text, integer, integer, integer) to service_role;
grant execute on function public.claim_mplus_reminders(integer) to service_role;

-- 5.
alter table public.team_discord_posts drop constraint team_discord_posts_kind_check;
alter table public.team_discord_posts add constraint team_discord_posts_kind_check
  check (kind in ('officer_requests', 'mplus_requests', 'rsvp_changes', 'weekly_lineup', 'sims_reminder', 'mplus_groups'));
alter table public.discord_post_queue drop constraint discord_post_queue_kind_check;
alter table public.discord_post_queue add constraint discord_post_queue_kind_check
  check (kind in ('officer_requests', 'mplus_requests', 'rsvp_changes', 'mplus_groups'));
alter table public.discord_post_queue drop constraint discord_post_queue_action_check;
alter table public.discord_post_queue add constraint discord_post_queue_action_check
  check (action in ('signup', 'addCharacter', 'selfreceived', 'bis', 'mplus', 'rsvp', 'mainswap', 'leave', 'signupsClosed', 'mplusGroup'));

-- As before, with the new kind.
CREATE OR REPLACE FUNCTION public.set_team_discord_post(p_team_id integer, p_kind text, p_channel_id text, p_ping_role_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_old team_discord_posts;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_discord_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_kind is null or p_kind not in ('officer_requests', 'mplus_requests', 'rsvp_changes', 'mplus_groups') then
    raise exception 'That is not a kind of post';
  end if;
  if p_channel_id is not null and p_channel_id !~ '^[0-9]{17,20}$' then
    raise exception 'That is not a Discord channel id';
  end if;
  if p_ping_role_id is not null and p_ping_role_id !~ '^[0-9]{17,20}$' then
    raise exception 'That is not a Discord role id';
  end if;
  if p_channel_id is null and p_ping_role_id is not null then
    raise exception 'Pick a channel before a role to ping';
  end if;
  perform 1 from team_discord_config c where c.team_id = p_team_id for update;
  if not found then
    raise exception 'Pick the team''s Discord server first';
  end if;

  select * into v_old from team_discord_posts p where p.team_id = p_team_id and p.kind = p_kind;
  if v_old.channel_id is not distinct from p_channel_id
     and v_old.ping_role_id is not distinct from p_ping_role_id then
    return;
  end if;

  insert into team_discord_posts (team_id, kind, channel_id, ping_role_id)
  values (p_team_id, p_kind, p_channel_id, p_ping_role_id)
  on conflict (team_id, kind) do update
    set channel_id = excluded.channel_id, ping_role_id = excluded.ping_role_id, updated_at = now();

  -- The old bot's columns, until #959 and #960.
  update team_discord_config c
     set officer_channel_id = case when p_kind = 'officer_requests' and p_channel_id is not null
                                   then p_channel_id else c.officer_channel_id end,
         roster_ping_role_id = case when p_kind = 'officer_requests' then p_ping_role_id else c.roster_ping_role_id end,
         mplus_ping_role_id = case when p_kind = 'mplus_requests' then p_ping_role_id else c.mplus_ping_role_id end,
         attendance_channel_id = case when p_kind = 'rsvp_changes' then p_channel_id else c.attendance_channel_id end,
         rsvp_ping_role_id = case when p_kind = 'rsvp_changes' then p_ping_role_id else c.rsvp_ping_role_id end,
         updated_at = now()
   where c.team_id = p_team_id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Discord Post Set', 'teams', p_team_id,
          jsonb_build_object('kind', p_kind,
                             'from', jsonb_build_object('channel_id', v_old.channel_id, 'ping_role_id', v_old.ping_role_id),
                             'to', jsonb_build_object('channel_id', p_channel_id, 'ping_role_id', p_ping_role_id)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.team_discord_settings(p_team_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_config team_discord_config;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_discord_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  select * into v_config from team_discord_config c where c.team_id = p_team_id;

  return jsonb_build_object(
    'server_id', v_config.guild_id,
    -- What the bot does with a raid's posts once it has passed (#1825); a
    -- team with no server yet reads the default.
    'after_raid', coalesce(v_config.after_raid, 'finish'),
    'quiet_hours', case when v_config.quiet_hours_start is null then null else jsonb_build_object(
      'start', v_config.quiet_hours_start,
      'end', v_config.quiet_hours_end,
      'timezone', v_config.quiet_hours_timezone) end,
    'posts', (
      select jsonb_agg(jsonb_build_object(
               'kind', k.kind,
               'channel_id', p.channel_id,
               'ping_role_id', p.ping_role_id,
               'last_posted_at', p.last_posted_at,
               'post_weekday', p.post_weekday,
               'post_weekdays', p.post_weekdays,
               'post_time', p.post_time,
               'post_timezone', p.post_timezone,
               'rsvp_when', p.rsvp_when,
               'rsvp_time', p.rsvp_time,
               'rsvp_timezone', p.rsvp_timezone,
               'rsvp_hours', p.rsvp_hours) order by k.n)
        from unnest(array['officer_requests', 'mplus_requests', 'rsvp_changes', 'weekly_lineup', 'sims_reminder', 'mplus_groups']) with ordinality as k(kind, n)
        left join team_discord_posts p on p.team_id = p_team_id and p.kind = k.kind),
    'sheets', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id,
               'channel_id', s.channel_id,
               'raid_days', s.raid_days,
               'keep_raids_posted', s.keep_raids_posted,
               'hours_before', s.hours_before,
               'ping_role_id', s.ping_role_id,
               'last_posted_at', s.last_posted_at) order by s.raid_days[1], s.id)
        from team_discord_signup_sheets s
       where s.team_id = p_team_id), '[]'::jsonb)
  );
end;
$function$;

-- As before, and a post still waiting for the deleted group is dropped.
CREATE OR REPLACE FUNCTION public.delete_mplus_group(p_group_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_leader integer;
  v_starts_at timestamp with time zone;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id, g.starts_at into v_team_id, v_leader, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  if v_team_id is null
     or not (public.is_own_player(v_leader)
             or public.has_team_permission(v_team_id, 'edit_schedule')
             or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Someone other than the leader deleting it, an officer or a site admin, is
  -- recorded with who did it (an officer's write).
  if not public.is_own_player(v_leader) then
    perform public.write_audit_log(
      v_team_id,
      'M+ Group Deleted',
      'mplus_groups',
      p_group_id,
      jsonb_build_object('starts_at', v_starts_at, 'leader_player_id', v_leader)
    );
  end if;

  -- Its post, if the bot has not made it yet (quiet hours can hold one).
  update discord_post_queue
  set status = 'skipped', last_error = 'The group was deleted'
  where team_id = v_team_id and action = 'mplusGroup' and status = 'queued'
    and (payload->>'groupId')::integer = p_group_id;

  delete from mplus_groups where id = p_group_id;
end;
$function$;
