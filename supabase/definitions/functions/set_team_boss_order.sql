-- Function public.set_team_boss_order: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_team_boss_order(p_team_id integer, p_encounter_ids integer[], p_expected_ids integer[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_current integer[];
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if not (
    public.has_team_permission(p_team_id, 'edit_schedule')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if not exists (select 1 from teams where id = p_team_id) then
    raise exception 'That team does not exist';
  end if;

  perform pg_advisory_xact_lock(hashtext('boss_lineup'), p_team_id);

  select coalesce(array_agg(encounter_id order by position, encounter_id), '{}') into v_current
  from team_boss_order
  where team_id = p_team_id;

  if p_expected_ids is null or v_current <> p_expected_ids then
    raise exception 'Someone else changed the team''s pull order since you opened it. Reload to see their change.';
  end if;

  if coalesce(cardinality(p_encounter_ids), 0) = 0
     or (select count(distinct e.id) from raid_encounters e where e.id = any (p_encounter_ids))
        <> cardinality(p_encounter_ids) then
    raise exception 'The order has to list each boss once.';
  end if;

  insert into team_boss_order (team_id, encounter_id, position, updated_at)
  select p_team_id, o.encounter_id, o.ord, now()
  from unnest(p_encounter_ids) with ordinality as o(encounter_id, ord)
  on conflict (team_id, encounter_id) do update set position = excluded.position, updated_at = excluded.updated_at;

  -- A boss saved before but not listed now goes after every listed one,
  -- keeping its order among the others.
  update team_boss_order t
     set position = r.n
    from (
      select encounter_id,
             row_number() over (order by array_position(p_encounter_ids, encounter_id) nulls last, position, encounter_id) as n
      from team_boss_order
      where team_id = p_team_id
    ) r
   where t.team_id = p_team_id and t.encounter_id = r.encounter_id and t.position <> r.n;

  -- Coming nights already filled that no officer has saved, one place per
  -- boss shared by both halves.
  update raid_night_bosses b
     set position = r.ord
    from (
      select n.id,
             dense_rank() over (partition by n.raid_date
                                order by o.position nulls last, n.position, n.encounter_id) as ord
      from raid_night_bosses n
      left join team_boss_order o on o.team_id = n.team_id and o.encounter_id = n.encounter_id
      where n.team_id = p_team_id and n.raid_date >= public.raid_today()
        and not exists (
          select 1 from raid_night_bosses s
          where s.team_id = n.team_id and s.raid_date = n.raid_date
            and (s.confirmed_at is not null or s.order_saved_at is not null)
        )
    ) r
   where b.id = r.id;

  perform public.write_audit_log(
    p_team_id,
    'Set Team Boss Order',
    'team_boss_order',
    null,
    jsonb_build_object(
      'bosses', (select jsonb_agg(e.name order by o.ord)
                   from unnest(p_encounter_ids) with ordinality as o(encounter_id, ord)
                   join raid_encounters e on e.id = o.encounter_id),
      'was', to_jsonb(v_current)
    )
  );
end;
$function$;
