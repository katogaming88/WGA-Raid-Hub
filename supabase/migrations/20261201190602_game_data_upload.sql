-- #1440: what only the game knows, on the roster audit's weekly row.
--
-- The addon records, per character: the Great Vault as the game offers it and
-- the pick, crests on hand, upgrade caps per slot, sparks in bags and bank, and
-- the season's bonus rolls. It shares them with guildmates over guild sync
-- (addon #60), and an officer's Sync app uploads what their game holds (#1439:
-- any officer on the team, at least one per team; the newer data wins).
--
-- 1. Five columns on character_weeks, one per part. Each holds
--    {"seen_at": <when the game saw it>, "relayed": <bool>, "uploaded_by":
--    <people.id>, "data": <the addon's value>}. relayed is true when the
--    uploader does not own the character: it reached their game over guild
--    sync, so it is only as trustworthy as the guildmate's addon. uploaded_by
--    names whose Sync sent it, in place of an audit row: uploads come on every
--    logout, and the row itself says who wrote each part.
-- 2. game_part_newer(): keeps whichever of two parts the game saw later.
-- 3. upload_game_data(): the upload. The Sync app's calls arrive through an
--    Edge Function that checks its device key and names the account (#1452),
--    so this runs on the service role and takes the person, the way
--    discord_set_leave() does. A character is written when the person owns it,
--    or it is on the active roster of a team where they have manage_loot (Kat,
--    2026-12-01: the loot council, who also upload loot, #1442). Anything else
--    is refused and named in the result. Roles are read on every call, so an
--    officer who loses manage_loot loses the upload at once.

-- 1.
alter table public.character_weeks
  add column game_vault jsonb,
  add column game_crests jsonb,
  add column game_upgrade_caps jsonb,
  add column game_sparks jsonb,
  add column game_bonus_rolls jsonb;

comment on column public.character_weeks.game_vault is
  'The Great Vault as the game offered it (#1440): {seen_at, relayed, uploaded_by, data}, data the addon''s record (slots, items offered, the pick or currency). Filed under the week the game showed it: the items offered after a reset were earned the week before, so they set the previous week''s vault, which is worked out, when present.';
comment on column public.character_weeks.game_crests is
  'Crests on hand per track, from the game (#1440): {seen_at, relayed, uploaded_by, data}, data the addon''s list of {track, id, quantity, totalEarned}.';
comment on column public.character_weeks.game_upgrade_caps is
  'Per slot, the item level the cheaper upgrade cost reaches (#1440): {seen_at, relayed, uploaded_by, data}, data {slot: {character, account}}.';
comment on column public.character_weeks.game_sparks is
  'Unused sparks in bags and bank (#1440): {seen_at, relayed, uploaded_by, data}, data a count.';
comment on column public.character_weeks.game_bonus_rolls is
  'The season''s bonus rolls (#1440): {seen_at, relayed, uploaded_by, data}, data {season, rolls: [{boss, bossID, difficultyID, instance, instanceID, promptSpec, kind, link, quantity, specID, time}]}. seen_at is the newest roll.';

-- 2.
create function public.game_part_newer(p_old jsonb, p_new jsonb)
returns jsonb
language sql
stable
set search_path = public
as $$
  select case
    when p_new is null then p_old
    when p_old is null then p_new
    when (p_new ->> 'seen_at')::timestamptz > (p_old ->> 'seen_at')::timestamptz then p_new
    else p_old
  end;
$$;

revoke all on function public.game_part_newer(jsonb, jsonb) from public;
revoke execute on function public.game_part_newer(jsonb, jsonb) from anon, authenticated;
grant execute on function public.game_part_newer(jsonb, jsonb) to service_role;

-- 3.
create function public.upload_game_data(p_person_id integer, p_data jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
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
$$;

comment on function public.upload_game_data(integer, jsonb) is
  'The Sync app''s weekly game data upload (#1440), for the service role: writes the characters the person owns or may upload for (manage_loot on a team whose active roster has them), part by part, the newer seen_at winning. Returns {written, refused} by name.';

revoke all on function public.upload_game_data(integer, jsonb) from public;
revoke execute on function public.upload_game_data(integer, jsonb) from anon, authenticated;
grant execute on function public.upload_game_data(integer, jsonb) to service_role;
