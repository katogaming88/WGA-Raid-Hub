-- Function public.upload_game_data: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.upload_game_data(p_person_id integer, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_teams integer[];
  v_char record;
  v_key text;
  v_relayed boolean;
  v_written text[] := '{}'::text[];
  v_refused text[] := '{}'::text[];
begin
  if p_person_id is null or not exists (select 1 from people where id = p_person_id) then
    raise exception 'No such person.';
  end if;
  -- The addon prunes guildmates' copies after 14 days, so a real upload is
  -- small; this bounds a bad one.
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 2000000 then
    raise exception 'The upload is not an object, or is too large.';
  end if;

  -- The teams this person may upload for: manage_loot by their rank, as
  -- my_permission_team_ids() reads it for a signed-in caller.
  select coalesce(array_agg(distinct m.team_id), '{}') into v_teams
    from team_members m
   where m.person_id = p_person_id and m.archived_at is null
     and (m.rank = 'owner'
          or exists (select 1 from team_rank_permissions p
                      where p.team_id = m.team_id and p.rank = m.rank and p.permission = 'manage_loot'));

  -- The addon's own characters (RCPL_DB.characters) and the copies guildmates
  -- shared (RCPL_DB.guildData, each {receivedAt, data}), as the Sync app sends them.
  for v_char in
    select c.key as name_realm, c.value as parts
      from jsonb_each(case when jsonb_typeof(p_data -> 'characters') = 'object' then p_data -> 'characters' else '{}' end) c
    union all
    select g.key, g.value -> 'data'
      from jsonb_each(case when jsonb_typeof(p_data -> 'guildData') = 'object' then p_data -> 'guildData' else '{}' end) g
  loop
    v_key := lower(replace(v_char.name_realm, ' ', ''));
    v_relayed := not exists (
      select 1 from characters c where c.name_realm_key = v_key and c.person_id = p_person_id
      union all
      select 1 from players pl join team_members tm on tm.id = pl.team_member_id
       where pl.name_realm_key = v_key and tm.person_id = p_person_id
         and pl.archived_at is null and tm.archived_at is null
    );
    if jsonb_typeof(v_char.parts) is distinct from 'object' or v_char.name_realm !~ '\S'
       or (v_relayed and not exists (
         select 1 from players pl
          where pl.name_realm_key = v_key and pl.archived_at is null and pl.team_id = any (v_teams))) then
      v_refused := v_refused || v_char.name_realm;
      continue;
    end if;

    -- Each part with when the game saw it: the record's seenAt, or for bonus
    -- rolls the newest roll. Epoch seconds from the game's time(). A part
    -- seen more than a day ahead or 60 days back is skipped.
    with parts as (
      select 'vault' as part, v_char.parts -> 'vault' as data, v_char.parts #> '{vault,seenAt}' as seen
      -- These three keep seenAt for when the value last changed, and from
      -- addon 1.0.0-beta.8 checkedAt for when it was last read (Kat,
      -- 2026-12-01), so an unchanged value still lands on this week's row.
      union all select 'crests', v_char.parts #> '{crests,data}',
        coalesce(v_char.parts #> '{crests,checkedAt}', v_char.parts #> '{crests,seenAt}')
      union all select 'upgradeCaps', v_char.parts #> '{upgradeCaps,data}',
        coalesce(v_char.parts #> '{upgradeCaps,checkedAt}', v_char.parts #> '{upgradeCaps,seenAt}')
      union all select 'sparks', v_char.parts #> '{sparks,data}',
        coalesce(v_char.parts #> '{sparks,checkedAt}', v_char.parts #> '{sparks,seenAt}')
      union all select 'bonusRolls', v_char.parts -> 'bonusRolls',
        (select to_jsonb(max((r.value ->> 'time')::numeric)) from jsonb_array_elements(
           case when jsonb_typeof(v_char.parts #> '{bonusRolls,rolls}') = 'array'
                then v_char.parts #> '{bonusRolls,rolls}' else '[]' end) r
          where jsonb_typeof(r.value -> 'time') = 'number')
    ),
    -- The window is checked on the number, inside the case, so a value
    -- to_timestamp() cannot take (1e20) is skipped rather than failing the upload.
    dated as (
      select part, data,
             case when jsonb_typeof(seen) = 'number'
                       and (seen)::text::numeric between extract(epoch from now() - interval '60 days')
                                                     and extract(epoch from now() + interval '1 day')
                  then to_timestamp((seen)::text::numeric) end as seen_at
        from parts
       where data is not null
    ),
    kept as (
      select part,
             lockout_week_start(((seen_at at time zone 'UTC') - interval '15 hours')::date) as week_of,
             jsonb_build_object('seen_at', seen_at, 'relayed', v_relayed, 'uploaded_by', p_person_id, 'data', data) as value
        from dated
       where seen_at is not null
    )
    insert into character_weeks as w (name_realm, week_of, game_vault, game_crests, game_upgrade_caps, game_sparks, game_bonus_rolls)
    select v_char.name_realm, k.week_of,
           max(k.value::text) filter (where k.part = 'vault')::jsonb,
           max(k.value::text) filter (where k.part = 'crests')::jsonb,
           max(k.value::text) filter (where k.part = 'upgradeCaps')::jsonb,
           max(k.value::text) filter (where k.part = 'sparks')::jsonb,
           max(k.value::text) filter (where k.part = 'bonusRolls')::jsonb
      from kept k
     group by k.week_of
    on conflict (name_realm_key, week_of) do update set
      game_vault = game_part_newer(w.game_vault, excluded.game_vault),
      game_crests = game_part_newer(w.game_crests, excluded.game_crests),
      game_upgrade_caps = game_part_newer(w.game_upgrade_caps, excluded.game_upgrade_caps),
      game_sparks = game_part_newer(w.game_sparks, excluded.game_sparks),
      game_bonus_rolls = game_part_newer(w.game_bonus_rolls, excluded.game_bonus_rolls)
    -- An upload that changes nothing leaves the row alone, so it is not
    -- reported as written and the row's triggers do not run for it.
    where (w.game_vault, w.game_crests, w.game_upgrade_caps, w.game_sparks, w.game_bonus_rolls)
          is distinct from
          (game_part_newer(w.game_vault, excluded.game_vault),
           game_part_newer(w.game_crests, excluded.game_crests),
           game_part_newer(w.game_upgrade_caps, excluded.game_upgrade_caps),
           game_part_newer(w.game_sparks, excluded.game_sparks),
           game_part_newer(w.game_bonus_rolls, excluded.game_bonus_rolls));

    if found then
      v_written := v_written || v_char.name_realm;
    end if;
  end loop;

  return jsonb_build_object(
    'written', (select coalesce(jsonb_agg(distinct x), '[]') from unnest(v_written) x),
    'refused', (select coalesce(jsonb_agg(distinct x), '[]') from unnest(v_refused) x)
  );
end;
$function$;
