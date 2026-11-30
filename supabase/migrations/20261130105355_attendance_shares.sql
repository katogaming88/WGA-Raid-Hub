-- #1525: each team sets how much each attendance mark counts.
--
-- Until now the shares were fixed in code, the same for every team: Present,
-- Bench, Medical Leave and Extended Leave in full, Late (with notice) 90%,
-- Excused 80%, Late (no notice) 50%, No Show 0%. They now live per team, one
-- set per date it took effect, so a team can choose what a change does
-- (Kat, 2026-11-22):
--
--   recount      every night counts by the newest set (the default, and what
--                happened before)
--   from_change  each night counts by the set in force on its date
--
-- The choice is team_settings.config.attendanceShares, beside
-- attendanceTentative. Every team starts with today's numbers, dated
-- 2000-01-01 so the first set covers every night, and on recount, so nothing
-- moves for anyone when this lands.

create table public.team_attendance_shares (
  team_id integer not null references public.teams (id) on delete cascade,
  effective_from date not null,
  status text not null check (status in
    ('Present', 'Bench', 'Medical Leave', 'Extended Leave', 'Excused',
     'Late (with notice)', 'Late (no notice)', 'No Show')),
  share numeric(4, 3) not null check (share between 0 and 1),
  primary key (team_id, effective_from, status)
);

alter table public.team_attendance_shares enable row level security;

-- Anyone reads them, as anyone reads attendance: the public profile works its
-- percentage out from these. Written only by set_team_attendance_shares() and
-- the new-team trigger below.
create policy "Public read team_attendance_shares" on public.team_attendance_shares
  for select using (true);
create policy "Claude readers read team_attendance_shares" on public.team_attendance_shares
  for select to claude_readers using (true);

revoke all on table public.team_attendance_shares from public, anon, authenticated, service_role;
grant select on table public.team_attendance_shares to anon, authenticated, service_role;

-- The starting set, today's numbers.
create function public.seed_team_attendance_shares()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $function$
begin
  insert into public.team_attendance_shares (team_id, effective_from, status, share)
  select new.id, date '2000-01-01', s.status, s.share
    from (values ('Present', 1.0), ('Bench', 1.0), ('Medical Leave', 1.0), ('Extended Leave', 1.0),
                 ('Excused', 0.8), ('Late (with notice)', 0.9), ('Late (no notice)', 0.5), ('No Show', 0.0))
         as s (status, share);
  return new;
end;
$function$;

revoke all on function public.seed_team_attendance_shares() from public, anon, authenticated;

create trigger teams_seed_attendance_shares
  after insert on public.teams
  for each row execute function public.seed_team_attendance_shares();

insert into public.team_attendance_shares (team_id, effective_from, status, share)
select t.id, date '2000-01-01', s.status, s.share
  from public.teams t
 cross join (values ('Present', 1.0), ('Bench', 1.0), ('Medical Leave', 1.0), ('Extended Leave', 1.0),
                    ('Excused', 0.8), ('Late (with notice)', 0.9), ('Late (no notice)', 0.5), ('No Show', 0.0))
            as s (status, share);

-- The share a mark counts for on a night, by the team's choice: the newest
-- set under recount, the set in force on the night's date under from_change.
-- Null for a status with no share (Not on Roster, or no status yet), which
-- callers leave out of the count.
create function public.attendance_share(p_team_id integer, p_status text, p_raid_date date)
 returns numeric
 language sql
 stable
 set search_path = public
as $function$
  select s.share
    from public.team_attendance_shares s
   where s.team_id = p_team_id
     and s.status = p_status
     and (coalesce((select ts.config ->> 'attendanceShares' from public.team_settings ts
                     where ts.team_id = p_team_id), 'recount') = 'recount'
          or s.effective_from <= p_raid_date)
   order by s.effective_from desc
   limit 1;
$function$;

-- The team's officers (whoever can change the Tentative choice) save a full
-- set, dated today in Eastern time, and the team's choice of what a change
-- does. Saving twice on one day replaces that day's set.
create function public.set_team_attendance_shares(p_team_id integer, p_shares jsonb, p_mode text)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_today date := (now() at time zone 'America/New_York')::date;
  v_status text;
  v_old_mode text;
  v_newest date;
begin
  if not (
    public.has_team_permission(p_team_id, 'promote_assistants')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if p_mode is null or p_mode not in ('recount', 'from_change') then
    raise exception 'A change either recounts the season or applies from the change on';
  end if;

  if p_shares is null or jsonb_typeof(p_shares) <> 'object' then
    raise exception 'Give a percentage for every mark';
  end if;
  foreach v_status in array array['Present', 'Bench', 'Medical Leave', 'Extended Leave', 'Excused',
                                  'Late (with notice)', 'Late (no notice)', 'No Show'] loop
    if coalesce(jsonb_typeof(p_shares -> v_status), 'missing') <> 'number'
       or (p_shares ->> v_status)::numeric not between 0 and 1 then
      raise exception '% needs a percentage from 0%% to 100%%', v_status;
    end if;
  end loop;
  if (select count(*) from jsonb_object_keys(p_shares)) <> 8 then
    raise exception 'Only the eight marks have a percentage';
  end if;

  -- Locked, so two saves for one team run one after the other.
  select coalesce(config ->> 'attendanceShares', 'recount') into v_old_mode
    from public.team_settings where team_id = p_team_id
    for update;
  if not found then
    raise exception 'Not authorized';
  end if;

  -- Switching from recount to from_change moves no night (Kat, 2026-11-30,
  -- on the review): under recount every night already counts by the newest
  -- set, so that set becomes the one in force for every night so far, and
  -- the older sets go. Only a change saved from here on applies from its date.
  if v_old_mode = 'recount' and p_mode = 'from_change' then
    select max(effective_from) into v_newest
      from public.team_attendance_shares where team_id = p_team_id;
    delete from public.team_attendance_shares
     where team_id = p_team_id and effective_from <> v_newest;
    update public.team_attendance_shares
       set effective_from = date '2000-01-01'
     where team_id = p_team_id;
  end if;

  update public.team_settings
     set config = config || jsonb_build_object('attendanceShares', p_mode)
   where team_id = p_team_id;

  -- A change counts from today, today's raid included (Kat, 2026-11-30).
  delete from public.team_attendance_shares where team_id = p_team_id and effective_from = v_today;
  insert into public.team_attendance_shares (team_id, effective_from, status, share)
  select p_team_id, v_today, k, round((p_shares ->> k)::numeric, 3)
    from jsonb_object_keys(p_shares) as k;

  perform public.write_audit_log(
    p_team_id, 'Attendance Shares Saved', 'team_settings', null,
    jsonb_build_object('shares', p_shares, 'mode', p_mode)
  );
end;
$function$;

revoke all on function public.set_team_attendance_shares(integer, jsonb, text) from public, anon;
grant execute on function public.set_team_attendance_shares(integer, jsonb, text) to authenticated;

-- Scores now count each night by how much the team counts its mark.
create or replace function public.commit_attendance_scores(p_team_id integer)
 returns jsonb
 language plpgsql
 set search_path = public
as $function$
declare
  v_season text := public.current_season();
  v_committed integer;
  v_nights integer;
begin
  if v_season is null then
    raise exception 'No season has started';
  end if;

  with weighted as (
    select a.player_id, a.raid_date,
           public.attendance_share(p_team_id, a.status, a.raid_date) as weight
    from public.attendance a
    where a.team_id = p_team_id
      and a.report_excluded = false
      -- A deleted player's rows keep no player; scoring would refuse them.
      and a.player_id is not null
  ), ratios as (
    select player_id, avg(weight) as ratio
    from weighted
    where weight is not null
    group by player_id
  ), written as (
    insert into public.scoring (team_id, player_id, season, attendance_score, attendance_pct)
    select p_team_id, player_id, v_season, least(round(ratio * 10, 2), 10), round(ratio * 100, 1)
    from ratios
    on conflict (player_id, season) do update
      set attendance_score = excluded.attendance_score,
          attendance_pct = excluded.attendance_pct
    returning 1
  )
  select (select count(*) from written),
         (select count(distinct raid_date) from weighted where weight is not null)
    into v_committed, v_nights;

  if auth.uid() is not null and v_committed > 0 then
    perform public.write_audit_log(p_team_id, 'Attendance Scores Committed', null, null,
      to_jsonb(v_committed || ' players, ' || v_nights || ' nights'));
  end if;

  return jsonb_build_object('committed', v_committed, 'totalNights', v_nights);
end;
$function$;
