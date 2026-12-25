-- #1891 (part 2 of 2): a Discord post naming the raiders who need a sim, on the
-- days and at the time a team picks on Settings > Loot > Sims.
--
-- 1. A fifth kind in team_discord_posts, 'sims_reminder', with the days it
--    posts on (several, unlike the weekly lineup's one), its time and zone,
--    and the last day the bot dealt with, so a day posts once at most.
-- 2. set_team_sims_reminder(): how an officer sets it, with the weekly
--    lineup's checks.
-- 3. set_team_discord_server(): changing the server clears the new columns
--    too, or the schedule check would refuse the change.
-- 4. team_discord_settings() lists the new kind with its days.

-- 1.
alter table public.team_discord_posts drop constraint team_discord_posts_kind_check;
alter table public.team_discord_posts add constraint team_discord_posts_kind_check
  check (kind in ('officer_requests', 'mplus_requests', 'rsvp_changes', 'weekly_lineup', 'sims_reminder'));

alter table public.team_discord_posts
  add column post_weekdays smallint[]
    check (cardinality(post_weekdays) between 1 and 7
           and post_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
           and array_position(post_weekdays, null) is null),
  add column post_done_on date
    check (post_done_on is null or kind = 'sims_reminder');

-- Each kind that posts on a schedule holds all of it while it is on, and no
-- other kind holds any.
alter table public.team_discord_posts drop constraint team_discord_posts_schedule_check;
alter table public.team_discord_posts add constraint team_discord_posts_schedule_check
  check (
    case
      when kind = 'weekly_lineup' and channel_id is not null
        then num_nonnulls(post_weekday, post_time, post_timezone) = 3 and post_weekdays is null
      when kind = 'sims_reminder' and channel_id is not null
        then num_nonnulls(post_weekdays, post_time, post_timezone) = 3 and post_weekday is null
      else num_nonnulls(post_weekday, post_weekdays, post_time, post_timezone) = 0
    end
  );

comment on column public.team_discord_posts.post_weekdays is
  'For the sims reminder only (#1891): the days it posts on, 0 is Sunday, in post_timezone.';
comment on column public.team_discord_posts.post_done_on is
  'For the sims reminder only (#1891): the last posting day dealt with, in post_timezone, whether it posted or nobody needed a sim. The bot takes a day by moving this on before it posts, so a day posts once at most.';
comment on column public.team_discord_posts.post_time is
  'For the weekly lineup (#1709) and the sims reminder (#1891): the time they post, in post_timezone.';
comment on column public.team_discord_posts.post_timezone is
  'For the weekly lineup (#1709) and the sims reminder (#1891): the time zone their days and time are in.';

-- 2.
create function public.set_team_sims_reminder(
  p_team_id integer,
  p_channel_id text,
  p_weekdays integer[],
  p_time time without time zone,
  p_timezone text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old team_discord_posts;
  v_days smallint[];
  v_now timestamp without time zone;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_discord_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_channel_id is not null then
    if p_channel_id !~ '^[0-9]{17,20}$' then
      raise exception 'That is not a Discord channel id';
    end if;
    -- Each day once, in order, so the same days picked in another order are
    -- no change.
    select array_agg(distinct d::smallint order by d::smallint) into v_days
      from unnest(p_weekdays) as d where d between 0 and 6;
    if v_days is null or exists (select 1 from unnest(p_weekdays) as d where d is null or d not between 0 and 6) then
      raise exception 'Pick the days it posts';
    end if;
    if p_time is null then
      raise exception 'Pick the time it posts';
    end if;
    -- Not the posix/ and right/ copies, which Deno's clock can't read (#1761).
    if p_timezone is null or p_timezone ~ '^(posix|right)/'
       or not exists (select 1 from pg_timezone_names z where z.name = p_timezone) then
      raise exception 'Pick a time zone';
    end if;
    v_now := now() at time zone p_timezone;
  end if;
  perform 1 from team_discord_config c where c.team_id = p_team_id for update;
  if not found then
    raise exception 'Pick the team''s Discord server first';
  end if;

  -- Locked, so a day the bot is taking right now is seen as posted below.
  select * into v_old from team_discord_posts p
   where p.team_id = p_team_id and p.kind = 'sims_reminder' for update;
  -- The same values again change nothing and log nothing.
  if v_old.channel_id is not distinct from p_channel_id
     and (p_channel_id is null
          or (v_old.post_weekdays = v_days and v_old.post_time = p_time and v_old.post_timezone = p_timezone)) then
    return;
  end if;

  -- Saving never posts at once: today counts as dealt with when its time has
  -- passed or it already posted today, and every earlier day always does.
  -- Off clears the schedule with the channel.
  insert into team_discord_posts (team_id, kind, channel_id, post_weekdays, post_time, post_timezone, post_done_on)
  values (p_team_id, 'sims_reminder', p_channel_id, v_days,
          case when p_channel_id is null then null else p_time end,
          case when p_channel_id is null then null else p_timezone end,
          case when p_channel_id is null then null
               when v_now::time >= p_time
                 or (v_old.last_posted_at at time zone p_timezone)::date = v_now::date then v_now::date
               else v_now::date - 1 end)
  on conflict (team_id, kind) do update
    set channel_id = excluded.channel_id, post_weekdays = excluded.post_weekdays,
        post_time = excluded.post_time, post_timezone = excluded.post_timezone,
        post_done_on = excluded.post_done_on, updated_at = now();

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Discord Post Set', 'teams', p_team_id,
          jsonb_build_object('kind', 'sims_reminder',
                             'from', jsonb_build_object('channel_id', v_old.channel_id, 'weekdays', v_old.post_weekdays,
                                                        'time', v_old.post_time, 'timezone', v_old.post_timezone),
                             'to', jsonb_build_object('channel_id', p_channel_id, 'weekdays', v_days,
                                                      'time', case when p_channel_id is null then null else p_time end,
                                                      'timezone', case when p_channel_id is null then null else p_timezone end)));
end;
$$;

comment on function public.set_team_sims_reminder(integer, text, integer[], time without time zone, text) is
  'Sets the team''s sims reminder (#1891): its channel, days, time and time zone; no channel turns it off. For whoever holds Change Discord settings on the team, or a site admin.';

revoke all on function public.set_team_sims_reminder(integer, text, integer[], time without time zone, text) from public, anon;
grant execute on function public.set_team_sims_reminder(integer, text, integer[], time without time zone, text) to authenticated;

-- 3.
CREATE OR REPLACE FUNCTION public.set_team_discord_server(p_team_id integer, p_server_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_old text;
  v_sheets integer;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_discord_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_server_id is null or p_server_id !~ '^[0-9]{17,20}$' then
    raise exception 'That is not a Discord server id';
  end if;
  if not exists (select 1 from teams t where t.id = p_team_id) then
    raise exception 'That team does not exist';
  end if;
  if not exists (select 1 from discord_server_access a
                  where a.person_id = my_person_id() and a.server_id = p_server_id
                    and a.verified_at > now() - interval '1 hour') then
    raise exception 'Pick a server you and the bot are both in';
  end if;

  -- A team's first pick inserts its row. Two officers making it at once: the
  -- second finds the first's row and changes it as any later pick does.
  insert into team_discord_config (team_id, guild_id) values (p_team_id, p_server_id)
  on conflict (team_id) do nothing;
  if not found then
    select c.guild_id into v_old from team_discord_config c where c.team_id = p_team_id for update;
    if v_old = p_server_id then
      return;
    end if;
    update team_discord_config
       set guild_id = p_server_id, old_bot = false,
           officer_channel_id = null, attendance_channel_id = null, signup_channel_id = null,
           mplus_ping_role_id = null, roster_ping_role_id = null, rsvp_ping_role_id = null,
           updated_at = now()
     where team_id = p_team_id;
    update team_discord_posts
       set channel_id = null, ping_role_id = null,
           post_weekday = null, post_weekdays = null, post_time = null, post_timezone = null, post_done_on = null,
           rsvp_when = null, rsvp_time = null, rsvp_timezone = null, rsvp_hours = null,
           updated_at = now()
     where team_id = p_team_id and (channel_id is not null or rsvp_when is not null);
    update discord_post_queue
       set status = 'skipped', last_error = 'The team changed its Discord server'
     where team_id = p_team_id and kind = 'rsvp_changes' and status = 'queued' and next_try_at > now();
    delete from team_discord_signup_sheets where team_id = p_team_id;
    get diagnostics v_sheets = row_count;
  end if;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Discord Server Set', 'teams', p_team_id,
          jsonb_build_object('from', v_old, 'to', p_server_id, 'sheets_removed', coalesce(v_sheets, 0)));
end;
$function$;

-- 4.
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
        from unnest(array['officer_requests', 'mplus_requests', 'rsvp_changes', 'weekly_lineup', 'sims_reminder']) with ordinality as k(kind, n)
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
