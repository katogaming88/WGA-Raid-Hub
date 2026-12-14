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
--   team. Viserio's terms make the key the group's secret, so the key itself
--   is kept encrypted in Supabase Vault (whose encryption key is not in the
--   database) and the table holds only the Vault secret's id and the key's
--   last four characters. No site role can read or write the table, only
--   the Edge Function (service role), which checks a key against Viserio
--   before saving it with save_team_viserio_key() and reads it back with
--   team_viserio_api_key(). Removing the row removes the Vault secret.
-- * viserio_member_links: which Viserio roster member each of our Members is,
--   with the Viserio name to show beside it and how it was matched. Viserio
--   asks that data from its API not be kept past 30 days unless fetched
--   again: fetched_at is the last time Viserio confirmed the member, and a
--   daily job removes a link past 29 days, so none reaches 30 before it
--   runs again. Removing the key removes every
--   link (on delete cascade). No battletag is kept.
-- * viserio_roster_queue: Members whose roster entry changed and still have
--   to reach Viserio. A trigger on team_members and players fills it, only
--   for a team with a key; the Edge Function empties it. A removed Member
--   keeps the Viserio member id it had, since its link goes with it, and the
--   link's fetched_at with it: the daily job clears an id that would pass
--   30 days before its next run, and the change stays queued. The removal
--   still has the Member's characters (removed_characters, our own data,
--   kept until sent) to find them in Viserio's roster once fetched again. A character moved from
--   one Member to another queues both. A Name's label change queues its
--   Member, since the roster name reads it first.
-- * team_viserio_settings(): what the settings page shows.

insert into public.rank_permissions (permission, scope, position, default_ranks)
values ('change_viserio_settings', 'team', 16, '{officer}');

insert into public.team_rank_permissions (team_id, rank, permission)
select t.id, 'officer', 'change_viserio_settings' from public.teams t;

create table public.team_viserio_keys (
  team_id integer primary key references public.teams(id) on delete cascade,
  key_secret_id uuid not null,
  key_hint text not null check (char_length(key_hint) = 4),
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
  'A team''s Viserio API key and group (#1514). The key is the Viserio group''s secret: it is kept encrypted in Vault (key_secret_id), with its last four characters in key_hint. Only the service role (the viserio Edge Function) reads or writes this table, through save_team_viserio_key() and team_viserio_api_key(). The site reads team_viserio_settings().';

-- Save a key checked against Viserio, replacing any the team had. The Edge
-- Function calls it with the service role, after its own permission check,
-- so there is no auth.uid() to read: p_added_by is the person it checked.
create function public.save_team_viserio_key(
  p_team_id integer,
  p_api_key text,
  p_group_id text,
  p_group_name text,
  p_added_by integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret uuid;
  v_group text;
begin
  if p_api_key is null or char_length(p_api_key) < 4 then
    raise exception 'A Viserio key is needed';
  end if;
  select k.key_secret_id, k.group_id into v_secret, v_group
    from team_viserio_keys k where k.team_id = p_team_id;
  -- The nightly backup holds the public schema only, not Vault: after a
  -- restore the row can point at a secret that is gone, and update_secret
  -- would do nothing without an error. Make a new one then, after removing
  -- any stray secret left under the same name.
  if v_secret is not null and exists (select 1 from vault.secrets s where s.id = v_secret) then
    perform vault.update_secret(v_secret, p_api_key);
  else
    delete from vault.secrets s where s.name = 'viserio_key_team_' || p_team_id;
    v_secret := vault.create_secret(p_api_key, 'viserio_key_team_' || p_team_id, 'Viserio API key, #1514');
  end if;
  -- A key for another Viserio group: the old group's member ids mean
  -- nothing there, so its links go and queued changes lose their old id.
  if v_group is distinct from p_group_id then
    delete from viserio_member_links l where l.team_id = p_team_id;
    update viserio_roster_queue q set viserio_member_id = null, fetched_at = null where q.team_id = p_team_id;
  end if;
  insert into team_viserio_keys (team_id, key_secret_id, key_hint, group_id, group_name, added_by)
  values (p_team_id, v_secret, right(p_api_key, 4), p_group_id, p_group_name, p_added_by)
  on conflict (team_id) do update
    set key_secret_id = excluded.key_secret_id,
        key_hint = excluded.key_hint,
        last_sent_at = case when team_viserio_keys.group_id = excluded.group_id then team_viserio_keys.last_sent_at end,
        group_id = excluded.group_id,
        group_name = excluded.group_name,
        added_by = excluded.added_by,
        added_at = now(),
        last_error = null,
        last_error_at = null;
end;
$$;

revoke all on function public.save_team_viserio_key(integer, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.save_team_viserio_key(integer, text, text, text, integer) to service_role;

comment on function public.save_team_viserio_key(integer, text, text, text, integer) is
  'Service role only (#1514): saves a team''s Viserio key into Vault and its group into team_viserio_keys, replacing any earlier key. A key for a different group drops the old group''s member links and queued member ids.';

-- The key itself, for the Edge Function to call Viserio with.
create function public.team_viserio_api_key(p_team_id integer)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.decrypted_secret
    from team_viserio_keys k
    join vault.decrypted_secrets s on s.id = k.key_secret_id
   where k.team_id = p_team_id;
$$;

revoke all on function public.team_viserio_api_key(integer) from public, anon, authenticated;
grant execute on function public.team_viserio_api_key(integer) to service_role;

comment on function public.team_viserio_api_key(integer) is
  'Service role only (#1514): a team''s Viserio key, decrypted from Vault, or null.';

-- Removing a team's key (or the team) removes the Vault secret with it.
create function public.delete_team_viserio_secret()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from vault.secrets s where s.id = old.key_secret_id;
  return old;
end;
$$;

revoke all on function public.delete_team_viserio_secret() from public, anon, authenticated;

create trigger trg_team_viserio_keys_delete_secret
  after delete on public.team_viserio_keys
  for each row execute function public.delete_team_viserio_secret();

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
  'Which Viserio roster member each Member is (#1514). matched_by: character (same character on both), officer (picked by hand), added (we added them to Viserio). fetched_at is when Viserio last confirmed it; a daily job removes links past 29 days, so none is kept 30, per Viserio''s API terms.';

create table public.viserio_roster_queue (
  team_id integer not null references public.team_viserio_keys(team_id) on delete cascade,
  team_member_id integer not null,
  viserio_member_id text,
  fetched_at timestamptz,
  removed_characters text[],
  queued_at timestamptz not null default now(),
  primary key (team_id, team_member_id)
);

alter table public.viserio_roster_queue enable row level security;
revoke all on table public.viserio_roster_queue from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.viserio_roster_queue to service_role;

comment on table public.viserio_roster_queue is
  'Members whose roster entry changed and has not reached Viserio yet (#1514). viserio_member_id is kept for a Member removed outright, whose link goes with them, with the link''s fetched_at: the daily job clears an id before it is 30 days old. removed_characters is the name-realm of each character such a Member had, our own data, so the removal can still find them in Viserio''s roster after the id is cleared. No team_members foreign key, for the same reason.';

-- Queue a Member's change for their team, if the team sends to Viserio.
create function public.queue_viserio_roster_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_team integer;
  v_new_member integer;
  v_old_team integer;
  v_old_member integer;
  v_removed text[];
begin
  -- The Member before and after the change: a character (or a Name) moved
  -- from one Member to another changes both. new is null on a delete, old on
  -- an insert. players and names both carry team_id and team_member_id.
  if tg_table_name = 'team_members' then
    v_new_team := new.team_id; v_new_member := new.id;
    v_old_team := old.team_id; v_old_member := old.id;
    -- Removed outright: keep their characters for finding them in Viserio.
    -- This runs before the delete, while players still point at them.
    if tg_op = 'DELETE' then
      select array_agg(p.name_realm order by p.name_realm) into v_removed
        from players p where p.team_member_id = old.id;
    end if;
  else
    v_new_team := new.team_id; v_new_member := new.team_member_id;
    v_old_team := old.team_id; v_old_member := old.team_member_id;
  end if;
  insert into viserio_roster_queue as q (team_id, team_member_id, viserio_member_id, fetched_at, removed_characters)
  select distinct m.team_id, m.member_id, l.viserio_member_id, l.fetched_at, v_removed
    from (values (v_new_team, v_new_member), (v_old_team, v_old_member)) m(team_id, member_id)
    join team_viserio_keys k on k.team_id = m.team_id
    left join viserio_member_links l on l.team_id = m.team_id and l.team_member_id = m.member_id
   where m.member_id is not null
  on conflict (team_id, team_member_id) do update
    set queued_at = now(),
        viserio_member_id = coalesce(excluded.viserio_member_id, q.viserio_member_id),
        fetched_at = case when excluded.viserio_member_id is not null then excluded.fetched_at else q.fetched_at end,
        removed_characters = coalesce(excluded.removed_characters, q.removed_characters);
  -- A before-delete trigger must hand the row back, or the delete is skipped.
  return coalesce(new, old);
end;
$$;

revoke all on function public.queue_viserio_roster_change() from public, anon, authenticated;

comment on function public.queue_viserio_roster_change() is
  'Trigger: queues a Member for the viserio Edge Function when their team_members row, raiding character (players) or Name (names, the label their roster name reads first) changes, for a team with a Viserio key (#1514).';

-- Before the delete, so the link (which cascades from team_members) is still
-- there to read the Viserio member id from.
create trigger trg_team_members_viserio_delete
  before delete on public.team_members
  for each row execute function public.queue_viserio_roster_change();

create trigger trg_team_members_viserio
  after insert or update of person_id, role, rank, archived_at on public.team_members
  for each row execute function public.queue_viserio_roster_change();

-- team_member_name() reads a Member's Name label first.
create trigger trg_names_viserio
  after insert or delete or update of label, team_member_id on public.names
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
    'key_hint', v_key.key_hint,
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
-- again. The job runs once a day, so it clears anything past 29 days: nothing
-- reaches 30 before the next run. A queued change keeps waiting; only its old
-- Viserio id is cleared. 09:45 UTC, beside the other daily jobs.
select cron.schedule(
  'remove-stale-viserio-links',
  '45 9 * * *',
  $cron$
    delete from public.viserio_member_links where fetched_at < now() - interval '29 days';
    update public.viserio_roster_queue set viserio_member_id = null, fetched_at = null
     where fetched_at < now() - interval '29 days';
  $cron$
);
