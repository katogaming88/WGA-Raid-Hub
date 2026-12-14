-- Function public.record_not_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.record_not_welcome_back(p_team_id integer, p_team_member_id integer, p_why_not text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person_id integer;
  v_guild_id integer;
  v_was_officer boolean;
begin
  if nullif(btrim(p_why_not), '') is null then
    raise exception 'Say why they are not welcome back';
  end if;

  select m.person_id, t.guild_id into v_person_id, v_guild_id
    from public.team_members m
    join public.teams t on t.id = m.team_id
   where m.id = p_team_member_id and m.team_id = p_team_id;
  if v_person_id is null then
    raise exception 'That membership is not on this team';
  end if;

  select exists (
    select 1 from public.team_members m
      join public.teams t on t.id = m.team_id
     where m.person_id = v_person_id
       and t.guild_id = v_guild_id
       and m.role in ('officer', 'team_leader')
       and (m.archived_at is null or m.id = p_team_member_id)
  ) into v_was_officer;

  insert into public.welcome_back (guild_id, person_id, welcome_back, why_not, marked_by, officer_record)
  values (v_guild_id, v_person_id, false, btrim(p_why_not), public.my_person_id(), v_was_officer)
  on conflict (guild_id, person_id) do update
     set welcome_back = false,
         why_not = excluded.why_not,
         marked_by = excluded.marked_by,
         marked_at = now(),
         watch_note = null,
         welcomed_by = null,
         welcomed_at = null,
         officer_record = public.welcome_back.officer_record or excluded.officer_record;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, auth.uid(), 'Not Welcome Back', 'team_members', p_team_member_id,
          jsonb_build_object('name', public.team_member_name(p_team_id, p_team_member_id),
                             'why_not', btrim(p_why_not), 'officer_record', v_was_officer));
end;
$function$;
