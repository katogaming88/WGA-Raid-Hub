-- #1991: sim gains in the Sync app's export, per item and track, so the
-- addon's voting window can show them (addon #62).
--
-- A team on Council with sims (#2242) gets a gain for every raider with a sim
-- for their roster spec; a team on the Priority system gets one for each
-- ranked raider. Other systems get none. A raider with no sim, or whose sims
-- do not have the item, carries no gain and the addon shows a dash.
--
-- Each gain is the number the Priority page shows: the rules are setupGains()
-- and trackGains() in app/src/sims/sims.ts, rebuilt here, with the team's sim
-- settings read the way asSimSettings() reads them:
--   * the roster spec's sim at Heroic for Hero and Mythic for Myth;
--   * each setup takes the newest Raidbots sim run as it, else the newest
--     QE Live sim (which stands in for every setup); the gain is the weighted
--     average over the setups, a setup with no up-to-date sim counting as no
--     gain; with no up-to-date sim at all, the out-of-date ones give it;
--   * each item at the team's upgrade level for that difficulty;
--   * out of date by age (days, or a weekday at reset) or by gear rise; a team
--     that hides out-of-date sims drops them;
--   * a tier token carries the gain of the piece it becomes for the raider's
--     class this season.
--
-- Only the Sync export carries this. The pasted /rcpl import string is still
-- build_rclc_export() alone. Each track gains a `sims` key, which an addon that
-- does not know it ignores, so formatVersion stays 1:
--   "sims": { "gains": { "<wowItemId>": { "Name-Realm": 1.3 } },
--             "outOfDate": ["Name-Realm"] }
-- Out of date is per raider and track, not per item, so it is one list.
--
-- Size: a sim has results only for items the spec can use, so a 25-raider team
-- is a few thousand entries per track at most (~25 bytes each).

create function public.build_rclc_sim_gains(p_team_id integer, p_season text, p_track text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_config jsonb;
  v_system text;
  v_difficulty text;
  v_upgrade text;
  v_since timestamptz;
  v_weekday integer;
  v_days numeric;
  v_gear_rise numeric;
  v_hide boolean;
  v_result jsonb;
begin
  if not (public.has_team_permission(p_team_id, 'view_loot') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_track is null or p_track not in ('Hero', 'Myth') then
    raise exception 'Invalid track';
  end if;

  select ts.config into v_config from public.team_settings ts where ts.team_id = p_team_id;
  v_config := coalesce(v_config, '{}'::jsonb);
  -- asLootSystem(): anything unknown is the Priority system.
  v_system := case when v_config ->> 'lootSystem' in ('council', 'sims', 'wishlist')
                   then v_config ->> 'lootSystem' else 'priority' end;
  if v_system not in ('sims', 'priority') then
    return '{}'::jsonb;
  end if;

  v_difficulty := case p_track when 'Hero' then 'heroic' else 'mythic' end;
  v_upgrade := case when v_config -> 'simUpgrade' ->> v_difficulty = 'drop' then 'drop' else 'max' end;
  v_hide := coalesce(v_config ->> 'simStaleThen' = 'hide', false);
  -- Numbers are read as asSimSettings() reads them, through JavaScript's
  -- Number(): 14, 14.0 and "14" are all 14 (CodeRabbit on PR #2284). Each
  -- cast sits behind a CASE that has already matched its text, so a value
  -- that is not a number never reaches it.
  -- Out of date when gear has gone up this many item levels: an explicit null
  -- is never, 3 or 6 as saved, anything else the default 3.
  v_gear_rise := case
    when jsonb_typeof(v_config -> 'simGearRise') = 'null' then null
    when v_config ->> 'simGearRise' ~ '^[36](\.0*)?$' then (v_config ->> 'simGearRise')::numeric
    else 3 end;
  -- A sim run before v_since is out of date by age.
  if v_config ->> 'simStaleMode' = 'weekday' then
    -- lastWeekday(): the latest start of that weekday at the weekly reset's
    -- hour, 15:00 UTC, at or before now.
    -- Number.isInteger(): a JSON number only, not a string.
    v_weekday := case when jsonb_typeof(v_config -> 'simStaleWeekday') = 'number'
                           and v_config ->> 'simStaleWeekday' ~ '^[0-6](\.0*)?$'
                      then (v_config ->> 'simStaleWeekday')::numeric::integer else 2 end;
    v_since := (date_trunc('day', now() at time zone 'utc') + interval '15 hours'
                - make_interval(days => (extract(dow from now() at time zone 'utc')::integer - v_weekday + 7) % 7))
               at time zone 'utc';
    if v_since > now() then
      v_since := v_since - interval '7 days';
    end if;
  else
    v_days := case when v_config ->> 'simStaleDays' ~ '^[0-9]{1,6}(\.[0-9]*)?$'
                   then (v_config ->> 'simStaleDays')::numeric end;
    v_since := now() - make_interval(days => case
      when v_days = trunc(v_days) and v_days between 1 and 365 then v_days::integer else 14 end);
  end if;

  with raw_setups as (
    select e.s, e.o
      from jsonb_array_elements(case when jsonb_typeof(v_config -> 'simSetups') = 'array'
                                     then v_config -> 'simSetups' else '[]'::jsonb end)
           with ordinality as e(s, o)
     where jsonb_typeof(e.s) = 'object'
  ),
  parsed_setups as (
    select
      o,
      case when jsonb_typeof(s -> 'fightStyle') = 'string' then s ->> 'fightStyle' end as fight_style,
      case when jsonb_typeof(s -> 'targets') in ('number', 'string') and s ->> 'targets' ~ '^[0-9]{1,6}(\.[0-9]*)?$'
           then (s ->> 'targets')::numeric end as targets,
      case when jsonb_typeof(s -> 'minutes') in ('number', 'string') and s ->> 'minutes' ~ '^[0-9]{1,6}(\.[0-9]*)?$'
           then (s ->> 'minutes')::numeric end as minutes,
      -- Number(null) is 0; a weight that is no number at all, or below 0, is 1.
      case when jsonb_typeof(s -> 'weight') in ('number', 'string') and s ->> 'weight' ~ '^[0-9]+(\.[0-9]*)?$'
           then (s ->> 'weight')::numeric
           when jsonb_typeof(s -> 'weight') = 'null' then 0
           else 1 end as weight
    from raw_setups
  ),
  valid_setups as (
    select row_number() over (order by o) as i, fight_style, targets::integer as targets, minutes::integer as minutes, weight
      from parsed_setups
     where fight_style is not null
       and targets = trunc(targets) and targets between 1 and 100
       and minutes = trunc(minutes) and minutes between 1 and 60
  ),
  -- With none saved, the default: Single target, Patchwerk, 1 target, 5 min.
  setups as (
    select i, fight_style, targets, minutes, weight from valid_setups
    union all
    select 1, 'Patchwerk', 1, 5, 1 where not exists (select 1 from valid_setups)
  ),
  roster as (
    select p.id as player_id, p.name_realm, p.class_spec_id, cs.class
      from public.players p
      join public.classes_specs cs on cs.id = p.class_spec_id
     where p.team_id = p_team_id and p.archived_at is null
  ),
  -- gearLevels(): the average equipped item level, shirt and tabard aside.
  gear as (
    select player_id, round(avg(item_level), 2) as gear_now
      from public.player_equipped_gear
     where team_id = p_team_id and item_level is not null and equipment_slot not in ('SHIRT', 'TABARD')
     group by player_id
  ),
  -- The roster spec's sims at the track's difficulty; setup_i 0 is QE Live
  -- (every setup), null a Raidbots sim that matches no setup now.
  sims as (
    select
      s.id, s.player_id, s.simmed_at,
      (s.simmed_at < v_since
       or (v_gear_rise is not null and s.gear_item_level is not null and g.gear_now is not null
           and g.gear_now - s.gear_item_level >= v_gear_rise)) as stale,
      case
        when s.source = 'qe_live' then 0
        when s.fight_style is null or s.fight_length is null then null
        else (select min(st.i) from setups st
               where lower(st.fight_style) = lower(s.fight_style)
                 and st.targets = s.target_count
                 and st.minutes * 60 = s.fight_length)
      end as setup_i
    from public.character_sims s
    join roster r on r.player_id = s.player_id and r.class_spec_id = s.class_spec_id
    left join gear g on g.player_id = s.player_id
    where s.team_id = p_team_id and s.difficulty = v_difficulty
  ),
  live as (
    select * from sims where setup_i is not null and not (v_hide and stale)
  ),
  -- Each setup's sim: the newest run as it, else the newest QE Live one.
  picks as (
    select r.player_id, st.i, st.weight, pk.id as sim_id, pk.stale
      from (select distinct player_id from live) r
     cross join setups st
      left join lateral (
        select l.id, l.stale from live l
         where l.player_id = r.player_id and l.setup_i in (st.i, 0)
         order by (l.setup_i = st.i) desc, l.simmed_at desc, l.id
         limit 1
      ) pk on true
  ),
  player_state as (
    select player_id,
           bool_or(sim_id is not null and not stale) as any_fresh,
           sum(weight) as total,
           count(*) as n
      from picks
     group by player_id
  ),
  -- The setups that count: the up-to-date ones, or with none, every one with
  -- a sim. A setup with no sim counts as no gain, so it simply adds nothing.
  used as (
    select p.player_id, p.i, p.sim_id,
           case when ps.total > 0 then p.weight / ps.total else 1.0 / ps.n end as w,
           not ps.any_fresh as stale
      from picks p
      join player_state ps using (player_id)
     where p.sim_id is not null and (not ps.any_fresh or not p.stale)
  ),
  -- bestPerItem(): each item at the team's upgrade level, then its best slot.
  best as (
    select distinct on (u.player_id, u.i, cr.wow_item_id)
           u.player_id, u.w, u.stale, cr.wow_item_id, cr.pct_gain
      from used u
      join public.character_sim_results cr on cr.sim_id = u.sim_id
     order by u.player_id, u.i, cr.wow_item_id,
              case when v_upgrade = 'max' then cr.item_level else -cr.item_level end desc,
              cr.pct_gain desc
  ),
  gains as (
    select player_id, wow_item_id, trim_scale(round(sum(w * pct_gain), 3)) as pct, bool_or(stale) as stale
      from best
     group by player_id, wow_item_id
  ),
  -- Keyed by the item the export names: an item's own gain, or for a tier
  -- token, the gain of the piece it becomes for the raider's class.
  entries as (
    select r.player_id, r.name_realm, i.id as item_id, i.wow_item_id, g.pct, g.stale
      from gains g
      join roster r using (player_id)
      join public.items i on i.wow_item_id = g.wow_item_id
     where i.source = 'raid' and not i.is_placeholder
       and not exists (select 1 from public.tier_token_map t
                        where t.token_item_id = i.id and t.season = p_season and t.class = r.class)
    union all
    select r.player_id, r.name_realm, tok.id, tok.wow_item_id, g.pct, g.stale
      from public.tier_token_map t
      join public.items tok on tok.id = t.token_item_id
      join public.items piece on piece.id = t.resolved_item_id
      join roster r on r.class = t.class
      join gains g on g.player_id = r.player_id and g.wow_item_id = piece.wow_item_id
     where t.season = p_season and tok.wow_item_id is not null
  ),
  -- On the Priority system, only raiders ranked on the item.
  shown as (
    select e.* from entries e
     where v_system = 'sims'
        or exists (select 1 from public.priority_order po
                    where po.team_id = p_team_id and po.season = p_season and po.track = p_track
                      and po.item_id = e.item_id and po.player_id = e.player_id)
  )
  select jsonb_build_object('sims', jsonb_build_object(
    'gains', coalesce((select jsonb_object_agg(wow_item_id::text, names)
                         from (select wow_item_id, jsonb_object_agg(name_realm, pct) as names
                                 from shown group by wow_item_id) x), '{}'::jsonb),
    'outOfDate', coalesce((select jsonb_agg(distinct name_realm order by name_realm)
                             from shown where stale), '[]'::jsonb)
  ))
  into v_result;

  return v_result;
end;
$$;

comment on function public.build_rclc_sim_gains(integer, text, text) is
  'Sim gains for one track of the Sync export (#1991): every raider with a sim on Council with sims, each ranked raider on the Priority system, as the Priority page reads them. Needs view_loot on the team.';

revoke all on function public.build_rclc_sim_gains(integer, text, text) from public;
revoke execute on function public.build_rclc_sim_gains(integer, text, text) from anon;
grant execute on function public.build_rclc_sim_gains(integer, text, text) to authenticated;

-- Each track's part is build_rclc_export() plus its sim gains.
create or replace function public.build_rclc_sync_export(p_team_id integer, p_season text)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'formatVersion', 1,
    'writtenAt', now(),
    'teamId', p_team_id,
    'season', p_season,
    'tracks', jsonb_build_object(
      'Hero', public.build_rclc_export(p_team_id, p_season, 'Hero')
              || public.build_rclc_sim_gains(p_team_id, p_season, 'Hero'),
      'Myth', public.build_rclc_export(p_team_id, p_season, 'Myth')
              || public.build_rclc_sim_gains(p_team_id, p_season, 'Myth')
    )
  );
$$;

comment on function public.build_rclc_sync_export(integer, text) is
  'Both priority tracks for the Sync app (#1441): build_rclc_export() for Hero and Myth, each with its sim gains (#1991), a format version and the time written. Needs view_loot on the team.';
