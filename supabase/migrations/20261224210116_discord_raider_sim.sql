-- #1891 (part 1 of 2): a raider adds a sim from Discord with /raider sim.
--
-- The bot has no signed-in user: discord-interactions runs on the service
-- role and names the raider by their Discord account, as /raider received
-- (#1744) and /boe found (#1745) do. So what saving a sim checks and writes
-- moves out of save_character_sim() into one inner function both paths call.
--
-- 1. record_character_sim(): the checks, the rows and the audit line, for a
--    caller already allowed to save this character's sim.
-- 2. save_character_sim(): who may save, unchanged. Its audit line was written
--    through write_audit_log(), or directly for a raider it refuses; both
--    wrote the same row, which record_character_sim() now writes itself.
-- 3. discord_save_sims(): every difficulty in one report, all or none, for one
--    of the raider's own characters on the team.
-- 1 and 3 are for the service role only. Neither is SECURITY DEFINER, so the
-- service role, which could only read sims, gets the writes 1 makes.

grant insert, update on table public.character_sims to service_role;
grant insert, delete on table public.character_sim_results to service_role;

-- 1.
create function public.record_character_sim(
  p_player_id integer, p_difficulty text, p_class_spec_id integer, p_source text, p_report_id text,
  p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text,
  p_target_count integer, p_fight_length integer, p_results jsonb,
  p_person_id integer, p_actor_uid uuid)
 returns integer
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_team_id integer;
  v_name_realm text;
  v_class text;
  v_spec text;
  v_sim_id bigint;
  v_count integer;
  v_detail jsonb;
begin
  select p.team_id, mine.class, p.name_realm into v_team_id, v_class, v_name_realm
    from public.players p
    left join public.classes_specs mine on mine.id = p.class_spec_id
   where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null then
    raise exception 'Character not found on roster';
  end if;

  -- A character with no roster spec has no class to check against, so it
  -- takes no sims until an officer sets one (CodeRabbit on PR #1920).
  if v_class is null then
    raise exception 'Set the character''s spec on the roster first.';
  end if;
  select cs.spec into v_spec
    from public.classes_specs cs
   where cs.id = p_class_spec_id and cs.class = v_class;
  if v_spec is null then
    raise exception 'The sim isn''t for this character''s class.';
  end if;

  -- name_realm is "Name-Realm"; the realm may itself hold a dash.
  if coalesce(regexp_replace(lower(p_character_name), '[[:space:]_''’-]', '', 'g'), '')
       is distinct from regexp_replace(lower(split_part(v_name_realm, '-', 1)), '[[:space:]_''’-]', '', 'g')
     or coalesce(regexp_replace(lower(p_character_realm), '[[:space:]_''’-]', '', 'g'), '') = ''
     or regexp_replace(lower(p_character_realm), '[[:space:]_''’-]', '', 'g')
       is distinct from regexp_replace(lower(substr(v_name_realm, strpos(v_name_realm, '-') + 1)), '[[:space:]_''’-]', '', 'g')
  then
    raise exception 'The sim is for another character.';
  end if;

  if jsonb_typeof(p_results) is distinct from 'array'
     or jsonb_array_length(p_results) = 0 then
    raise exception 'The sim has no results.';
  end if;
  if jsonb_array_length(p_results) > 2000 then
    raise exception 'The sim has too many results.';
  end if;
  if p_simmed_at > now() + interval '1 day' then
    raise exception 'The sim''s date is in the future.';
  end if;

  -- One save per character at a time, so two at once can't both count nine
  -- below (CodeRabbit on PR #2297).
  perform pg_advisory_xact_lock(hashtext('character_sim'), p_player_id);

  -- At most ten sims per character, difficulty and spec, one per setup (the
  -- settings page allows ten setups): a new setup past that is refused, so
  -- nobody can fill the team's Priority page with thousands of results
  -- (the fresh-agent review on PR #1921). Replacing a setup's sim is fine.
  if not exists (
       select 1 from public.character_sims
        where player_id = p_player_id and difficulty = p_difficulty and class_spec_id = p_class_spec_id
          and fight_style is not distinct from nullif(trim(p_fight_style), '')
          and target_count is not distinct from p_target_count
          and fight_length is not distinct from p_fight_length)
     and (select count(*) from public.character_sims
           where player_id = p_player_id and difficulty = p_difficulty and class_spec_id = p_class_spec_id) >= 10 then
    raise exception 'This character already has ten sims at this difficulty and spec; remove one first.';
  end if;

  insert into public.character_sims
    (team_id, player_id, difficulty, class_spec_id, source, report_id, simmed_at, fight_style, target_count,
     fight_length, gear_item_level, added_by)
  values
    (v_team_id, p_player_id, p_difficulty, p_class_spec_id, p_source, p_report_id, p_simmed_at,
     nullif(trim(p_fight_style), ''), p_target_count, p_fight_length,
     (select round(avg(g.item_level), 2) from public.player_equipped_gear g
       where g.player_id = p_player_id and g.equipment_slot not in ('SHIRT', 'TABARD')),
     p_person_id)
  on conflict (player_id, difficulty, class_spec_id, fight_style, target_count, fight_length) do update
     set source = excluded.source,
         report_id = excluded.report_id,
         simmed_at = excluded.simmed_at,
         fight_style = excluded.fight_style,
         target_count = excluded.target_count,
         gear_item_level = excluded.gear_item_level,
         added_by = excluded.added_by,
         added_at = now()
  returning id into v_sim_id;

  delete from public.character_sim_results where sim_id = v_sim_id;

  insert into public.character_sim_results
    (sim_id, wow_item_id, item_name, slot, item_level, pct_gain, dps_gain, encounter_id, catalyst_from)
  select v_sim_id, r.wow_item_id, nullif(trim(r.item_name), ''), nullif(trim(r.slot), ''),
         r.item_level, r.pct_gain, r.dps_gain, r.encounter_id, r.catalyst_from
    from jsonb_to_recordset(p_results) as r(
           wow_item_id integer, item_name text, slot text, item_level integer,
           pct_gain numeric, dps_gain numeric, encounter_id integer, catalyst_from integer);
  get diagnostics v_count = row_count;

  v_detail := jsonb_build_object('summary', initcap(p_difficulty) || ' ' || v_spec || ' sim from '
    || case p_source when 'raidbots' then 'Raidbots' else 'QE Live' end
    || public.sim_setup_label(nullif(trim(p_fight_style), ''), p_target_count, p_fight_length)
    || ', ' || v_count || ' results');
  -- Someone who has only used Discord has no account to name as the actor.
  if p_actor_uid is null then
    v_detail := v_detail || jsonb_build_object('person_id', p_person_id);
  end if;
  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team_id, p_actor_uid, 'Sim Added', 'players', p_player_id, v_detail);
  return v_count;
end;
$function$;

revoke all on function public.record_character_sim(integer, text, integer, text, text, text, text, timestamp with time zone, text, integer, integer, jsonb, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.record_character_sim(integer, text, integer, text, text, text, text, timestamp with time zone, text, integer, integer, jsonb, integer, uuid)
  to service_role;

-- 2.
create or replace function public.save_character_sim(
  p_player_id integer, p_difficulty text, p_class_spec_id integer, p_source text, p_report_id text,
  p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text,
  p_target_count integer, p_fight_length integer, p_results jsonb)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_team_id integer;
  v_leader boolean;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select p.team_id, coalesce(tm.role = 'team_leader', false) into v_team_id, v_leader
    from public.players p
    left join public.team_members tm on tm.id = p.team_member_id and tm.archived_at is null
   where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null
     or not (coalesce(public.is_own_player(p_player_id), false)
             or (public.has_team_permission(v_team_id, 'manage_loot') and not v_leader)
             or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  return public.record_character_sim(p_player_id, p_difficulty, p_class_spec_id, p_source, p_report_id,
    p_character_name, p_character_realm, p_simmed_at, p_fight_style, p_target_count, p_fight_length, p_results,
    public.my_person_id(), auth.uid());
end;
$function$;

-- 3. p_sims is [{"difficulty": "heroic", "results": [...]}], one entry per
-- difficulty in the report, each entry's results as save_character_sim() takes them.
create function public.discord_save_sims(
  p_discord_id text, p_team_id integer, p_player_id integer, p_class_spec_id integer, p_source text,
  p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone,
  p_fight_style text, p_target_count integer, p_fight_length integer, p_sims jsonb)
 returns integer
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_person integer;
  v_uid uuid;
  v_sim jsonb;
  v_saved integer := 0;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  select pe.id, pe.auth_user_id into v_person, v_uid from public.people pe where pe.discord_id = p_discord_id;
  if v_person is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  if not exists (
    select 1 from public.players p
    join public.team_members tm on tm.id = p.team_member_id
    where p.id = p_player_id and p.team_id = p_team_id and p.archived_at is null
      and tm.person_id = v_person and tm.archived_at is null
  ) then
    raise exception 'No active roster character found for this team.';
  end if;
  -- The team's own switch, which takes sims off the profile too.
  if exists (
    select 1 from public.team_settings ts
    where ts.team_id = p_team_id and ts.config->'features'->>'loot' = 'false'
  ) then
    raise exception 'This team does not use sims.';
  end if;
  if jsonb_typeof(p_sims) is distinct from 'array' or jsonb_array_length(p_sims) = 0 then
    raise exception 'The sim has no results.';
  end if;

  for v_sim in select e from jsonb_array_elements(p_sims) e loop
    perform public.record_character_sim(p_player_id, v_sim->>'difficulty', p_class_spec_id, p_source, p_report_id,
      p_character_name, p_character_realm, p_simmed_at, p_fight_style, p_target_count, p_fight_length,
      v_sim->'results', v_person, v_uid);
    v_saved := v_saved + 1;
  end loop;
  return v_saved;
end;
$function$;

revoke all on function public.discord_save_sims(text, integer, integer, integer, text, text, text, text, timestamp with time zone, text, integer, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.discord_save_sims(text, integer, integer, integer, text, text, text, text, timestamp with time zone, text, integer, integer, jsonb)
  to service_role;
