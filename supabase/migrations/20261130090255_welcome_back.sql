-- #1500: removing someone asks whether they're welcome back, and why not.
--
-- The answer is kept on the person, per guild, so it follows them to every
-- character and every team in the guild. A row exists only for someone marked
-- "not welcome back" at least once; a normal removal (Yes) writes nothing.
--
--   welcome_back    false while marked No; an officer flips it back to true
--   why_not         the required reason given with No
--   watch_note      optional note left when flipping back to Yes
--   officer_record  they held an officer role on a team in the guild when
--                   marked No. Survives a flip back to Yes; only a guild
--                   officer (Owner/Admin) clears it.
--
-- No direct access from the site: written by archive_team_member(),
-- set_welcome_back() and clear_officer_record(), read through team_welcome_back(),
-- which only officers pass. Raiders never read it.

create table public.welcome_back (
  guild_id integer not null references public.guilds (id) on delete cascade,
  person_id integer not null references public.people (id) on delete cascade,
  welcome_back boolean not null,
  why_not text not null check (char_length(btrim(why_not)) between 1 and 1000),
  marked_by integer references public.people (id) on delete set null,
  marked_at timestamptz not null default now(),
  watch_note text check (char_length(watch_note) <= 1000),
  welcomed_by integer references public.people (id) on delete set null,
  welcomed_at timestamptz,
  officer_record boolean not null default false,
  primary key (guild_id, person_id)
);

alter table public.welcome_back enable row level security;

create policy "Claude readers read welcome_back" on public.welcome_back
  for select to claude_readers using (true);

-- Functions only: every site privilege revoked, so a direct read or write
-- fails with 42501 rather than being filtered to nothing.
revoke all on table public.welcome_back from public, anon, authenticated, service_role;
grant select on table public.welcome_back to service_role;

-- Writes a No on the person behind a membership, for the membership's guild,
-- with whether they held an officer role there: this membership's own role
-- (read before it is archived, or as it was archived) or any other active one
-- in the guild. Re-marking someone keeps an officer record they already have.
-- Called by archive_team_member() and mark_not_welcome_back(), which check the
-- caller; nothing on the site calls it.
create function public.record_not_welcome_back(p_team_id integer, p_team_member_id integer, p_why_not text)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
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

revoke all on function public.record_not_welcome_back(integer, integer, text) from public, anon, authenticated, service_role;

-- Removing someone now takes Welcome back? and, for No, Why not?, in the same
-- call, so a removal cannot land without its answer. The new arguments default
-- to Yes, which keeps the current site's four-argument call working.
drop function public.archive_team_member(integer, integer, text, text);

create function public.archive_team_member(
  p_team_id integer,
  p_team_member_id integer,
  p_reason text,
  p_detail text,
  p_welcome_back boolean default true,
  p_why_not text default null
)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_team_id integer;
  v_role text;
  v_rank text;
  v_archived_at timestamptz;
  v_player_ids integer[];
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
  select team_id, role, rank, archived_at into v_team_id, v_role, v_rank, v_archived_at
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

  -- Already archived: nothing more to archive, but a No still counts, so a
  -- second removal running at the same moment cannot lose it (#1500).
  if v_archived_at is not null then
    if not p_welcome_back then
      perform public.record_not_welcome_back(p_team_id, p_team_member_id, p_why_not);
    end if;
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

  -- Not welcome back (#1500): on the person, for the whole guild, written
  -- before the archive below so the officer role still reads as held. A Yes
  -- leaves an earlier No alone: only set_welcome_back() lifts it.
  if not p_welcome_back then
    perform public.record_not_welcome_back(p_team_id, p_team_member_id, p_why_not);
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

comment on function public.archive_team_member(integer, integer, text, text, boolean, text) is
  'Officer-only: archives a team_members row for someone who left (#1355), and their active characters with it, rather than deleting either -- players.team_member_id is ON DELETE SET NULL, so a delete would sever an archived character''s history and free it for the next Battle.net import to claim as theirs (Rex''s review, 2026-09-28). Records the reason (one of the seven archive_player() takes) and the detail on each character it archives, in the audit entry with the archived character ids, and in removal_reasons, one row for the membership and one per character (#1427). An officer''s membership is archived only by the team leader or a site admin, the team leader''s only by a site admin. A second archive does nothing. team_invite_link_join() clears archived_at if they come back. Welcome back? (#1500): a No, with its required why-not, marks the person not welcome back across the guild in welcome_back, with whether they held an officer role there; a Yes writes nothing and never lifts an earlier No.';

revoke all on function public.archive_team_member(integer, integer, text, text, boolean, text) from public, anon;
grant execute on function public.archive_team_member(integer, integer, text, text, boolean, text) to authenticated;

-- Re-add is refused for someone marked not welcome back, on every path that
-- calls it (the app's Archived tab and the current site's Roster tab).
create or replace function public.restore_player(p_player_id integer, p_name_realm text default null::text, p_nickname text default null::text, p_class_spec_id integer default null::integer, p_is_trial boolean default null::boolean, p_join_date date default null::date)
 returns boolean
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_team_id integer;
  v_team_member_id integer;
  v_name_realm text;
  v_restored boolean := false;
  v_spec_label text;
begin
  select team_id, team_member_id, name_realm
    into v_team_id, v_team_member_id, v_name_realm
    from public.players where id = p_player_id;
  if v_team_id is null then
    raise exception 'Player % not found', p_player_id;
  end if;

  if not (public.has_team_permission(v_team_id, 'edit_roster')
          or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Asked about every linked character, not only one whose membership reads
  -- as archived: it locks the membership before the character is written, the
  -- order archive_team_member() takes, so an archive cannot land between this
  -- function's read and its update.
  if v_team_member_id is not null then
    v_restored := public.restore_team_member(v_team_id, v_team_member_id);
  end if;

  -- Not welcome back (#1500). Asked after restore_team_member() has locked the
  -- membership, so a No committed by an archive running at the same moment is
  -- seen here; the exception rolls the membership restore back with it.
  if exists (
    select 1 from public.team_members m
      join public.teams t on t.id = m.team_id
      join public.welcome_back w on w.person_id = m.person_id and w.guild_id = t.guild_id
     where m.id = v_team_member_id and not w.welcome_back
  ) then
    raise exception '% is marked not welcome back. An officer changes that on the Archived tab first.', v_name_realm;
  end if;


  -- A blank field keeps what the character had. Only the spelling of the name
  -- may change, and the link must still be the one read above, or the
  -- membership just restored would belong to someone else.
  update public.players
     set name_realm = coalesce(nullif(p_name_realm, ''), name_realm),
         nickname = coalesce(nullif(p_nickname, ''), nickname),
         class_spec_id = coalesce(p_class_spec_id, class_spec_id),
         is_trial = coalesce(p_is_trial, is_trial),
         join_date = coalesce(p_join_date, join_date),
         is_bench = false,
         archived_at = null
   where id = p_player_id
     and archived_at is not null
     and name_realm_key = coalesce(lower(replace(nullif(p_name_realm, ''), ' ', '')), name_realm_key)
     and team_member_id is not distinct from v_team_member_id;

  if not found then
    if exists (select 1 from public.players where id = p_player_id and archived_at is null) then
      raise exception '% is already on the roster', v_name_realm;
    end if;
    raise exception 'That name is not this character''s, or the character changed while being re-added';
  end if;

  select concat_ws(' ', cs.class, cs.spec, cs.role) into v_spec_label
    from public.players p
    join public.classes_specs cs on cs.id = p.class_spec_id
   where p.id = p_player_id;

  perform public.write_audit_log(
    v_team_id, 'Player Added', 'players', p_player_id,
    to_jsonb(concat_ws(', ',
      coalesce(v_spec_label, 'Unknown spec'),
      're-added',
      case when v_restored then 'membership restored' end))
  );

  return v_restored;
end $function$;

-- The marks for everyone with a membership on this team, current or archived,
-- by membership: the Archived tab's tag, the Roster's watch-closely note and
-- the Ranks page's officer warning. The team's officers, anyone who reads
-- every team in the guild, whoever changes its Team Owner, and site admins.
create function public.team_welcome_back(p_team_id integer)
 returns table (
   team_member_id integer,
   welcome_back boolean,
   why_not text,
   marked_by text,
   marked_at timestamptz,
   watch_note text,
   officer_record boolean
 )
 language plpgsql
 stable
 security definer
 set search_path = public
as $function$
declare
  v_guild_id integer;
begin
  select t.guild_id into v_guild_id from public.teams t where t.id = p_team_id;
  if v_guild_id is null then
    raise exception 'Team % not found', p_team_id;
  end if;
  if not (public.has_team_permission(p_team_id, 'edit_roster')
          or public.has_guild_permission(v_guild_id, 'view_every_team')
          or public.has_guild_permission(v_guild_id, 'change_team_owner')
          or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  return query
  select m.id, w.welcome_back, w.why_not,
         case when w.marked_by is null then null else public.guild_person_name(v_guild_id, w.marked_by) end,
         w.marked_at, w.watch_note, w.officer_record
    from public.team_members m
    join public.welcome_back w on w.person_id = m.person_id and w.guild_id = v_guild_id
   where m.team_id = p_team_id;
end;
$function$;

revoke all on function public.team_welcome_back(integer) from public, anon;
grant execute on function public.team_welcome_back(integer) to authenticated;

-- A guild officer (Owner or Admin) of the team's guild, or a site admin, lifts
-- a No: they're welcome back after all, with an optional watch-closely note
-- the Roster shows to officers. The officer record stays. Not any team's
-- officers, since a No speaks for the whole guild (Kat, 2026-11-30).
create function public.set_welcome_back(p_team_id integer, p_team_member_id integer, p_watch_note text default null)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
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

revoke all on function public.set_welcome_back(integer, integer, text) from public, anon;
grant execute on function public.set_welcome_back(integer, integer, text) to authenticated;

-- Only a guild officer (Owner or Admin) of the team's guild, or a site admin,
-- clears the record that someone was an officer when marked No.
create function public.clear_officer_record(p_team_id integer, p_team_member_id integer)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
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

revoke all on function public.clear_officer_record(integer, integer) from public, anon;
grant execute on function public.clear_officer_record(integer, integer) to authenticated;

-- Everyone marked in the team's guild, whatever team they were on: the
-- guild-wide list under the Archived tab (Kat, 2026-11-30). The same people
-- team_welcome_back() lets in. A name from their latest membership in the
-- guild, and every team they have been on there.
create function public.guild_welcome_back(p_team_id integer)
 returns table (
   name text,
   teams text,
   welcome_back boolean,
   why_not text,
   marked_by text,
   marked_at timestamptz,
   watch_note text,
   officer_record boolean
 )
 language plpgsql
 stable
 security definer
 set search_path = public
as $function$
declare
  v_guild_id integer;
begin
  select t.guild_id into v_guild_id from public.teams t where t.id = p_team_id;
  if v_guild_id is null then
    raise exception 'Team % not found', p_team_id;
  end if;
  if not (public.has_team_permission(p_team_id, 'edit_roster')
          or public.has_guild_permission(v_guild_id, 'view_every_team')
          or public.has_guild_permission(v_guild_id, 'change_team_owner')
          or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  return query
  select
    (select public.team_member_name(m.team_id, m.id)
       from public.team_members m
       join public.teams t on t.id = m.team_id
      where m.person_id = w.person_id and t.guild_id = v_guild_id
      order by m.archived_at is null desc, m.archived_at desc, m.id desc
      limit 1),
    (select string_agg(distinct t.name, ', ' order by t.name)
       from public.team_members m
       join public.teams t on t.id = m.team_id
      where m.person_id = w.person_id and t.guild_id = v_guild_id),
    w.welcome_back, w.why_not,
    case when w.marked_by is null then null else public.guild_person_name(v_guild_id, w.marked_by) end,
    w.marked_at, w.watch_note, w.officer_record
    from public.welcome_back w
   where w.guild_id = v_guild_id
   order by w.welcome_back, w.marked_at desc;
end;
$function$;

revoke all on function public.guild_welcome_back(integer) from public, anon;
grant execute on function public.guild_welcome_back(integer) to authenticated;

-- Marks someone not welcome back after the fact (#1500): only a membership
-- that is already archived on the team, including one archived before this
-- question was asked, and only by whoever could have archived it, with the
-- same three role checks archive_team_member() makes (fresh re-review on
-- PR #1973: without them an officer could mark the active leader).
create function public.mark_not_welcome_back(p_team_id integer, p_team_member_id integer, p_why_not text)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_team_id integer;
  v_role text;
  v_rank text;
  v_archived_at timestamptz;
begin
  if not (public.has_team_permission(p_team_id, 'edit_roster') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Locked, as archive_team_member() and restore_team_member() lock it, so a
  -- restore cannot land between this check and the mark.
  select team_id, role, rank, archived_at into v_team_id, v_role, v_rank, v_archived_at
    from public.team_members where id = p_team_member_id
    for update;
  if v_team_id is null or v_team_id <> p_team_id then
    raise exception 'That membership is not on this team';
  end if;
  if v_archived_at is null then
    raise exception 'They are still on the team. Archive them to answer Welcome back?';
  end if;

  if v_role = 'team_leader' and not public.is_site_admin() then
    raise exception 'Only a site admin can mark the team leader';
  end if;
  if v_role = 'officer'
     and not (p_team_id = any (public.my_leader_team_ids()) or public.is_site_admin()) then
    raise exception 'Only the team leader or a site admin can mark an officer';
  end if;
  if v_rank = 'assistant'
     and not (public.has_team_permission(p_team_id, 'promote_assistants')
              or public.is_site_admin()) then
    raise exception 'Only someone who can promote Assistants can mark one';
  end if;

  perform public.record_not_welcome_back(p_team_id, p_team_member_id, p_why_not);
end;
$function$;

revoke all on function public.mark_not_welcome_back(integer, integer, text) from public, anon;
grant execute on function public.mark_not_welcome_back(integer, integer, text) to authenticated;

-- restore_team_member() skips the not-welcome-back lock restore_player() adds,
-- so the site no longer calls it directly (fresh review on PR #1973). Every
-- caller is a database function (restore_player(), add_signup_to_roster(),
-- close_started_season_signups()), which runs it as its owner.
revoke execute on function public.restore_team_member(integer, integer) from public, anon, authenticated;
