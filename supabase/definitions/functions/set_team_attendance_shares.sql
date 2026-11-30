-- Function public.set_team_attendance_shares: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.set_team_attendance_shares(p_team_id integer, p_shares jsonb, p_mode text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
