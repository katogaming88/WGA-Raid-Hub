-- Function public.set_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_welcome_back(p_team_id integer, p_team_member_id integer, p_watch_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person_id integer;
  v_guild_id integer;
  v_note text := nullif(btrim(p_watch_note), '');
begin
  if not (p_team_id = any (public.my_guild_officer_team_ids()) or public.is_site_admin()) then
    raise exception 'Only a guild officer can welcome them back';
  end if;

  select m.person_id, t.guild_id into v_person_id, v_guild_id
    from public.team_members m
    join public.teams t on t.id = m.team_id
   where m.id = p_team_member_id and m.team_id = p_team_id;
  if v_person_id is null then
    raise exception 'That membership is not on this team';
  end if;

  update public.welcome_back
     set welcome_back = true,
         watch_note = v_note,
         welcomed_by = public.my_person_id(),
         welcomed_at = now()
   where guild_id = v_guild_id and person_id = v_person_id and not welcome_back;
  if not found then
    raise exception 'They are not marked not welcome back';
  end if;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, auth.uid(), 'Welcome Back', 'team_members', p_team_member_id,
          jsonb_build_object('name', public.team_member_name(p_team_id, p_team_member_id),
                             'watch_note', v_note));
end;
$function$;
