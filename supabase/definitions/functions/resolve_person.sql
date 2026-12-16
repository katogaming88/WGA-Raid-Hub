-- Function public.resolve_person: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.resolve_person(p_discord_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_is_self boolean := p_discord_id is not distinct from public.current_discord_id();
  v_is_site_admin boolean := public.is_site_admin();
  -- The guild grid's view_every_team (#1647).
  v_guild_team_ids integer[] := public.my_guild_permission_team_ids('view_every_team');
  v_sees_all_teams boolean;
  v_person people%rowtype;
  v_grants text[];
  v_staff_admin boolean;
  v_result jsonb;
begin
  v_sees_all_teams := v_is_self or v_is_site_admin;

  if not (v_sees_all_teams or cardinality(public.my_permission_team_ids('edit_roster')) > 0 or cardinality(v_guild_team_ids) > 0) then
    raise exception 'Not authorized';
  end if;

  select * into v_person from people where discord_id = p_discord_id;

  -- A Moderator or Support member is Staff but not a site admin (#1520).
  select exists (select 1 from guild_grants g where g.person_id = v_person.id
                  and g.grant_type = 'site_admin' and coalesce(g.staff_rank, 'admin') in ('owner', 'admin'))
    into v_staff_admin;

  select coalesce(array_agg(g.grant_type), '{}') into v_grants
    from guild_grants g
   where g.person_id = v_person.id;

  if p_discord_id is null
     or not (
       exists (select 1 from team_members where person_id = v_person.id)
       or cardinality(v_grants) > 0
     ) then
    return null;
  end if;

  select jsonb_build_object(
    'discord_id', p_discord_id,
    'auth_user_id', v_person.auth_user_id,
    'site_admin', case when v_is_self or v_is_site_admin
                       then v_staff_admin end,
    'guild_officer', case when v_is_self or v_is_site_admin
                          then 'guild_officer' = any (v_grants) end,
    -- Shown to the callers who saw it before #1646 opened this function to
    -- edit_roster: the person, site admins, team officers, and (#1647)
    -- view_every_team, which today's guild officers hold as Admins.
    'boe_manager', ('boe_manager' = any (v_grants))
                   and (v_sees_all_teams or public.is_any_team_officer() or cardinality(v_guild_team_ids) > 0),
    'teams', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'team_id', tm.team_id,
                 'team_member_id', tm.id,
                 'role', tm.role,
                 'archived_at', tm.archived_at,
                 'characters', coalesce((
                   select jsonb_agg(
                            jsonb_build_object(
                              'player_id', p.id,
                              'name_realm', p.name_realm,
                              'url_code', p.url_code,
                              'archived_at', p.archived_at
                            )
                            order by p.archived_at desc nulls first, p.name_realm
                          )
                     from players p
                    where p.team_member_id = tm.id
                 ), '[]'::jsonb)
               )
               order by tm.team_id
             )
        from team_members tm
       where tm.person_id = v_person.id
         and (v_sees_all_teams
              or tm.team_id = any (v_guild_team_ids)
              or public.has_team_permission(tm.team_id, 'edit_roster'))
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$function$;
