-- Only people in the guild can sign up for a season (#2366). Signups need no
-- approval and go on the roster when the season starts, and a place on a team
-- opens the guild's data (#1699), so a stranger could sign themselves in.

-- 1. The guilds a person belongs to, in one place. my_guild_ids() asks it for
--    the caller, and the season start, where nobody is signed in, asks it for
--    each signer.
create function public.person_guild_ids(p_person_id integer)
 returns integer[]
 language sql
 stable
 set search_path to 'public'
as $function$
  select coalesce(array_agg(m.guild_id), '{}')
    from (
      select r.guild_id from guild_ranks r
       where r.person_id = p_person_id and r.rank <> 'member'
      union
      select g.guild_id from guild_grants g
       where g.person_id = p_person_id and g.grant_type <> 'site_admin'
      union
      select t.guild_id
        from team_members tm
        join teams t on t.id = tm.team_id
       where tm.person_id = p_person_id and tm.archived_at is null
    ) m;
$function$;

revoke all on function public.person_guild_ids(integer) from public, anon, authenticated;

create or replace function public.my_guild_ids()
 returns integer[]
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select person_guild_ids(my_person_id());
$function$;

-- 2. The new site's sign-up.
create or replace function public.declare_season_signup(p_team_id integer, p_season text, p_character_id integer, p_class_spec_id integer, p_off_specs text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_backup_tank boolean DEFAULT false, p_backup_healer boolean DEFAULT false)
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

  -- A signup becomes a place on the team when the season starts, and that
  -- place opens the guild's data (#1699), so only someone in the guild can
  -- sign up, as claim_name() asks.
  if not (p_team_id = any (public.my_guild_team_ids())) then
    raise exception 'You need to be in the guild to sign up. Ask an officer for the team''s invite link.';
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

-- 3. The old site's sign-up, kept while going back to that site is possible.
create or replace function public.submit_season_signup(p_team_id integer, p_name_realm text, p_class text, p_spec text, p_off_specs text DEFAULT ''::text, p_main_swap boolean DEFAULT false, p_player_note text DEFAULT NULL::text, p_swap_from_name_realm text DEFAULT NULL::text, p_season text DEFAULT NULL::text)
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

  -- A signup becomes a place on the team when the season starts, and that
  -- place opens the guild's data (#1699), so only someone in the guild can
  -- sign up, as claim_name() asks.
  if not (p_team_id = any (public.my_guild_team_ids())) then
    raise exception 'You need to be in the guild to sign up. Ask an officer for the team''s invite link.';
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

-- 4. Closing signups, by hand or at the season start: a signer who is not in
--    the guild by then is left for an officer, and no longer holds up anyone
--    else's signup for the same character. So is a signup that would put a
--    character on the roster that is not one of the signer's own: its real
--    owner would join the team at their next Battle.net sign-in
--    (link_battlenet_roster_characters()), whoever they are. The signup
--    functions can't settle it, since update_own_signup() retypes the name.
create or replace function public.signup_promotion_plan(p_team_id integer, p_season text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with sig as (
    select s.id, s.status, s.signup_name_realm,
           lower(replace(s.signup_name_realm, ' ', '')) as name_key,
           lower(replace(s.swap_from_name_realm, ' ', '')) as from_key,
           (select tm.id
              from team_members tm
              join people pe on pe.id = tm.person_id
             where tm.team_id = s.team_id
               and (pe.id = s.person_id or (s.person_id is null and pe.auth_user_id = s.auth_user_id))
             order by tm.id
             limit 1) as member_id,
           exists (
             select 1
               from people pe
               join teams t on t.id = s.team_id
              where (pe.id = s.person_id or (s.person_id is null and pe.auth_user_id = s.auth_user_id))
                and t.guild_id = any (person_guild_ids(pe.id))
           ) as in_guild,
           exists (
             select 1
               from people pe
               join characters c on c.person_id = pe.id and c.game = 'retail'
              where (pe.id = s.person_id or (s.person_id is null and pe.auth_user_id = s.auth_user_id))
                and c.name_realm_key = lower(replace(s.signup_name_realm, ' ', ''))
           ) as own_character
      from season_signups s
     where s.team_id = p_team_id and s.season = p_season and s.status <> 'rejected'
  ),
  active as (
    select p.id, p.name_realm, p.name_realm_key, p.team_member_id
      from players p
     where p.team_id = p_team_id and p.archived_at is null
  ),
  todo as (
    select sig.*,
           (select a.id from active a where a.name_realm_key = sig.name_key) as same_id,
           (select count(*) from active a where a.team_member_id = sig.member_id) as held,
           coalesce(
             (select min(a.id) from active a where a.team_member_id = sig.member_id having count(*) = 1),
             (select a.id from active a
               where a.name_realm_key = sig.from_key
                 and (a.team_member_id is null or a.team_member_id = sig.member_id))
           ) as from_id
      from sig
     where sig.status in ('pending', 'approved')
  ),
  plan as (
    select case when not t.in_guild then 'skipped'
                when t.same_id is not null then 'stays'
                when not t.own_character then 'skipped'
                when t.held > 1 or taken then 'skipped'
                when t.from_id is not null then 'swaps'
                when t.member_id is not null then 'first_mains'
                else 'joins' end as kind,
           case when not t.in_guild then 'not_in_guild'
                when t.same_id is not null then null
                when not t.own_character then 'not_their_character'
                when t.held > 1 then 'several_characters'
                when taken then 'character_taken' end as reason,
           t.id, t.signup_name_realm, t.same_id, t.from_id
      from todo t
     cross join lateral (
       select t.from_id is not null and exists (
                select 1 from todo o
                 where o.id <> t.id and o.in_guild
                    and ((o.own_character and o.from_id = t.from_id) or o.same_id = t.from_id)
              ) as taken
     ) x
  )
  select coalesce(jsonb_agg(r order by r.kind, r.name_realm, r.signup_id, r.player_id), '[]'::jsonb)
    from (
      select pl.kind,
             pl.id as signup_id,
             pl.same_id as player_id,
             pl.signup_name_realm as name_realm,
             case when pl.kind = 'swaps' then pl.from_id end as from_player_id,
             case when pl.kind = 'swaps' then (select a.name_realm from active a where a.id = pl.from_id) end as from_name_realm,
             pl.reason
        from plan pl
      union all
      select 'archives', null, a.id, a.name_realm, null, null, null
        from active a
       where not exists (
               select 1 from sig
                where sig.name_key = a.name_realm_key
                   or sig.from_key = a.name_realm_key
                   or sig.member_id = a.team_member_id
             )
         and not exists (select 1 from plan where plan.kind = 'swaps' and plan.from_id = a.id)
    ) r;
$function$;
