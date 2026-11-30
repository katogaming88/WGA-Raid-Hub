-- Function public.archive_team_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.archive_team_member(p_team_id integer, p_team_member_id integer, p_reason text, p_detail text, p_welcome_back boolean DEFAULT true, p_why_not text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_role text;
  v_rank text;
  v_archived_at timestamptz;
  v_player_ids integer[];
  v_person_id integer;
  v_guild_id integer;
  v_was_officer boolean;
begin
  if not (
    public.has_team_permission(p_team_id, 'edit_roster')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  -- The same seven player_officer_notes.archived_reason accepts.
  if p_reason is null or p_reason not in
     ('schedule_conflict', 'performance', 'drama', 'moved_guilds', 'switching_mains', 'other', 'no_signup') then
    raise exception 'That is not one of the reasons a membership can be archived for';
  end if;

  if p_welcome_back is null then
    raise exception 'Say whether they are welcome back';
  end if;
  if not p_welcome_back and nullif(btrim(p_why_not), '') is null then
    raise exception 'Say why they are not welcome back';
  end if;

  -- Locked, so two archives of the same person cannot both pass the
  -- already-archived check below.
  select team_id, role, rank, archived_at, person_id
    into v_team_id, v_role, v_rank, v_archived_at, v_person_id
    from public.team_members where id = p_team_member_id
    for update;
  if v_team_id is null or v_team_id <> p_team_id then
    raise exception 'That membership is not on this team';
  end if;

  -- Ending an officer's membership is a role change, which belongs to the team
  -- leader or a site admin, as in admin_revoke_team_role(). The leader's own is
  -- a site admin's alone: a team left with no active leader can only be given
  -- one by a site admin.
  if v_role = 'team_leader' and not public.is_site_admin() then
    raise exception 'Only a site admin can archive the team leader';
  end if;
  if v_role = 'officer'
     and not (p_team_id = any (public.my_leader_team_ids()) or public.is_site_admin()) then
    raise exception 'Only the team leader or a site admin can archive an officer';
  end if;
  -- An Assistant comes back a Raider, so archiving one takes the rank away,
  -- which is the grid's "Promote raiders to Assistant and back" (#1646).
  if v_rank = 'assistant'
     and not (public.has_team_permission(p_team_id, 'promote_assistants')
              or public.is_site_admin()) then
    raise exception 'Only someone who can promote Assistants can archive one';
  end if;

  if v_archived_at is not null then
    return;
  end if;

  select coalesce(array_agg(p.id order by p.id), '{}') into v_player_ids
    from public.players p
   where p.team_member_id = p_team_member_id and p.archived_at is null;

  -- Logged before the archive: write_audit_log() re-checks the caller's own
  -- officer status live, so it has to run while the caller's rows read as
  -- they did when the call started.
  perform public.write_audit_log(
    p_team_id, 'team_member_archived', 'team_member', p_team_member_id,
    jsonb_build_object('reason', p_reason, 'detail', p_detail, 'player_ids', to_jsonb(v_player_ids))
  );

  -- Not welcome back (#1500): on the person, for the whole guild. Whether they
  -- were an officer is read before the archive below, from this membership
  -- and any other active one in the guild. A Yes leaves an earlier No alone:
  -- only set_welcome_back() lifts it.
  if not p_welcome_back then
    select t.guild_id into v_guild_id from public.teams t where t.id = p_team_id;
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
  end if;

  -- The membership's own reason (#1427). Its characters' rows come from the
  -- notes write below, through record_removal_reason().
  insert into public.removal_reasons (team_id, team_member_id, reason, detail, removed_by)
  values (p_team_id, p_team_member_id, p_reason, p_detail, public.my_person_id());

  update public.team_members set archived_at = now() where id = p_team_member_id;
  update public.players set archived_at = now() where id = any (v_player_ids);

  -- Only the two archive columns are written on conflict, as in
  -- archive_player(): an officer note already on the character stays.
  insert into public.player_officer_notes (player_id, team_id, archived_reason, archived_reason_detail)
  select player_id, p_team_id, p_reason, p_detail from unnest(v_player_ids) as player_id
  on conflict (player_id) do update
     set archived_reason = excluded.archived_reason,
         archived_reason_detail = excluded.archived_reason_detail;
end;
$function$;
