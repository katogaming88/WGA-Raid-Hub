-- Function public.clear_officer_record: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.clear_officer_record(p_team_id integer, p_team_member_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person_id integer;
  v_guild_id integer;
begin
  if not (p_team_id = any (public.my_guild_officer_team_ids()) or public.is_site_admin()) then
    raise exception 'Only a guild officer can clear this';
  end if;

  select m.person_id, t.guild_id into v_person_id, v_guild_id
    from public.team_members m
    join public.teams t on t.id = m.team_id
   where m.id = p_team_member_id and m.team_id = p_team_id;
  if v_person_id is null then
    raise exception 'That membership is not on this team';
  end if;

  update public.welcome_back
     set officer_record = false
   where guild_id = v_guild_id and person_id = v_person_id and officer_record;
  if not found then
    raise exception 'There is no officer record to clear';
  end if;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, auth.uid(), 'Officer Record Cleared', 'team_members', p_team_member_id,
          jsonb_build_object('name', public.team_member_name(p_team_id, p_team_member_id)));
end;
$function$;
