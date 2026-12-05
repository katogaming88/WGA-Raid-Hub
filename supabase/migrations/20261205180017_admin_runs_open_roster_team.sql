-- #2022: a guild Admin running an open-roster team they aren't on (We Go
-- Forever) can save its officer bios and read its boss setups.
--
-- Both functions still asked for an officer spot on the team itself, so the
-- Admin #2001 lets run the team was turned away: the app showed the Admin the
-- Edit button on Team officers, and the save failed with "Not authorized";
-- the calendar's boss-setup bars stayed hidden. They now ask the team's
-- permissions, as everything has since #1647, which already count an
-- open-roster team's Admins at the Officer rank.
--
-- set_team_officer_bios(): promote_assistants, the permission behind the
-- app's Edit button (manageTeam), so the app and the database name the same
-- people. team_boss_setups(): edit_schedule, beside the team's active players
-- and site admins. What each touches doesn't change. create or replace keeps
-- both functions' execute grants.

create or replace function public.set_team_officer_bios(p_team_id integer, p_bios jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_config jsonb;
begin
  if not (public.has_team_permission(p_team_id, 'promote_assistants') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  update public.team_settings
  set config = config || jsonb_build_object('teamOfficerBios', p_bios)
  where team_id = p_team_id
  returning config into v_config;

  if not found then
    raise exception 'Not authorized';
  end if;

  perform public.write_audit_log(
    p_team_id,
    'Team Officer Bios Saved',
    'team_settings',
    null,
    jsonb_build_object('count', jsonb_array_length(p_bios))
  );

  return v_config;
end;
$$;

create or replace function public.team_boss_setups(p_team_id integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_plan boolean;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (
    public.has_team_permission(p_team_id, 'edit_schedule')
    or exists (
      select 1 from players p
      where p.id = any (public.my_active_player_ids()) and p.team_id = p_team_id
    )
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  select t.team_plan into v_plan from teams t where t.id = p_team_id;
  if not coalesce(v_plan, false) then
    return jsonb_build_object('team_plan', false, 'setups', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'team_plan', true,
    'setups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'encounter_id', s.encounter_id, 'role', s.role, 'raiders', s.raiders, 'kills', s.kills
             ) order by s.encounter_id, s.role, s.raiders)
      from boss_setups s
    ), '[]'::jsonb)
  );
end;
$$;
