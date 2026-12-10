-- #1514, part 1 of 3: where a team's Viserio connection lives.
--
-- Teams that plan cooldowns in Viserio (wowutils.com) enter their roster and
-- boss lineups twice. #1514 sends them from the Raid Hub to Viserio through
-- Viserio's API, with the team's own key: the roster right away on every
-- change (Kat, 2026-12-10), lineups when an officer presses Send to Viserio.
-- Free for every team for now (Kat, 2026-12-10). This part is the database;
-- the Edge Function that talks to Viserio and the settings page are part 2,
-- the Send to Viserio button part 3.
--
-- * change_viserio_settings, a new team permission, on for Officers: adding
--   or removing the key, and fixing a wrong member match.
-- * team_viserio_keys: the key and the Viserio group it belongs to, one per
--   team. Viserio's terms make the key the group's secret: no site role can
--   read or write the table, only the Edge Function (service role), which
--   checks a key against Viserio before saving it. The site sees only the
--   last four characters, through team_viserio_settings().
-- * viserio_member_links: which Viserio roster member each of our Members is,
--   with the Viserio name to show beside it and how it was matched. Viserio
--   asks that data from its API not be kept past 30 days unless fetched
--   again: fetched_at is the last time Viserio confirmed the member, and a
--   daily job removes a link older than that. Removing the key removes every
--   link (on delete cascade). No battletag is kept.
-- * viserio_roster_queue: Members whose roster entry changed and still have
--   to reach Viserio. A trigger on team_members and players fills it, only
--   for a team with a key; the Edge Function empties it. A removed Member
--   keeps the Viserio member id it had, since its link goes with it.
-- * team_viserio_settings(): what the settings page shows.

insert into public.rank_permissions (permission, scope, position, default_ranks)
values ('change_viserio_settings', 'team', 16, '{officer}');

insert into public.team_rank_permissions (team_id, rank, permission)
select t.id, 'officer', 'change_viserio_settings' from public.teams t;

create table public.team_viserio_keys (
  team_id integer primary key references public.teams(id) on delete cascade,
  api_key text not null,
  group_id text not null check (group_id ~ '^[0-9a-f]{24}$'),
  group_name text not null,
  added_by integer references public.people(id) on delete set null,
  added_at timestamptz not null default now(),
  last_sent_at timestamptz,
  last_error text,
  last_error_at timestamptz
);

alter table public.team_viserio_keys enable row level security;
revoke all on table public.team_viserio_keys from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.team_viserio_keys to service_role;

comment on table public.team_viserio_keys is
  'A team''s Viserio API key and group (#1514). The key is the Viserio group''s secret: only the service role (the viserio Edge Function) reads or writes it. The site reads team_viserio_settings().';

create table public.viserio_member_links (
  team_id integer not null references public.team_viserio_keys(team_id) on delete cascade,
  team_member_id integer not null references public.team_members(id) on delete cascade,
  viserio_member_id text not null,
  viserio_name text not null,
  matched_by text not null check (matched_by in ('character', 'officer', 'added')),
  fetched_at timestamptz not null default now(),
  primary key (team_id, team_member_id),
  unique (team_id, viserio_member_id)
);

alter table public.viserio_member_links enable row level security;
revoke all on table public.viserio_member_links from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.viserio_member_links to service_role;

comment on table public.viserio_member_links is
  'Which Viserio roster member each Member is (#1514). matched_by: character (same character on both), officer (picked by hand), added (we added them to Viserio). fetched_at is when Viserio last confirmed it; links older than 30 days are removed daily, per Viserio''s API terms.';

create table public.viserio_roster_queue (
  team_id integer not null references public.team_viserio_keys(team_id) on delete cascade,
  team_member_id integer not null,
  viserio_member_id text,
  queued_at timestamptz not null default now(),
  primary key (team_id, team_member_id)
);

alter table public.viserio_roster_queue enable row level security;
revoke all on table public.viserio_roster_queue from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.viserio_roster_queue to service_role;

comment on table public.viserio_roster_queue is
  'Members whose roster entry changed and has not reached Viserio yet (#1514). viserio_member_id is kept for a Member removed outright, whose link goes with them. No team_members foreign key, for the same reason.';

-- Queue a Member's change for their team, if the team sends to Viserio.
create function public.queue_viserio_roster_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team integer;
  v_member integer;
  v_viserio text;
begin
  if tg_table_name = 'team_members' then
    v_team := coalesce(new.team_id, old.team_id);
    v_member := coalesce(new.id, old.id);
  else
    v_team := coalesce(new.team_id, old.team_id);
    v_member := coalesce(new.team_member_id, old.team_member_id);
  end if;
  if v_member is null or not exists (select 1 from team_viserio_keys k where k.team_id = v_team) then
    return coalesce(new, old);
  end if;
  select l.viserio_member_id into v_viserio
    from viserio_member_links l where l.team_id = v_team and l.team_member_id = v_member;
  insert into viserio_roster_queue (team_id, team_member_id, viserio_member_id)
  values (v_team, v_member, v_viserio)
  on conflict (team_id, team_member_id) do update
    set queued_at = now(),
        viserio_member_id = coalesce(excluded.viserio_member_id, viserio_roster_queue.viserio_member_id);
  -- A before-delete trigger must hand the row back, or the delete is skipped.
  return coalesce(new, old);
end;
$$;

revoke all on function public.queue_viserio_roster_change() from public, anon, authenticated;

comment on function public.queue_viserio_roster_change() is
  'Trigger: queues a Member for the viserio Edge Function when their team_members row or raiding character (players) changes, for a team with a Viserio key (#1514).';

-- Before the delete, so the link (which cascades from team_members) is still
-- there to read the Viserio member id from.
create trigger trg_team_members_viserio_delete
  before delete on public.team_members
  for each row execute function public.queue_viserio_roster_change();

create trigger trg_team_members_viserio
  after insert or update of person_id, role, rank, archived_at on public.team_members
  for each row execute function public.queue_viserio_roster_change();

create trigger trg_players_viserio
  after insert or delete or update of name_realm, class_spec_id, team_member_id, nickname, is_trial, archived_at
  on public.players
  for each row execute function public.queue_viserio_roster_change();

-- What the team's Viserio settings show: whether a key is saved (its last
-- four characters only), the group, the last send and error, and each
-- current Member with the Viserio member they are paired with, if any.
create function public.team_viserio_settings(p_team_id integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key team_viserio_keys%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_viserio_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  select * into v_key from team_viserio_keys k where k.team_id = p_team_id;
  if not found then
    return jsonb_build_object('connected', false);
  end if;

  return jsonb_build_object(
    'connected', true,
    'key_hint', right(v_key.api_key, 4),
    'group_name', v_key.group_name,
    'added_at', v_key.added_at,
    'last_sent_at', v_key.last_sent_at,
    'last_error', v_key.last_error,
    'last_error_at', v_key.last_error_at,
    'waiting', (select count(*) from viserio_roster_queue q where q.team_id = p_team_id),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'team_member_id', m.id,
               'name', team_member_name(p_team_id, m.id),
               'viserio_member_id', l.viserio_member_id,
               'viserio_name', l.viserio_name,
               'matched_by', l.matched_by
             ) order by team_member_name(p_team_id, m.id))
        from team_members m
        left join viserio_member_links l on l.team_id = p_team_id and l.team_member_id = m.id
       where m.team_id = p_team_id and m.archived_at is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.team_viserio_settings(integer) from public, anon;
grant execute on function public.team_viserio_settings(integer) to authenticated;

comment on function public.team_viserio_settings(integer) is
  'A team''s Viserio connection for its settings page (#1514): connected, key_hint (last 4 only), group_name, added_at, last_sent_at, last_error(_at), waiting (queued Members) and members (each current Member and their Viserio match). For anyone whose team rank has change_viserio_settings, and site admins.';

-- Viserio's terms: data from its API is not kept past 30 days unless fetched
-- again. 09:45 UTC, beside the other daily jobs.
select cron.schedule(
  'remove-stale-viserio-links',
  '45 9 * * *',
  $cron$ delete from public.viserio_member_links where fetched_at < now() - interval '30 days'; $cron$
);
