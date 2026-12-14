-- #1935: a Recommended setup from Warcraft Logs in the boss lineup's hover
-- tip, part of the team plan (Kat, 2026-11-30).
--
-- 1. teams.team_plan: whether a team is on the monthly team plan (#1259).
--    Billing does not exist yet, so a site admin turns it on per team
--    through admin_set_team_plan(); billing can set the same column later.
-- 2. boss_setups: for each Mythic boss, how many of the 1,000 fastest
--    public kills on Warcraft Logs brought each number of tanks, healers,
--    melee and ranged. World data, the same for every team. Written once a
--    day by wcl-sync on the service role; no client reads the table itself.
-- 3. team_boss_setups(team): what the boss tip reads. Whether the team is
--    on the plan, and the counts only when it is. The team's own raiders
--    and officers and a site admin may ask; anyone else is refused.
-- 4. The daily job.

-- 1.
alter table public.teams add column team_plan boolean not null default false;

comment on column public.teams.team_plan is
  'Whether the team is on the monthly team plan (#1259, #1935). Set only by a site admin through admin_set_team_plan() until billing exists.';

create function public.admin_set_team_plan(p_team_id integer, p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_was boolean;
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized';
  end if;
  if p_on is null then
    raise exception 'Say whether the team is on the team plan.';
  end if;
  -- Locked, so two site admins at once write one audit line, not two.
  select t.team_plan into v_was from teams t where t.id = p_team_id for update;
  if v_was is null then
    raise exception 'There is no such team.';
  end if;
  -- No change, no write and no audit line.
  if v_was = p_on then
    return;
  end if;

  update teams set team_plan = p_on where id = p_team_id;

  perform public.write_audit_log(
    p_team_id,
    case when p_on then 'Team Plan On' else 'Team Plan Off' end,
    'teams',
    p_team_id,
    null
  );
end;
$$;

comment on function public.admin_set_team_plan(integer, boolean) is
  'Turns the team plan on or off for one team (#1935). Site admins only; written to the audit log.';

revoke all on function public.admin_set_team_plan(integer, boolean) from public, anon;
grant execute on function public.admin_set_team_plan(integer, boolean) to authenticated;

-- 2.
create table public.boss_setups (
  encounter_id integer not null references public.raid_encounters(id) on delete cascade,
  role text not null check (role in ('Tank', 'Heal', 'Melee', 'Ranged')),
  raiders smallint not null check (raiders between 0 and 40),
  kills integer not null check (kills > 0),
  updated_at timestamptz not null default now(),
  primary key (encounter_id, role, raiders)
);

comment on table public.boss_setups is
  'For each Mythic boss, how many of the 1,000 fastest public kills on Warcraft Logs brought each number of tanks, healers, melee and ranged (#1935). One row per boss, role and count. Written once a day by wcl-sync on the service role, which replaces a boss''s rows only when Warcraft Logs returned kills for it. Read through team_boss_setups(), for teams on the team plan.';

alter table public.boss_setups enable row level security;

create policy "Claude readers read boss_setups" on public.boss_setups
  for select to claude_readers using (true);

-- No client role reads or writes the table: team_boss_setups() is the read,
-- the daily job on the service role the write.
revoke all on table public.boss_setups from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.boss_setups to service_role;

-- The daily job replaces one boss's rows in one call, so a failed insert
-- keeps the rows the boss had instead of leaving it empty.
create function public.replace_boss_setups(p_encounter_id integer, p_rows jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from boss_setups where encounter_id = p_encounter_id;
  insert into boss_setups (encounter_id, role, raiders, kills)
  select p_encounter_id, r.role, r.raiders, r.kills
  from jsonb_to_recordset(p_rows) as r(role text, raiders smallint, kills integer);
end;
$$;

comment on function public.replace_boss_setups(integer, jsonb) is
  'Replaces one boss''s rows in boss_setups in one transaction (#1935). The daily wcl-sync job only, on the service role.';

revoke all on function public.replace_boss_setups(integer, jsonb) from public, anon, authenticated;
grant execute on function public.replace_boss_setups(integer, jsonb) to service_role;

-- 3.
create function public.team_boss_setups(p_team_id integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_plan boolean;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not (
    p_team_id = any (public.my_officer_team_ids())
    or exists (
      select 1 from players p
      where p.id = any (public.my_active_player_ids()) and p.team_id = p_team_id
    )
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  select t.team_plan into v_plan from teams t where t.id = p_team_id;
  if not coalesce(v_plan, false) then
    return jsonb_build_object('team_plan', false, 'setups', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'team_plan', true,
    'setups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'encounter_id', s.encounter_id, 'role', s.role, 'raiders', s.raiders, 'kills', s.kills
             ) order by s.encounter_id, s.role, s.raiders)
      from boss_setups s
    ), '[]'::jsonb)
  );
end;
$$;

comment on function public.team_boss_setups(integer) is
  'The boss tip''s Recommended setup (#1935): whether the team is on the team plan, and the Mythic role counts from boss_setups only when it is. The team''s raiders and officers and a site admin may ask.';

revoke all on function public.team_boss_setups(integer) from public, anon;
grant execute on function public.team_boss_setups(integer) to authenticated;

-- 4. Daily at 09:41 UTC, a minute no other job uses. About 260 Warcraft Logs
-- points (10 bosses, 20 pages each). The local stack never fires it:
-- seed.sql deactivates every pg_cron job (#1055). Same Vault secret as the
-- hourly attendance job.
do $$
begin
  perform cron.unschedule('wcl-sync-boss-setups');
exception when others then
  null;
end $$;

select cron.schedule(
  'wcl-sync-boss-setups',
  '41 9 * * *',
  $cron$
  select net.http_post(
    url := 'https://kxgjqnpwfklbgrxdgmmv.supabase.co/functions/v1/wcl-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'wcl_sync_secret')
    ),
    body := '{"job": "bossSetups"}'::jsonb,
    timeout_milliseconds := 300000
  );
  $cron$
);
