-- #1514 part 3: where Send to Viserio puts a raid night's lineup, the team's choice.
--
-- Viserio's API can't make a raid week (a reset), so a lineup goes into the
-- newest week plan the team has published there, as a setup. Some teams make a
-- new week plan every week and want a setup per raid night; others keep one
-- plan and want it overwritten (Kat, 2026-12-11). So the team picks:
--   'night'      -- one setup per raid night, named like "Tue Dec 15 Heroic" (default)
--   'difficulty' -- one setup per difficulty, "WGA Raid Hub Heroic" or "... Mythic"
-- Sending the same night (or difficulty) again overwrites that setup.

alter table public.team_viserio_keys
  add column lineup_setups text not null default 'night'
    check (lineup_setups in ('night', 'difficulty'));

comment on column public.team_viserio_keys.lineup_setups is
  'Where Send to Viserio puts a raid night''s lineup in the newest Viserio week plan (#1514): ''night'' is one setup per raid night, ''difficulty'' one per difficulty. A key replaced for the same team keeps it.';

-- The settings page reads the choice with the rest.
create or replace function public.team_viserio_settings(p_team_id integer)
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
    'lineup_setups', v_key.lineup_setups,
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

comment on function public.team_viserio_settings(integer) is
  'A team''s Viserio connection for its settings page (#1514): connected, key_hint (last 4 only), group_name, added_at, last_sent_at, last_error(_at), lineup_setups (where Send to Viserio puts lineups), waiting (queued Members) and members (each current Member and their Viserio match). For anyone whose team rank has change_viserio_settings, and site admins.';

-- An officer picks where lineups go. Needs a key: the choice lives with it.
create or replace function public.set_viserio_lineup_setups(p_team_id integer, p_setups text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (has_team_permission(p_team_id, 'change_viserio_settings') or is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if p_setups is null or p_setups not in ('night', 'difficulty') then
    raise exception 'Pick one setup per night or one per difficulty.';
  end if;

  update team_viserio_keys set lineup_setups = p_setups where team_id = p_team_id;
  if not found then
    raise exception 'Add the team''s Viserio key first.';
  end if;

  perform write_audit_log(p_team_id, 'Viserio Lineup Setups Changed', null, null,
                          jsonb_build_object('lineup_setups', p_setups));
end;
$$;

revoke all on function public.set_viserio_lineup_setups(integer, text) from public, anon;
grant execute on function public.set_viserio_lineup_setups(integer, text) to authenticated;

-- Whether Boss Lineup shows Send to Viserio: the team has a key, and the
-- caller may save the lineup (edit_schedule, as set_raid_night_lineup()) or
-- is a site admin. False for anyone else, so the page can ask without an
-- error. Says nothing about the key itself.
create or replace function public.team_sends_lineups_to_viserio(p_team_id integer)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
     and (has_team_permission(p_team_id, 'edit_schedule') or is_site_admin())
     and exists (select 1 from team_viserio_keys k where k.team_id = p_team_id);
$$;

revoke all on function public.team_sends_lineups_to_viserio(integer) from public, anon;
grant execute on function public.team_sends_lineups_to_viserio(integer) to authenticated;

-- The setups Send to Viserio made, so a send only ever overwrites its own: a
-- setup the team made in Viserio with the same name is left alone (CodeRabbit
-- on PR #2126). Each send confirms the setup again (fetched_at); the daily job
-- below clears a row past 29 days, as Viserio's terms ask.
create table public.viserio_lineup_setups (
  team_id integer not null references public.team_viserio_keys(team_id) on delete cascade,
  setup_id text not null,
  fetched_at timestamptz not null default now(),
  primary key (team_id, setup_id)
);

alter table public.viserio_lineup_setups enable row level security;
revoke all on table public.viserio_lineup_setups from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.viserio_lineup_setups to service_role;

comment on table public.viserio_lineup_setups is
  'Viserio setups that Send to Viserio made for a team (#1514); only these are overwritten by a send. fetched_at is when a send last saw the setup in Viserio; the daily remove-stale-viserio-links job removes rows past 29 days, per Viserio''s API terms.';

-- The daily job, now also clearing old setup rows. Same name: replaces it.
select cron.schedule(
  'remove-stale-viserio-links',
  '45 9 * * *',
  $cron$
    delete from public.viserio_member_links where fetched_at < now() - interval '29 days';
    update public.viserio_roster_queue set viserio_member_id = null, fetched_at = null
     where fetched_at < now() - interval '29 days';
    delete from public.viserio_lineup_setups where fetched_at < now() - interval '29 days';
  $cron$
);
