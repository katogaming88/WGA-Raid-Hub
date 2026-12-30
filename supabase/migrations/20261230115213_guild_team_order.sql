-- #2372: a guild chooses the order its teams are listed in.
--
-- The team switcher and Guild settings listed teams by id and Join us by name.
-- All three now read sort_order, then id: a team with no place yet (every team
-- until the first move, and each new one after it) goes last, oldest first.

alter table public.teams add column sort_order integer;

comment on column public.teams.sort_order is
  'The team''s place in its guild''s lists (#2372), saved by set_guild_team_order(). Null goes last, by id.';

-- Saves the whole order at once. It has to name every team of the guild once,
-- archived and unlisted ones included, so a list read before a team was added
-- is refused instead of leaving that team out.
create function public.set_guild_team_order(p_guild_id integer, p_team_ids integer[])
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_was integer[];
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'rename_archive_teams') then
    raise exception 'Not authorized';
  end if;

  -- Locked, so two saves run one after the other. Not a full lock, which would
  -- hold up every write that points at the guild; a team added meanwhile has no
  -- place yet, so it goes last.
  perform 1 from guilds g where g.id = p_guild_id for no key update;

  select array_agg(t.id order by t.sort_order nulls last, t.id) into v_was
    from teams t where t.guild_id = p_guild_id;

  if (select array_agg(x order by x) from unnest(p_team_ids) as x)
     is distinct from (select array_agg(x order by x) from unnest(v_was) as x) then
    raise exception 'The guild''s teams changed since you opened this page. Reload and try again.';
  end if;
  -- No change, no write and no audit line.
  if p_team_ids is not distinct from v_was then
    return;
  end if;

  update teams t
     set sort_order = o.ord
    from unnest(p_team_ids) with ordinality as o(team_id, ord)
   where t.id = o.team_id and t.guild_id = p_guild_id;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, v_uid, 'Team Order Changed', 'guilds', p_guild_id,
          jsonb_build_object('order', to_jsonb(p_team_ids), 'was', to_jsonb(v_was)));
end;
$function$;

revoke all on function public.set_guild_team_order(integer, integer[]) from public, anon;
grant execute on function public.set_guild_team_order(integer, integer[]) to authenticated;

-- As it was, but in the guild's order instead of by name.
CREATE OR REPLACE FUNCTION public.team_recruiting_page(p_guild_key text, p_team_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'team_id', t.id,
           'name', t.name,
           'slug', t.slug,
           'taking_applications', r.taking_applications,
           'join_method', r.join_method,
           'ticket_link', r.ticket_link,
           'about', r.about,
           'schedule_note', r.schedule_note,
           'extra_night', r.extra_night,
           'raid_languages', r.raid_languages,
           'split_runs', r.split_runs,
           'alts_expected', r.alts_expected,
           'ptr_testing', r.ptr_testing,
           'min_item_level', r.min_item_level,
           'attendance_percent', r.attendance_percent,
           'trial_days', r.trial_days,
           'logs_required', r.logs_required,
           'other_requirements', r.other_requirements,
           'exceptional_line', case when r.exceptional_line_on then r.exceptional_line end,
           'spots', team_recruiting_spot_list(t.id),
           'nights', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'weekday', s.weekday,
                      'start_time', s.start_time,
                      'timezone', s.timezone,
                      'duration_minutes', s.duration_minutes,
                      'is_optional', s.is_optional,
                      'difficulty', s.difficulty) order by s.weekday, s.start_time)
               from raid_schedule s
              where s.team_id = t.id and s.active), '[]'::jsonb),
           'progress', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'zone', z.name,
                      'season', z.season,
                      'boss', e.name,
                      'mythic_date', p.mythic_date,
                      'mythic_best_pct', p.mythic_best_pct,
                      'heroic_date', p.heroic_date,
                      'heroic_best_pct', p.heroic_best_pct) order by z.sort_index, z.id, e.sort_index, e.id)
               from team_raid_progress p
               join raid_encounters e on e.id = p.encounter_id
               join raid_zones z on z.id = e.zone_id
              where p.team_id = t.id), '[]'::jsonb)
         ) order by t.sort_order nulls last, t.id), '[]'::jsonb)
    from guilds g
    join teams t on t.guild_id = g.id and t.archived_at is null
    join team_recruiting r on r.team_id = t.id
   where g.url_key = p_guild_key
     and case when p_team_key is null
              then r.listed_on_guild_page and not t.unlisted
              else t.slug = p_team_key and (r.taking_applications or r.listed_on_guild_page)
         end;
$function$;
