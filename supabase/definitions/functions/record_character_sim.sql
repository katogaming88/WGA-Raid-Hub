-- Function public.record_character_sim: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.record_character_sim(p_player_id integer, p_difficulty text, p_class_spec_id integer, p_source text, p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text, p_target_count integer, p_fight_length integer, p_results jsonb, p_person_id integer, p_actor_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
