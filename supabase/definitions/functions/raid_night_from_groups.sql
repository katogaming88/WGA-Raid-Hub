-- Function public.raid_night_from_groups: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.raid_night_from_groups(p_team_id integer, p_raid_date date, p_plan text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
