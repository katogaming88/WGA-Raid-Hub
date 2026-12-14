-- #1529: M+ Groups. A raider starts a Mythic+ group for a date and time, or
-- asks to join one with a character and a role; the leader accepts, declines,
-- adds and removes people. Each group belongs to one team.
--
-- 1. season_mplus_dungeons: each season's M+ dungeon pool, the list the group
--    form offers beside "Any". mplus_dungeons holds every dungeon of every
--    season (87), so it cannot say which are in this one. Added to by the
--    migration that adds a season, like the other season reference rows.
-- 2. mplus_groups and mplus_group_members: the groups and who is in each.
--    The leader's own character is a member row too. A request is a member
--    row that is not yet a member: status 'requested', then 'member' or
--    'declined', so the raider sees the answer.
-- 3. Six functions are the only writes. Each takes who is acting from
--    auth.uid() (through is_own_player), never from an argument, and the
--    functions that change a group take its row for update first, so two
--    accepts at once cannot fill a sixth place.
--
-- Roles needed: need_tank, need_healer and need_dps are the places the leader
-- still wants to fill beside themselves, at most 4 in all. A place a member
-- takes is counted off in the page, not stored, so a removed member opens it
-- again with nothing to put back.

-- 1.
create table public.season_mplus_dungeons (
  season text not null references public.seasons(code),
  dungeon_id integer not null references public.mplus_dungeons(dungeon_id),
  primary key (season, dungeon_id)
);

comment on table public.season_mplus_dungeons is
  'The Mythic+ dungeons in each season''s pool (#1529), one row per season and dungeon. The group form offers these and Any. Never edited by a team: added to by the migration that adds a season.';

alter table public.season_mplus_dungeons owner to postgres;
alter table public.season_mplus_dungeons enable row level security;

create policy "Public read season_mplus_dungeons" on public.season_mplus_dungeons for select using (true);
create policy "Claude readers read season_mplus_dungeons" on public.season_mplus_dungeons
  for select to claude_readers using (true);

revoke all on table public.season_mplus_dungeons from public, anon, authenticated, service_role;
grant select on table public.season_mplus_dungeons to anon, authenticated, service_role;

-- Midnight Season 2's pool, as the in-game Adventure Guide lists it
-- (scripts/season-items/MID2-dungeons.txt), by mplus_dungeons' ids.
insert into public.season_mplus_dungeons (season, dungeon_id)
select 'MID2', d.dungeon_id
from public.mplus_dungeons d
where d.dungeon_id in (249, 250, 399, 584, 585, 586, 587, 588)
  and exists (select 1 from public.seasons s where s.code = 'MID2')
on conflict do nothing;

-- 2.
create table public.mplus_groups (
  id serial primary key,
  team_id integer not null references public.teams(id) on delete cascade,
  leader_player_id integer not null references public.players(id) on delete cascade,
  starts_at timestamp with time zone not null,
  dungeon_id integer references public.mplus_dungeons(dungeon_id),
  key_min smallint not null check (key_min between 2 and 40),
  key_max smallint check (key_max is null or key_max between 2 and 40),
  need_tank smallint not null default 0 check (need_tank >= 0),
  need_healer smallint not null default 0 check (need_healer >= 0),
  need_dps smallint not null default 0 check (need_dps >= 0),
  armor_type text check (armor_type in ('Plate', 'Mail', 'Leather', 'Cloth')),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint mplus_groups_key_range check (key_max is null or key_max >= key_min),
  constraint mplus_groups_needs_fit check (need_tank + need_healer + need_dps <= 4)
);

create index mplus_groups_team_starts_idx on public.mplus_groups (team_id, starts_at);

comment on table public.mplus_groups is
  'A Mythic+ group a raider started (#1529): when, which dungeon (null is Any), the key level or range, the places still wanted by role, the armor type preferred and a note. Belongs to one team. Written only through create_mplus_group() and delete_mplus_group(); read by the team''s raiders and officers and a site admin. Past groups are kept; the page lists only those not yet started.';
comment on column public.mplus_groups.leader_player_id is
  'The character that started the group. The raider who owns it is the leader: accepts, declines, adds and removes.';
comment on column public.mplus_groups.dungeon_id is
  'The dungeon, or null for Any.';
comment on column public.mplus_groups.key_max is
  'The top of a key range, or null for one key level (key_min).';
comment on column public.mplus_groups.need_tank is
  'Places the leader still wants a tank in, beside themselves and anyone they added at the start; need_healer and need_dps likewise, at most 4 in all. A member who takes one counts it off on the page; nothing here is rewritten.';

alter table public.mplus_groups owner to postgres;
alter table public.mplus_groups enable row level security;

create trigger trg_mplus_groups_updated_at
  before update on public.mplus_groups
  for each row execute function public.set_updated_at();

create policy "Claude readers read mplus_groups" on public.mplus_groups for select to claude_readers using (true);
create policy "Officers read mplus_groups" on public.mplus_groups for select
  using (((team_id = any ((select my_officer_team_ids())::integer[])) or (select is_site_admin())));
create policy "Team raiders read mplus_groups" on public.mplus_groups for select
  using ((team_id in (select p.team_id from players p where p.id = any ((select my_active_player_ids())::integer[]))));

create table public.mplus_group_members (
  group_id integer not null references public.mplus_groups(id) on delete cascade,
  player_id integer not null references public.players(id) on delete cascade,
  role text not null check (role in ('Tank', 'Healer', 'DPS')),
  status text not null check (status in ('requested', 'member', 'declined')),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  primary key (group_id, player_id)
);

create index mplus_group_members_player_idx on public.mplus_group_members (player_id);

comment on table public.mplus_group_members is
  'Who is in each M+ group, and who asked to be (#1529): one row per group and character. The leader''s own character is a member row. status is requested (asked to join, waiting), member, or declined (the leader said no; the raider sees it and may ask again). role is the role the character brings. Written only through the M+ group functions; read like mplus_groups.';

alter table public.mplus_group_members owner to postgres;
alter table public.mplus_group_members enable row level security;

create trigger trg_mplus_group_members_updated_at
  before update on public.mplus_group_members
  for each row execute function public.set_updated_at();

create policy "Claude readers read mplus_group_members" on public.mplus_group_members for select to claude_readers using (true);
create policy "Readers of the group read mplus_group_members" on public.mplus_group_members for select
  using ((group_id in (select g.id from public.mplus_groups g)));

-- Read only for the signed-in roles, no direct write for anyone: every other
-- privilege is revoked, so a direct write fails loudly. The functions below
-- are SECURITY DEFINER and write as the table's owner.
revoke all on table public.mplus_groups from public, anon, authenticated, service_role;
revoke all on table public.mplus_group_members from public, anon, authenticated, service_role;
grant select on table public.mplus_groups to authenticated, service_role;
grant select on table public.mplus_group_members to authenticated, service_role;
revoke all on sequence public.mplus_groups_id_seq from public, anon, authenticated, service_role;

-- 3.
-- Start a group. The caller must own p_player_id, an active character; the
-- team is that character's. The leader is the first member.
create or replace function public.create_mplus_group(
  p_player_id integer,
  p_role text,
  p_starts_at timestamp with time zone,
  p_dungeon_id integer,
  p_key_min integer,
  p_key_max integer,
  p_need_tank integer,
  p_need_healer integer,
  p_need_dps integer,
  p_armor_type text,
  p_note text
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id integer;
  v_id integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select p.team_id into v_team_id
  from players p
  where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or not public.is_own_player(p_player_id) then
    raise exception 'Not authorized';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'A group starts in the future.';
  end if;
  if p_key_min is null or p_key_min < 2 or p_key_min > 40
     or (p_key_max is not null and (p_key_max < p_key_min or p_key_max > 40)) then
    raise exception 'Choose a key level between 2 and 40, and a range that does not run backwards.';
  end if;
  if coalesce(p_need_tank, 0) < 0 or coalesce(p_need_healer, 0) < 0 or coalesce(p_need_dps, 0) < 0
     or coalesce(p_need_tank, 0) + coalesce(p_need_healer, 0) + coalesce(p_need_dps, 0) > 4 then
    raise exception 'A group of five has at most 4 places to fill beside you.';
  end if;
  if p_armor_type is not null and p_armor_type not in ('Plate', 'Mail', 'Leather', 'Cloth') then
    raise exception 'Choose Plate, Mail, Leather or Cloth.';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) > 200 then
    raise exception 'A note is at most 200 characters.';
  end if;
  if p_dungeon_id is not null
     and not exists (select 1 from mplus_dungeons d where d.dungeon_id = p_dungeon_id) then
    raise exception 'That dungeon is not on the list.';
  end if;

  insert into mplus_groups (
    team_id, leader_player_id, starts_at, dungeon_id, key_min, key_max,
    need_tank, need_healer, need_dps, armor_type, note
  ) values (
    v_team_id, p_player_id, p_starts_at, p_dungeon_id, p_key_min, p_key_max,
    coalesce(p_need_tank, 0), coalesce(p_need_healer, 0), coalesce(p_need_dps, 0),
    p_armor_type, nullif(btrim(p_note), '')
  ) returning id into v_id;

  insert into mplus_group_members (group_id, player_id, role, status)
  values (v_id, p_player_id, p_role, 'member');

  return v_id;
end;
$$;

-- Ask to join. The caller owns p_player_id, and it is on the group's team.
-- A declined request can be sent again.
create or replace function public.request_mplus_join(
  p_group_id integer,
  p_player_id integer,
  p_role text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id integer;
  v_starts_at timestamp with time zone;
  v_player_team integer;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.starts_at into v_team_id, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  select p.team_id into v_player_team
  from players p where p.id = p_player_id and p.archived_at is null;
  if v_team_id is null or v_player_team is distinct from v_team_id or not public.is_own_player(p_player_id) then
    raise exception 'Not authorized';
  end if;

  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;
  if (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status in ('requested', 'member') then
    raise exception 'This character is already in the group or has asked.';
  end if;

  insert into mplus_group_members (group_id, player_id, role, status)
  values (p_group_id, p_player_id, p_role, 'requested')
  on conflict (group_id, player_id)
  do update set role = excluded.role, status = 'requested', updated_at = now();
end;
$$;

-- The leader accepts or declines a request. Accepting a sixth person is
-- refused.
create or replace function public.answer_mplus_request(
  p_group_id integer,
  p_player_id integer,
  p_accept boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leader integer;
  v_team_id integer;
  v_status text;
  v_starts_at timestamp with time zone;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.leader_player_id, g.team_id, g.starts_at into v_leader, v_team_id, v_starts_at from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not public.is_own_player(v_leader) then
    raise exception 'Not authorized';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status is distinct from 'requested' then
    raise exception 'There is no waiting request from this character.';
  end if;

  if p_accept is null then
    raise exception 'Accept or decline.';
  end if;
  if p_accept and v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;
  if p_accept
     and (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;
  -- A character archived since it asked is not taken in.
  if p_accept and not exists (
    select 1 from players p where p.id = p_player_id and p.team_id = v_team_id and p.archived_at is null
  ) then
    raise exception 'That character is archived or no longer on this team.';
  end if;

  update mplus_group_members
  set status = case when p_accept then 'member' else 'declined' end, updated_at = now()
  where group_id = p_group_id and player_id = p_player_id;
end;
$$;

-- The leader adds a guildie straight in, when it is already agreed. The
-- character must be an active one on the group's team.
create or replace function public.add_mplus_member(
  p_group_id integer,
  p_player_id integer,
  p_role text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id integer;
  v_leader integer;
  v_starts_at timestamp with time zone;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id, g.starts_at into v_team_id, v_leader, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not public.is_own_player(v_leader) then
    raise exception 'Not authorized';
  end if;

  if not exists (
    select 1 from players p where p.id = p_player_id and p.team_id = v_team_id and p.archived_at is null
  ) then
    raise exception 'That character is not on this team.';
  end if;
  if p_role is null or p_role not in ('Tank', 'Healer', 'DPS') then
    raise exception 'Choose Tank, Healer or DPS.';
  end if;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;

  select m.status into v_status
  from mplus_group_members m where m.group_id = p_group_id and m.player_id = p_player_id;
  if v_status = 'member' then
    raise exception 'This character is already in the group.';
  end if;
  if (select count(*) from mplus_group_members m where m.group_id = p_group_id and m.status = 'member') >= 5 then
    raise exception 'This group is full.';
  end if;

  insert into mplus_group_members (group_id, player_id, role, status)
  values (p_group_id, p_player_id, p_role, 'member')
  on conflict (group_id, player_id)
  do update set role = excluded.role, status = 'member', updated_at = now();
end;
$$;

-- Takes a character out of the group: the leader removing someone, or a
-- raider withdrawing their own request or leaving. The leader's own character
-- cannot be taken out, only the group deleted.
create or replace function public.remove_mplus_member(
  p_group_id integer,
  p_player_id integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leader integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.leader_player_id into v_leader from mplus_groups g where g.id = p_group_id for update;
  if v_leader is null or not (public.is_own_player(v_leader) or public.is_own_player(p_player_id)) then
    raise exception 'Not authorized';
  end if;
  if p_player_id = v_leader then
    raise exception 'The leader cannot leave their own group; delete it instead.';
  end if;

  delete from mplus_group_members where group_id = p_group_id and player_id = p_player_id;
  if not found then
    raise exception 'This character is not in the group.';
  end if;
end;
$$;

-- Delete a group: its leader, or an officer who may edit the team's schedule,
-- or a site admin.
create or replace function public.delete_mplus_group(p_group_id integer) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id integer;
  v_leader integer;
  v_starts_at timestamp with time zone;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select g.team_id, g.leader_player_id, g.starts_at into v_team_id, v_leader, v_starts_at
  from mplus_groups g where g.id = p_group_id for update;
  if v_team_id is null
     or not (public.is_own_player(v_leader)
             or public.has_team_permission(v_team_id, 'edit_schedule')
             or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  -- Someone other than the leader deleting it, an officer or a site admin, is
  -- recorded with who did it (an officer's write).
  if not public.is_own_player(v_leader) then
    perform public.write_audit_log(
      v_team_id,
      'M+ Group Deleted',
      'mplus_groups',
      p_group_id,
      jsonb_build_object('starts_at', v_starts_at, 'leader_player_id', v_leader)
    );
  end if;

  delete from mplus_groups where id = p_group_id;
end;
$$;

comment on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text) is
  'Starts an M+ group for a character the caller owns (#1529); the leader is its first member. Refuses a start in the past, a bad key range, more than 4 places to fill and an unknown role or armor type.';
comment on function public.request_mplus_join(integer, integer, text) is
  'Asks to join an M+ group with a character the caller owns, on the group''s team (#1529). A declined request can be sent again; a full or started group is refused.';
comment on function public.answer_mplus_request(integer, integer, boolean) is
  'The group''s leader accepts or declines a waiting request (#1529). A sixth member is refused, and so is a character archived since it asked.';
comment on function public.add_mplus_member(integer, integer, text) is
  'The group''s leader adds an active character from the group''s team straight in (#1529).';
comment on function public.remove_mplus_member(integer, integer) is
  'Takes a character out of an M+ group (#1529): the leader removing someone, or the raider withdrawing their own request or leaving. The leader''s character stays.';
comment on function public.delete_mplus_group(integer) is
  'Deletes an M+ group (#1529): its leader, an officer with edit_schedule on the team, or a site admin. A delete by anyone but the leader is written to the audit log.';

alter function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text) owner to postgres;
alter function public.request_mplus_join(integer, integer, text) owner to postgres;
alter function public.answer_mplus_request(integer, integer, boolean) owner to postgres;
alter function public.add_mplus_member(integer, integer, text) owner to postgres;
alter function public.remove_mplus_member(integer, integer) owner to postgres;
alter function public.delete_mplus_group(integer) owner to postgres;

revoke all on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text) from public, anon;
revoke all on function public.request_mplus_join(integer, integer, text) from public, anon;
revoke all on function public.answer_mplus_request(integer, integer, boolean) from public, anon;
revoke all on function public.add_mplus_member(integer, integer, text) from public, anon;
revoke all on function public.remove_mplus_member(integer, integer) from public, anon;
revoke all on function public.delete_mplus_group(integer) from public, anon;
grant execute on function public.create_mplus_group(integer, text, timestamp with time zone, integer, integer, integer, integer, integer, integer, text, text) to authenticated;
grant execute on function public.request_mplus_join(integer, integer, text) to authenticated;
grant execute on function public.answer_mplus_request(integer, integer, boolean) to authenticated;
grant execute on function public.add_mplus_member(integer, integer, text) to authenticated;
grant execute on function public.remove_mplus_member(integer, integer) to authenticated;
grant execute on function public.delete_mplus_group(integer) to authenticated;
