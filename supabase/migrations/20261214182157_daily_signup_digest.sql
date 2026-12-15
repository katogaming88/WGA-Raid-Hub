-- #1655: officers get one signup message a day per team, not one per signup.
--
-- A new signup is only marked here. A job at 9 PM Eastern queues each team's
-- marked signups as one notice (more only past 20, Discord's size limit), and
-- discord-bot-webhook's drain posts it (#962). A notice that failed all its
-- tries puts its signups back for the next night. An edit never marks a
-- signup again. submit_season_signup() and declare_season_signup() are
-- otherwise unchanged, except that the first no longer queues its own notice.

alter table public.season_signups add column officer_notice_pending boolean not null default false;

comment on column public.season_signups.officer_notice_pending is
  'A new signup the officers have not been told of yet (#1655). Set when it is first saved, cleared when queue_signup_digests() queues it.';

CREATE OR REPLACE FUNCTION public.submit_season_signup(p_team_id integer, p_name_realm text, p_class text, p_spec text, p_off_specs text DEFAULT ''::text, p_main_swap boolean DEFAULT false, p_player_note text DEFAULT NULL::text, p_swap_from_name_realm text DEFAULT NULL::text, p_season text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_class_spec_id integer;
  v_season text;
  v_open_count integer;
  v_signup_id integer;
  v_auth_user_id uuid := auth.uid();
begin
  if v_auth_user_id is null then
    raise exception 'Not signed in';
  end if;
  -- A signup with no character could not be posted (CodeRabbit on #1729).
  if coalesce(btrim(p_name_realm), '') = '' then
    raise exception 'Character name is required';
  end if;

  if p_season is null then
    -- The deploy window's case: a bundle that names no tier gets the team's
    -- one open tier, and a team with several open needs the pick.
    select count(*), min(ts.season_code) into v_open_count, v_season
    from public.team_seasons ts
    where ts.team_id = p_team_id and ts.signups_open;
    if v_open_count > 1 then
      raise exception 'more than one season is open for this team; pick one';
    end if;
    if v_open_count = 0 then
      raise exception 'signups are not open for this team';
    end if;
  else
    v_season := p_season;
    if not exists (
      select 1 from public.team_seasons ts
      where ts.team_id = p_team_id and ts.season_code = p_season and ts.signups_open
    ) then
      raise exception 'signups are not open for that season on this team';
    end if;
  end if;

  select id into v_class_spec_id from public.classes_specs
   where class = p_class and spec = p_spec;
  if not found then
    raise exception 'unknown class/spec: % / %', p_class, p_spec;
  end if;

  insert into public.season_signups (
    team_id, signup_name_realm, class_spec_id, off_specs, main_swap,
    swap_class_spec_id, player_note, season, status, swap_from_name_realm,
    auth_user_id, officer_notice_pending
  ) values (
    p_team_id, p_name_realm,
    case when p_main_swap then null else v_class_spec_id end,
    nullif(p_off_specs, ''), p_main_swap,
    case when p_main_swap then v_class_spec_id else null end,
    nullif(p_player_note, ''), v_season, 'pending',
    case when p_main_swap then nullif(p_swap_from_name_realm, '') else null end,
    v_auth_user_id, true
  ) returning id into v_signup_id;

  return v_signup_id;
end $function$;

CREATE OR REPLACE FUNCTION public.declare_season_signup(p_team_id integer, p_season text, p_character_id integer, p_class_spec_id integer, p_off_specs text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_backup_tank boolean DEFAULT false, p_backup_healer boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_person_id integer := public.my_person_id();
  v_character public.characters%rowtype;
  v_spec_class text;
  v_spec_role text;
  v_backup_tank boolean;
  v_backup_healer boolean;
  v_current text;
  v_swap boolean;
  v_existing public.season_signups%rowtype;
  v_id integer;
begin
  if v_uid is null or v_person_id is null then
    raise exception 'Not signed in';
  end if;

  if not exists (
    select 1 from public.team_seasons ts
     where ts.team_id = p_team_id and ts.season_code = p_season and ts.signups_open
  ) then
    raise exception 'signups are not open for that season on this team';
  end if;

  -- Signups are for the coming tier only and close before it starts (Kat,
  -- 2026-10-23), so a tier already under way is refused even while its
  -- switch is still on, as MID2's is on two teams today.
  if exists (
    select 1 from public.seasons se
     where se.code = p_season
       and se.starts_at <= (now() at time zone 'America/New_York')::date
  ) then
    raise exception 'That season has already started; signups are for the next one';
  end if;

  select * into v_character from public.characters
   where id = p_character_id and person_id = v_person_id and game = 'retail';
  if not found then
    raise exception 'That character is not on your account';
  end if;

  select cs.class, cs.role into v_spec_class, v_spec_role from public.classes_specs cs where cs.id = p_class_spec_id;
  if v_spec_class is null then
    raise exception 'Unknown spec';
  end if;
  if v_character.class_name is not null and v_spec_class is distinct from v_character.class_name then
    raise exception '% is a %, not a %', v_character.name, v_character.class_name, v_spec_class;
  end if;

  -- A backup answer holds only for a class with a spec in that role, and not
  -- for someone who mains it: a main tank is not a backup tank. The class is
  -- the character's (the spec's when the character has none on file, which
  -- the check above has then nothing to compare with).
  v_backup_tank := coalesce(p_backup_tank, false)
    and v_spec_role is distinct from 'Tank'
    and exists (
      select 1 from public.classes_specs cs
       where cs.class = coalesce(v_character.class_name, v_spec_class) and cs.role = 'Tank'
    );
  v_backup_healer := coalesce(p_backup_healer, false)
    and v_spec_role is distinct from 'Heal'
    and exists (
      select 1 from public.classes_specs cs
       where cs.class = coalesce(v_character.class_name, v_spec_class) and cs.role = 'Heal'
    );

  -- Their character on this team's roster now, if any. Picking one already
  -- there is not a swap, even when they have a second one on it.
  select p.name_realm into v_current
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id
   where p.team_id = p_team_id
     and p.archived_at is null
     and tm.archived_at is null
     and tm.person_id = v_person_id
   order by p.name_realm_key = v_character.name_realm_key desc, p.id
   limit 1;
  v_swap := v_current is not null and lower(replace(v_current, ' ', '')) <> v_character.name_realm_key;

  -- Their signup for the tier already, by person or, for one the current site
  -- took, by account. An added one first, so it is never passed over; then
  -- their own declared one, so an older current-site row turned back from
  -- rejected never takes its place and trips the one-per-person index.
  select * into v_existing
    from public.season_signups s
   where s.team_id = p_team_id
     and s.season = p_season
     and s.status <> 'rejected'
     and (s.person_id = v_person_id or (s.person_id is null and s.auth_user_id = v_uid))
   order by s.status = 'added' desc, s.person_id is not null desc, s.id
   limit 1
     for update;

  if found and v_existing.status = 'added' then
    raise exception 'You are already on this season''s roster for this team. Ask one of its officers to change your signup.';
  end if;

  if found then
    update public.season_signups
       set person_id = v_person_id,
           character_id = v_character.id,
           auth_user_id = v_uid,
           signup_name_realm = v_character.name_realm,
           class_spec_id = case when v_swap then null else p_class_spec_id end,
           main_swap = v_swap,
           swap_class_spec_id = case when v_swap then p_class_spec_id end,
           swap_from_name_realm = case when v_swap then v_current end,
           off_specs = nullif(btrim(p_off_specs), ''),
           player_note = nullif(btrim(p_note), ''),
           is_backup_tank = v_backup_tank,
           is_backup_healer = v_backup_healer,
           status = 'pending',
           submitted_at = now(),
           reviewed_at = null,
           reviewed_by = null
     where id = v_existing.id
    returning id into v_id;
    return v_id;
  end if;

  -- None yet. The unique index settles two first signups racing each other:
  -- the second replaces the first, as a later signup would.
  insert into public.season_signups (
    team_id, season, person_id, character_id, auth_user_id, signup_name_realm,
    class_spec_id, main_swap, swap_class_spec_id, swap_from_name_realm,
    off_specs, player_note, is_backup_tank, is_backup_healer, status, officer_notice_pending
  )
  values (
    p_team_id, p_season, v_person_id, v_character.id, v_uid, v_character.name_realm,
    case when v_swap then null else p_class_spec_id end, v_swap,
    case when v_swap then p_class_spec_id end, case when v_swap then v_current end,
    nullif(btrim(p_off_specs), ''), nullif(btrim(p_note), ''), v_backup_tank, v_backup_healer, 'pending', true
  )
  on conflict (person_id, team_id, season) where status <> 'rejected' do update
     set character_id = excluded.character_id,
         signup_name_realm = excluded.signup_name_realm,
         class_spec_id = excluded.class_spec_id,
         main_swap = excluded.main_swap,
         swap_class_spec_id = excluded.swap_class_spec_id,
         swap_from_name_realm = excluded.swap_from_name_realm,
         off_specs = excluded.off_specs,
         player_note = excluded.player_note,
         is_backup_tank = excluded.is_backup_tank,
         is_backup_healer = excluded.is_backup_healer,
         submitted_at = now()
   where season_signups.status <> 'added'
  returning id into v_id;

  if v_id is null then
    raise exception 'You are already on this season''s roster for this team. Ask one of its officers to change your signup.';
  end if;
  return v_id;
end;
$function$;

-- Not SECURITY DEFINER: the job runs it as the owner, and nobody else may.
create function public.queue_signup_digests()
returns void
language sql
set search_path = public
as $$
  -- A notice that failed all its tries: its signups go out again tonight.
  with failed as (
    update discord_post_queue
       set status = 'skipped'
     where action = 'signup' and status = 'failed' and payload ? 'signups'
    returning payload
  )
  update season_signups s
     set officer_notice_pending = true
    from failed f, jsonb_array_elements(f.payload -> 'signups') e
   where s.id = (e ->> 'id')::integer;

  with taken as (
    update season_signups
       set officer_notice_pending = false
     where officer_notice_pending
    returning *
  ),
  listed as (
    select t.team_id,
           (row_number() over (partition by t.team_id order by t.submitted_at, t.id) - 1) as n,
           jsonb_build_object(
             'id', t.id,
             'charName', coalesce(nullif(btrim(t.signup_name_realm), ''), '(no name)'),
             'className', cs.class,
             'mainSpec', cs.spec,
             'role', cs.role,
             'offSpecs', t.off_specs,
             'backupTank', t.is_backup_tank,
             'backupHealer', t.is_backup_healer,
             'mainSwap', t.main_swap,
             'swapFromNameRealm', t.swap_from_name_realm,
             'notes', t.player_note,
             'discord', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
             'submittedAt', t.submitted_at
           ) as item
      from taken t
      join classes_specs cs on cs.id = coalesce(t.class_spec_id, t.swap_class_spec_id)
      left join auth.users u on u.id = t.auth_user_id
  )
  select queue_discord_post(l.team_id, 'officer_requests', 'signup',
                            jsonb_build_object('signups', jsonb_agg(l.item order by l.n)))
    from listed l
   group by l.team_id, l.n / 20;
$$;

comment on function public.queue_signup_digests() is
  'Queues one Discord notice per team listing its new season signups (#1655), 20 to a notice. Run by the signup-digest job at 9 PM Eastern.';

revoke all on function public.queue_signup_digests() from public, anon, authenticated, service_role;

-- 9 PM Eastern is 01:00 or 02:00 UTC with daylight saving, so it runs at both
-- and only the Eastern 9 PM one does anything. The local stack never fires it:
-- seed.sql deactivates every pg_cron job.
do $$
begin
  perform cron.unschedule('signup-digest');
exception when others then
  null;
end $$;

select cron.schedule(
  'signup-digest',
  '0 1,2 * * *',
  $cron$
  select public.queue_signup_digests()
   where extract(hour from now() at time zone 'America/New_York') = 21;
  $cron$
);
