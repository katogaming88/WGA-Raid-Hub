-- Function public.set_team_sims_reminder: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_team_sims_reminder(p_team_id integer, p_channel_id text, p_weekdays integer[], p_time time without time zone, p_timezone text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
