-- #2058: saving Tonight's lineup saves that night only. The team's own pull
-- order, which only the old "every night after" choice wrote, is now read and
-- saved from the Default lineup tab.
--
-- A new team order moves coming nights already filled, except one an officer
-- saved: a lineup (confirmed_at) or that night's own pull order (Kat,
-- 2026-12-08), recorded from here on in order_saved_at. Coming nights ordered
-- before it are filled in from the audit log.

alter table public.raid_night_bosses add column order_saved_at timestamp with time zone;

comment on column public.raid_night_bosses.order_saved_at is
  'When an officer last saved this night''s own pull order (#2058). A night with it set keeps its order when the team''s order changes.';

update public.raid_night_bosses b set order_saved_at = a.created_at
from public.audit_log a
where a.action = 'Set Raid Night Boss Order' and a.detail->>'every_night' = 'false'
  and a.team_id = b.team_id and (a.detail->>'raid_date')::date = b.raid_date
  and b.raid_date >= public.raid_today();

drop function public.set_raid_night_boss_order(integer, date, integer[], integer[], boolean, text);

CREATE OR REPLACE FUNCTION public.set_raid_night_boss_order(p_team_id integer, p_raid_date date, p_encounter_ids integer[], p_expected_ids integer[], p_plan text DEFAULT 'mythic'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_current integer[];
  v_places integer[];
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

  if p_plan is null or p_plan not in ('heroic', 'mythic') then
    raise exception 'Pick the Heroic or the Mythic plan.';
  end if;

  if p_raid_date is null or not coalesce((select i.exists from public.raid_night_info(p_team_id, p_raid_date) i), false) then
    raise exception 'There is no raid that night.';
  end if;

  perform pg_advisory_xact_lock(hashtext('boss_lineup'), p_team_id);

  -- The half's bosses in pull order, and the places they hold.
  select coalesce(array_agg(encounter_id order by position, encounter_id), '{}'),
         coalesce(array_agg(position order by position, encounter_id), '{}')
    into v_current, v_places
  from raid_night_bosses
  where team_id = p_team_id and raid_date = p_raid_date and plan = p_plan;

  if cardinality(v_current) = 0 then
    raise exception 'That night has no bosses planned yet.';
  end if;

  if p_expected_ids is null or v_current <> p_expected_ids then
    raise exception 'Someone else changed this night''s pull order since you opened it. Reload to see their change.';
  end if;

  if coalesce(cardinality(p_encounter_ids), 0) <> cardinality(v_current)
     or (select array_agg(x order by x) from unnest(p_encounter_ids) x)
        is distinct from (select array_agg(x order by x) from unnest(v_current) x) then
    raise exception 'The order has to list every boss on the night once.';
  end if;

  -- The listed bosses swap places among the places they hold, on both
  -- halves; a boss only on the other half keeps its place.
  update raid_night_bosses b
     set position = v_places[o.ord]
    from unnest(p_encounter_ids) with ordinality as o(encounter_id, ord)
   where b.team_id = p_team_id and b.raid_date = p_raid_date and b.encounter_id = o.encounter_id;

  -- Marks the night's order as an officer's own, so a later change to the
  -- team's order leaves it alone.
  update raid_night_bosses set order_saved_at = now()
   where team_id = p_team_id and raid_date = p_raid_date;

  perform public.write_audit_log(
    p_team_id,
    'Set Raid Night Boss Order',
    'raid_night_bosses',
    null,
    jsonb_build_object(
      'raid_date', p_raid_date,
      'plan', p_plan,
      'bosses', (select jsonb_agg(e.name order by o.ord)
                   from unnest(p_encounter_ids) with ordinality as o(encounter_id, ord)
                   join raid_encounters e on e.id = o.encounter_id),
      'was', to_jsonb(v_current)
    )
  );
end;
$function$;

alter function public.set_raid_night_boss_order(integer, date, integer[], integer[], text) owner to postgres;

comment on function public.set_raid_night_boss_order(integer, date, integer[], integer[], text) is
  'Boss Lineup (#1679, #2058): one raid night''s pull order, every boss on one half listed once. Refused when that half''s order changed since p_expected_ids was read. Changes that night only. edit_schedule or site admin.';

revoke all on function public.set_raid_night_boss_order(integer, date, integer[], integer[], text) from public, anon;
grant execute on function public.set_raid_night_boss_order(integer, date, integer[], integer[], text) to authenticated;

-- The team's pull order, for the Default lineup tab. Read like a night's rows.
create function public.team_pull_order(p_team_id integer)
returns integer[]
language plpgsql
stable
security definer
set search_path = public
as $$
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

  return coalesce(
    (select array_agg(encounter_id order by position, encounter_id) from team_boss_order where team_id = p_team_id),
    '{}');
end;
$$;

alter function public.team_pull_order(integer) owner to postgres;

comment on function public.team_pull_order(integer) is
  'The team''s pull order as boss ids, first pull first; empty when the team has none (#2058). The team''s raiders, edit_schedule and attendance holders, guild view_every_team and site admins.';

revoke all on function public.team_pull_order(integer) from public, anon;
grant execute on function public.team_pull_order(integer) to authenticated;

create function public.set_team_boss_order(p_team_id integer, p_encounter_ids integer[], p_expected_ids integer[])
returns void
language plpgsql
security definer
set search_path = public
as $$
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
$$;

alter function public.set_team_boss_order(integer, integer[], integer[]) owner to postgres;

comment on function public.set_team_boss_order(integer, integer[], integer[]) is
  'Default lineup (#2058): the team''s pull order. New nights fill in it, and coming nights no officer has saved move to it. Refused when the order changed since p_expected_ids was read. edit_schedule or site admin.';

revoke all on function public.set_team_boss_order(integer, integer[], integer[]) from public, anon;
grant execute on function public.set_team_boss_order(integer, integer[], integer[]) to authenticated;

comment on table public.team_boss_order is
  'The order a team pulls its bosses in (#1679), saved from the Default lineup tab (#2058). New raid nights fill in this order; a boss with no row fills after, in the game''s order. Written and read only by the lineup functions.';
