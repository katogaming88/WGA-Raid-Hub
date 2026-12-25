-- Function public.discord_save_sims: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_save_sims(p_discord_id text, p_team_id integer, p_player_id integer, p_class_spec_id integer, p_source text, p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text, p_target_count integer, p_fight_length integer, p_sims jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
