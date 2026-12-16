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
  if p_rank not in ('admin', 'moderator', 'support') then
    raise exception 'That is not a rank an invite can give';
  end if;
  if p_rank = 'admin' and public.staff_rank() <> 'owner' then
    raise exception 'Only the Owner invites an Admin';
  end if;

  v_code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into staff_invites (code_hash, rank, made_by, expires_at)
  values (encode(sha256(convert_to(v_code, 'utf8')), 'hex'), p_rank, public.my_person_id(), now() + interval '24 hours')
  returning id into v_id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_invite_made', 'staff_invite', v_id, jsonb_build_object('rank', p_rank));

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
  v_grant integer;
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
  values (v_invite.accepted_by, (select min(id) from guilds), 'site_admin', v_invite.rank)
  returning id into v_grant;

  update staff_invites
     set status = 'approved', decided_by = public.my_person_id(), decided_at = now()
   where id = v_invite.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_approved', 'staff_invite', v_invite.id,
          jsonb_build_object('rank', v_invite.rank, 'person_id', v_invite.accepted_by));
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

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_turned_down', 'staff_invite', v_invite.id,
          jsonb_build_object('rank', v_invite.rank, 'was', v_invite.status, 'person_id', v_invite.accepted_by));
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

  delete from guild_grants where id = v_grant.id;

  insert into audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, auth.uid(), 'staff_removed', 'guild_grant', v_grant.id,
          jsonb_build_object('rank', coalesce(v_grant.staff_rank, 'admin'), 'person_id', p_person_id));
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
  v_owner boolean;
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
    -- The Battle.net person held the Owner rank: the person kept takes it.
    select exists (select 1 from guild_grants where person_id = v_own and staff_rank = 'owner') into v_owner;
    delete from guild_grants o
     where o.person_id = v_own
       and exists (select 1 from guild_grants l
                    where l.person_id = v_listed and l.guild_id = o.guild_id and l.grant_type = o.grant_type);
    if v_owner then
      update guild_grants set staff_rank = 'owner' where person_id = v_listed and grant_type = 'site_admin';
    end if;
    update guild_grants set person_id = v_listed where person_id = v_own;

    delete from guild_ranks o
     where o.person_id = v_own
       and exists (select 1 from guild_ranks l where l.person_id = v_listed and l.guild_id = o.guild_id);
    update guild_ranks set person_id = v_listed where person_id = v_own;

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
