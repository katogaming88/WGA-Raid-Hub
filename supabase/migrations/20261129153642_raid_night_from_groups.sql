-- #1933: every raid night shows the Boss Groups, however far out it is.
--
-- A night gets its own lineup rows only when the hourly fill reaches it, a
-- week ahead, or an officer edits it. Until then the new app showed it as
-- "not planned yet", so an officer who saved Boss Groups and opened a night
-- two weeks out saw an empty lineup and thought the groups had not saved.
--
-- raid_night_from_groups() returns, without writing anything, what
-- fill_raid_night() would write for one half of a night: its bosses, in the
-- team's pull order, a boss already killed this lockout skipped, and each
-- boss's group minus bench and removed raiders. The new app shows that for a
-- night with no rows of its own, so it always follows the current groups,
-- and fills the night (plan_raid_night) just before an officer's first edit.
-- Opening a night writes nothing.
--
-- It mirrors fill_raid_night()'s selects; a change to how a night fills
-- changes both. team_boss_order stays unreadable by the site: only its
-- order reaches the caller, as the positions.
--
-- Who may call: whoever reads the night's own rows (raid_night_bosses), the
-- team's edit_schedule and attendance holders, guild view_every_team holders,
-- site admins, and the team's raiders. Picked alts come with
-- their name, class and spec, as a teammate reads them on a filled night.

create function public.raid_night_from_groups(p_team_id integer, p_raid_date date, p_plan text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_difficulty text;
  v_bosses jsonb;
  v_places jsonb;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if not (
    p_team_id = any (public.my_permission_team_ids('edit_schedule'))
    or p_team_id = any (public.my_permission_team_ids('attendance'))
    or p_team_id = any (public.my_guild_permission_team_ids('view_every_team'))
    or public.is_site_admin()
    or exists (
      select 1 from players p
      where p.team_id = p_team_id
        and p.id = any (public.my_active_player_ids())
    )
  ) then
    raise exception 'Not authorized';
  end if;

  -- Not a raid that night, or not a half it plays: nothing to show.
  if not coalesce((select i.exists from public.raid_night_info(p_team_id, p_raid_date) i), false)
     or p_plan is null or not (p_plan = any (public.raid_night_plans(p_team_id, p_raid_date))) then
    return jsonb_build_object('bosses', '[]'::jsonb, 'places', '[]'::jsonb);
  end if;

  select i.difficulty into v_difficulty from public.raid_night_info(p_team_id, p_raid_date) i;

  -- As fill_raid_night() inserts raid_night_bosses, for one plan. When the
  -- night already has rows on its other half, as fill_raid_night() then
  -- re-ranks: a boss on that half keeps its place, a new boss goes after.
  with fresh as (
    select e.id as encounter_id,
           dense_rank() over (order by o.position nulls last, z.sort_index, z.id, e.sort_index, e.id) as position,
           k.id as kill_id
    from raid_encounters e
    join raid_zones z on z.id = e.zone_id
    left join team_boss_order o on o.team_id = p_team_id and o.encounter_id = e.id
    join seasons s on s.code = z.season
    left join lateral (
      select k.id
      from kills_before_night(p_team_id, e.id, p_raid_date, p_plan) k
      where v_difficulty is not null
      order by k.report_started_at, k.fight_id
      limit 1
    ) k on true
    where p_raid_date between s.starts_at and coalesce(s.ends_at, 'infinity'::date)
      and exists (select 1 from boss_groups g where g.team_id = p_team_id and g.encounter_id = e.id and g.plan = p_plan)
  ), had as (
    select b.encounter_id, min(b.position) as position
    from raid_night_bosses b
    where b.team_id = p_team_id and b.raid_date = p_raid_date and b.plan <> p_plan
    group by b.encounter_id
  ), night as (
    select f.encounter_id, f.kill_id,
           dense_rank() over (order by h.position nulls last, least(h.position, f.position),
                                       coalesce(f.encounter_id, h.encounter_id)) as position
    from fresh f
    full join had h on h.encounter_id = f.encounter_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'raid_date', p_raid_date,
           'encounter_id', x.encounter_id,
           'position', x.position,
           'skipped', x.kill_id is not null,
           'skipped_for_kill_id', x.kill_id,
           'confirmed_at', null
         ) order by x.position), '[]'::jsonb)
    into v_bosses
  from night x
  where x.encounter_id is not null;

  -- As fill_raid_night() inserts raid_night_lineups: the group of each boss
  -- not skipped, minus bench and removed raiders.
  select coalesce(jsonb_agg(jsonb_build_object(
           'encounter_id', g.encounter_id,
           'player_id', g.player_id,
           'character_id', g.character_id,
           'class_spec_id', g.class_spec_id,
           'character', case when c.id is not null then jsonb_build_object(
             'id', c.id, 'name', c.name, 'class_name', c.class_name, 'spec_name', c.spec_name) end
         ) order by g.id), '[]'::jsonb)
    into v_places
  from boss_groups g
  join players p on p.id = g.player_id and p.archived_at is null and not p.is_bench
  left join characters c on c.id = g.character_id
  where g.team_id = p_team_id and g.plan = p_plan
    and g.encounter_id in (
      select (b ->> 'encounter_id')::integer from jsonb_array_elements(v_bosses) b
      where not (b ->> 'skipped')::boolean
    );

  return jsonb_build_object('bosses', v_bosses, 'places', v_places);
end;
$$;

revoke all on function public.raid_night_from_groups(integer, date, text) from public, anon;
grant execute on function public.raid_night_from_groups(integer, date, text) to authenticated;
