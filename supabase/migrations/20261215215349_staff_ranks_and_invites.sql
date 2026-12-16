-- #1520: Staff have ranks, and join by a one-time invite that an Owner or
-- Admin approves.
--
-- Staff are the guild_grants rows of type 'site_admin' (#942). A new column
-- gives each its rank: owner (one only), admin, moderator or support. A row
-- with no rank, as every row made by admin_grant_site_admin() until the
-- current site retires, counts as an Admin.
--
-- is_site_admin() now means Owner or Admin, so every Staff-only function and
-- rule that asks it keeps its meaning for today's two people, and a Moderator
-- or Support member (who have no powers built yet beyond what #1515, #1951
-- and #1954 add) passes none of them. is_staff() answers for any rank.
--
-- Decided with Kat on 2026-12-15: only the Owner approves an Admin, the
-- rank table in #1520 is final, and two-factor for Staff is its own issue.

alter table public.guild_grants add column staff_rank text;

comment on column public.guild_grants.staff_rank is
  'A Staff member''s rank (#1520): owner, admin, moderator or support. Only on a site_admin row; null counts as admin until the current site retires admin_grant_site_admin().';

alter table public.guild_grants add constraint guild_grants_staff_rank_check
  check (staff_rank is null or (grant_type = 'site_admin' and staff_rank in ('owner', 'admin', 'moderator', 'support')));

-- One Owner for the whole site.
create unique index guild_grants_one_owner on public.guild_grants (grant_type) where staff_rank = 'owner';

-- Today's two site admins: the first made is Kat (the Owner), the other Rex.
update public.guild_grants g
   set staff_rank = case when g.id = (select min(id) from public.guild_grants where grant_type = 'site_admin')
                         then 'owner' else 'admin' end
 where g.grant_type = 'site_admin';

CREATE OR REPLACE FUNCTION public.is_site_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from guild_grants g
      join people p on p.id = g.person_id
     where p.auth_user_id = auth.uid()
       and g.grant_type = 'site_admin'
       and coalesce(g.staff_rank, 'admin') in ('owner', 'admin')
  );
$function$;

-- Any rank, for what a Moderator or Support member may do.
CREATE OR REPLACE FUNCTION public.staff_rank()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(g.staff_rank, 'admin')
    from guild_grants g
    join people p on p.id = g.person_id
   where p.auth_user_id = auth.uid()
     and g.grant_type = 'site_admin';
$function$;

CREATE OR REPLACE FUNCTION public.is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select public.staff_rank() is not null; $function$;

revoke execute on function public.staff_rank() from public, anon;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.staff_rank() to authenticated;
grant execute on function public.is_staff() to authenticated;

-- The invites. Nobody reads or writes this table directly: the functions
-- below are the only way in. The link's code is kept as a hash, so reading
-- the table never gives a working link.
create table public.staff_invites (
  id serial primary key,
  code_hash text not null unique,
  rank text not null check (rank in ('admin', 'moderator', 'support')),
  made_by integer references public.people (id) on delete set null,
  expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'waiting', 'approved', 'turned_down')),
  accepted_by integer references public.people (id) on delete set null,
  accepted_at timestamptz,
  decided_by integer references public.people (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.staff_invites is
  'One-time links that bring a person into Staff (#1520). open: made, not used. waiting: opened and accepted, with no powers until an Owner or Admin approves. The code is stored as a sha256 hash.';

alter table public.staff_invites enable row level security;
revoke all on table public.staff_invites from public, anon, authenticated, service_role;
grant select on table public.staff_invites to service_role;

-- An Owner or Admin makes a link for a rank. An Admin makes Moderator and
-- Support links; only the Owner makes an Admin link. It works once and
-- expires after 24 hours. The code comes back once and is not kept.
CREATE OR REPLACE FUNCTION public.staff_make_invite(p_rank text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_code text;
  v_id integer;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;
  if p_rank is null or p_rank not in ('admin', 'moderator', 'support') then
    raise exception 'That is not a rank an invite can give';
  end if;
  if p_rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner invites an Admin';
  end if;

  v_code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into staff_invites (code_hash, rank, made_by, expires_at)
  values (encode(sha256(convert_to(v_code, 'utf8')), 'hex'), p_rank, public.my_person_id(), now() + interval '24 hours')
  returning id into v_id;

  perform write_audit_log(null, 'staff_invite_made', 'staff_invite', v_id, jsonb_build_object('rank', p_rank));

  return v_code;
end;
$function$;

-- Whoever opens the link and is signed in accepts it. That proves who they
-- are and gives them nothing yet: they wait for an approval.
CREATE OR REPLACE FUNCTION public.staff_accept_invite(p_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me integer := public.my_person_id();
  v_invite staff_invites%rowtype;
begin
  if auth.uid() is null or v_me is null then
    raise exception 'Not signed in';
  end if;
  if public.is_staff() then
    raise exception 'You are already Staff';
  end if;

  select * into v_invite
    from staff_invites
   where code_hash = encode(sha256(convert_to(coalesce(p_code, ''), 'utf8')), 'hex')
   for update;
  if not found or v_invite.status <> 'open' or v_invite.expires_at <= now() then
    raise exception 'That invite link does not work any more';
  end if;

  update staff_invites
     set status = 'waiting', accepted_by = v_me, accepted_at = now()
   where id = v_invite.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_invite_accepted', 'staff_invite', v_invite.id, jsonb_build_object('rank', v_invite.rank));

  return v_invite.rank;
end;
$function$;

-- Staff, the people waiting for an approval, and the links not used yet.
CREATE OR REPLACE FUNCTION public.staff_list()
 RETURNS TABLE(kind text, id integer, person_id integer, rank text, display_name text, discord_id text, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  return query
    select 'staff'::text, g.id, p.id, coalesce(g.staff_rank, 'admin'),
           coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
           p.discord_id, null::timestamptz
      from guild_grants g
      join people p on p.id = g.person_id
      left join auth.users u on u.id = p.auth_user_id
     where g.grant_type = 'site_admin'
    union all
    select 'waiting'::text, i.id, p.id, i.rank,
           coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
           p.discord_id, i.expires_at
      from staff_invites i
      join people p on p.id = i.accepted_by
      left join auth.users u on u.id = p.auth_user_id
     where i.status = 'waiting'
    union all
    select 'invite'::text, i.id, null::integer, i.rank, null::text, null::text, i.expires_at
      from staff_invites i
     where i.status = 'open' and i.expires_at > now()
    order by 1, 2;
end;
$function$;

-- Approve or turn down a person waiting, or cancel a link not used yet.
-- Only the Owner decides on an Admin.
CREATE OR REPLACE FUNCTION public.staff_approve(p_invite_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_invite staff_invites%rowtype;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_invite from staff_invites where id = p_invite_id for update;
  if not found or v_invite.status <> 'waiting' then
    raise exception 'Nobody is waiting on that invite';
  end if;
  if v_invite.rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner approves an Admin';
  end if;
  if exists (select 1 from guild_grants where person_id = v_invite.accepted_by and grant_type = 'site_admin') then
    raise exception 'That person is already Staff';
  end if;

  insert into guild_grants (person_id, guild_id, grant_type, staff_rank)
  values (v_invite.accepted_by, (select min(id) from guilds), 'site_admin', v_invite.rank);

  update staff_invites
     set status = 'approved', decided_by = public.my_person_id(), decided_at = now()
   where id = v_invite.id;

  perform write_audit_log(null, 'staff_approved', 'staff_invite', v_invite.id, jsonb_build_object('rank', v_invite.rank, 'person_id', v_invite.accepted_by));
end;
$function$;

CREATE OR REPLACE FUNCTION public.staff_turn_down(p_invite_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_invite staff_invites%rowtype;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_invite from staff_invites where id = p_invite_id for update;
  if not found or v_invite.status not in ('open', 'waiting') then
    raise exception 'That invite is already settled';
  end if;
  if v_invite.rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner decides on an Admin';
  end if;

  update staff_invites
     set status = 'turned_down', decided_by = public.my_person_id(), decided_at = now()
   where id = v_invite.id;

  perform write_audit_log(null, 'staff_turned_down', 'staff_invite', v_invite.id, jsonb_build_object('rank', v_invite.rank, 'was', v_invite.status, 'person_id', v_invite.accepted_by));
end;
$function$;

-- Remove a Staff member at once. The Owner is never removed here, only handed
-- over (not built yet), and the last Owner or Admin cannot go.
CREATE OR REPLACE FUNCTION public.staff_remove(p_person_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_grant guild_grants%rowtype;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_grant from guild_grants where person_id = p_person_id and grant_type = 'site_admin';
  if not found then
    raise exception 'That person is not Staff';
  end if;
  if v_grant.staff_rank = 'owner' then
    raise exception 'The Owner cannot be removed, only handed over';
  end if;
  if coalesce(v_grant.staff_rank, 'admin') = 'admin'
     and (select count(*) from guild_grants
           where grant_type = 'site_admin' and coalesce(staff_rank, 'admin') in ('owner', 'admin')) <= 1 then
    raise exception 'Cannot revoke the last remaining site admin';
  end if;

  perform write_audit_log(null, 'staff_removed', 'guild_grant', v_grant.id, jsonb_build_object('rank', coalesce(v_grant.staff_rank, 'admin'), 'person_id', p_person_id));

  delete from guild_grants where id = v_grant.id;
end;
$function$;

revoke execute on function public.staff_make_invite(text) from public, anon;
revoke execute on function public.staff_accept_invite(text) from public, anon;
revoke execute on function public.staff_list() from public, anon;
revoke execute on function public.staff_approve(integer) from public, anon;
revoke execute on function public.staff_turn_down(integer) from public, anon;
revoke execute on function public.staff_remove(integer) from public, anon;
grant execute on function public.staff_make_invite(text) to authenticated;
grant execute on function public.staff_accept_invite(text) to authenticated;
grant execute on function public.staff_list() to authenticated;
grant execute on function public.staff_approve(integer) to authenticated;
grant execute on function public.staff_turn_down(integer) to authenticated;
grant execute on function public.staff_remove(integer) to authenticated;

-- The old Discord-id route (kept for the current site until it retires)
-- still refuses the last Owner or Admin, and now never touches the Owner.
CREATE OR REPLACE FUNCTION public.admin_revoke(p_grant_type text, p_discord_id text, p_label text, p_guild_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_guild integer;
  v_id integer;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;

  if p_grant_type = 'site_admin' then
    if exists (select 1 from guild_grants g join people p on p.id = g.person_id
                where p.discord_id = p_discord_id and g.grant_type = 'site_admin' and g.staff_rank = 'owner') then
      raise exception 'The Owner cannot be removed, only handed over';
    end if;
    if (select count(*) from guild_grants
         where grant_type = 'site_admin' and coalesce(staff_rank, 'admin') in ('owner', 'admin')) <= 1
       and exists (select 1 from guild_grants g join people p on p.id = g.person_id
                    where p.discord_id = p_discord_id and g.grant_type = 'site_admin'
                      and coalesce(g.staff_rank, 'admin') in ('owner', 'admin')) then
      raise exception 'Cannot revoke the last remaining site admin';
    end if;
  end if;

  if p_grant_type <> 'site_admin' then
    v_guild := coalesce(p_guild_id, only_guild_id());
  end if;

  delete from guild_grants g
   using people p
   where p.id = g.person_id
     and p.discord_id = p_discord_id
     and g.grant_type = p_grant_type
     and (p_grant_type = 'site_admin' or g.guild_id = v_guild)
  returning g.id into v_id;

  if v_id is null then
    raise exception 'That Discord account does not have % access', p_label;
  end if;

  perform write_audit_log(null, p_grant_type || '_revoked', p_grant_type, v_id,
    jsonb_build_object('discord_id', p_discord_id, 'guild_id', v_guild));
end;
$function$;

-- Linking Discord to a Battle.net sign-in merges two people and deletes the
-- Battle.net one. That used to fail when the row being deleted held a grant, a
-- guild rank or a review. They move to the person kept first, so linking never
-- fails and nobody loses Staff (#1520). Memberships need no move: a
-- membership's person always follows its Discord id (set_person_from_discord_id).
CREATE OR REPLACE FUNCTION public.link_auth_user_to_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_listed integer;
  v_own integer;
  v_own_rank text;
  v_owned integer[];
begin
  select id into v_own from people where auth_user_id = new.user_id;

  -- Only a Discord identity attaches a person listed by Discord id.
  if new.provider is distinct from 'discord' then
    if v_own is null then
      insert into people (auth_user_id) values (new.user_id) on conflict do nothing;
    end if;
    return new;
  end if;

  select id into v_listed from people where discord_id = new.provider_id;

  if v_listed is null and v_own is null then
    insert into people (auth_user_id, discord_id) values (new.user_id, new.provider_id);
  elsif v_listed is null then
    update people set discord_id = new.provider_id where id = v_own and discord_id is null;
  elsif v_own is null then
    update people set auth_user_id = new.user_id where id = v_listed and auth_user_id is null;
  elsif v_listed <> v_own then
    -- Hold the Battle.net person still, so an invite accepted at this moment either
    -- lands before the sweep below or fails on the person being gone.
    perform 1 from people where id = v_own for update;

    -- The Battle.net person held the Owner rank: the person kept takes it.
    -- Guild ranks first: a guild Owner's officer grant moves only once the Owner row has.
    -- Both hold a rank in the same guild and the Battle.net one is its Owner:
    -- the person kept becomes the Owner.
    select coalesce(array_agg(o.guild_id), '{}') into v_owned
      from guild_ranks o
     where o.person_id = v_own and o.rank = 'owner'
       and exists (select 1 from guild_ranks l where l.person_id = v_listed and l.guild_id = o.guild_id);
    delete from guild_ranks o
     where o.person_id = v_own
       and exists (select 1 from guild_ranks l where l.person_id = v_listed and l.guild_id = o.guild_id);
    update guild_ranks set rank = 'owner' where person_id = v_listed and guild_id = any (v_owned);
    update guild_ranks set person_id = v_listed where person_id = v_own;

    select coalesce(staff_rank, 'admin') into v_own_rank
      from guild_grants where person_id = v_own and grant_type = 'site_admin';
    delete from guild_grants o
     where o.person_id = v_own
       and exists (select 1 from guild_grants l
                    where l.person_id = v_listed and l.guild_id = o.guild_id and l.grant_type = o.grant_type);
    -- Both held Staff: the person kept keeps the higher rank, so linking never demotes anyone.
    update guild_grants set staff_rank = v_own_rank
     where person_id = v_listed and grant_type = 'site_admin' and v_own_rank is not null
       and array_position(array['owner', 'admin', 'moderator', 'support'], coalesce(staff_rank, 'admin'))
         > array_position(array['owner', 'admin', 'moderator', 'support'], v_own_rank);
    update guild_grants set person_id = v_listed where person_id = v_own;

    update main_swap_requests set reviewed_by = v_listed where reviewed_by = v_own;
    update staff_invites set made_by = v_listed where made_by = v_own;
    update staff_invites set accepted_by = v_listed where accepted_by = v_own;
    update staff_invites set decided_by = v_listed where decided_by = v_own;

    delete from people where id = v_own;
    update people set auth_user_id = new.user_id where id = v_listed and auth_user_id is null;
  end if;

  return new;
end;
$function$;

-- The two recruiting checks the Discord bot uses took any site_admin row as a
-- site admin. Only an Owner or Admin counts (#1520).
CREATE OR REPLACE FUNCTION public.recruit_actor_access(p_team_id integer, p_person_id integer)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
    when exists (select 1 from guild_grants g where g.person_id = p_person_id and g.grant_type = 'site_admin' and coalesce(g.staff_rank, 'admin') in ('owner', 'admin'))
      or exists (select 1 from team_members m
                  where m.team_id = p_team_id and m.person_id = p_person_id and m.archived_at is null
                    and (m.rank = 'owner'
                         or exists (select 1 from team_rank_permissions k
                                     where k.team_id = m.team_id and k.rank = m.rank
                                       and k.permission = 'edit_recruiting'))) then 'manage'
    when exists (select 1 from team_recruiting r
                   join team_members m on m.team_id = r.team_id
                  where r.team_id = p_team_id and r.visible_to_team_assistants
                    and m.person_id = p_person_id and m.archived_at is null and m.rank = 'assistant') then 'note'
  end;
$function$;

CREATE OR REPLACE FUNCTION public.recruit_trial_bot_actor(p_application_id integer, p_actor_discord_id text)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  v_actor integer := bot_actor(p_actor_discord_id);
begin
  perform bot_check(p_application_id, v_actor, false);
  if not exists (select 1 from guild_grants g where g.person_id = v_actor and g.grant_type = 'site_admin' and coalesce(g.staff_rank, 'admin') in ('owner', 'admin'))
     and not exists (select 1 from recruit_applications a
                       join team_members m on m.team_id = a.team_id
                      where a.id = p_application_id and m.person_id = v_actor and m.archived_at is null
                        and (m.rank = 'owner'
                             or exists (select 1 from team_rank_permissions k
                                         where k.team_id = m.team_id and k.rank = m.rank
                                           and k.permission = 'edit_roster'))) then
    raise exception 'Not authorized';
  end if;
  return v_actor;
end;
$function$;

-- The site admin flag resolve_person() returns follows the same rule.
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

-- A client cannot write Staff ranks or take the Owner's row directly: an Admin
-- could otherwise update or delete it under the table's write rule. The
-- staff_* functions run as their owner and pass. Not SECURITY DEFINER, like
-- team_members_guard_rank(), so it sees the caller.
CREATE OR REPLACE FUNCTION public.guild_grants_guard_staff()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user = 'authenticated' then
    if tg_op = 'DELETE' then
      if old.staff_rank = 'owner' then
        raise exception 'The Owner cannot be removed, only handed over';
      end if;
      return old;
    end if;
    if tg_op = 'INSERT' and new.staff_rank is not null then
      raise exception 'Staff ranks are given through an invite';
    end if;
    -- A ranked row stays on its person, guild and type too, or an Admin could
    -- hand a rank to anyone without an invite.
    if tg_op = 'UPDATE' and (new.staff_rank is distinct from old.staff_rank or old.staff_rank = 'owner'
        or (old.staff_rank is not null
            and (new.person_id, new.guild_id, new.grant_type) is distinct from (old.person_id, old.guild_id, old.grant_type))) then
      raise exception 'Staff ranks are given through an invite';
    end if;
  end if;
  return coalesce(new, old);
end;
$function$;

revoke execute on function public.guild_grants_guard_staff() from public, anon, authenticated;

create trigger guild_grants_guard_staff
  before insert or update or delete on public.guild_grants
  for each row execute function public.guild_grants_guard_staff();
