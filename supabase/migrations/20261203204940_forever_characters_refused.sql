-- #2000: WoW: Forever characters can now be saved (the import lists them),
-- so the functions that take a saved character by id refuse a Forever one, and
-- the guild member list marks one.
--
-- - add_own_character(), declare_season_signup(), request_main_swap() and
--   send_application() read the character as retail only: a Forever character
--   answers as not on the caller's account, the same as any id that is not
--   theirs. Teams, signups, swaps and applications are retail until #2001
--   gives Forever its own way in. send_application() also keeps recruit-ticket
--   from reading a Forever character's empty realm.
-- - guild_members() lists a Forever character as "Name Surname (WoW: Forever)",
--   so it is not taken for a retail one.
--
-- Bodies are the current definitions with only those lines changed.

CREATE OR REPLACE FUNCTION public.add_own_character(p_team_id integer, p_character_id integer, p_class_spec_id integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_person_id integer := public.my_person_id();
  v_member_id integer;
  v_member_archived boolean;
  v_character public.characters%rowtype;
  v_spec_class text;
  v_spec_label text;
  v_player_id integer;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_uid is null or v_person_id is null then
    raise exception 'Not signed in';
  end if;

  -- The membership first, the order every roster write takes (#1432), so this
  -- waits behind Archive Member instead of racing it. Stronger than the share
  -- hold the officers' writes take, so two of the caller's own adds (a double
  -- click, two tabs) queue too and the second finds the first's character.
  select tm.id, tm.archived_at is not null into v_member_id, v_member_archived
    from public.team_members tm
   where tm.team_id = p_team_id and tm.person_id = v_person_id
     for no key update;
  if v_member_id is null then
    raise exception 'You are not on this team';
  end if;
  if v_member_archived then
    raise exception 'Your place on this team has ended. Ask one of its officers to bring you back.';
  end if;

  select * into v_character from public.characters
   where id = p_character_id and person_id = v_person_id and game = 'retail';
  if not found then
    raise exception 'That character is not on your account';
  end if;

  select cs.class, concat_ws(' ', cs.class, cs.spec, cs.role)
    into v_spec_class, v_spec_label
    from public.classes_specs cs where cs.id = p_class_spec_id;
  if v_spec_class is null then
    raise exception 'Unknown spec';
  end if;
  if v_character.class_name is not null and v_spec_class is distinct from v_character.class_name then
    raise exception '% is a %, not a %', v_character.name, v_character.class_name, v_spec_class;
  end if;

  if exists (
    select 1 from public.players p
     where p.team_id = p_team_id and p.team_member_id = v_member_id and p.archived_at is null
  ) then
    raise exception 'You already have a character on this team''s roster. Ask for a main swap instead.';
  end if;

  -- One statement for a new character and a returning one. A new one starts
  -- as a trial joining today. A returning one keeps its own trial flag, join
  -- date and history, as an officer's re-add does (restore_player()); the
  -- backup flags and the wishlist and BiS exceptions an officer set for its
  -- last stint do not carry over, as with the signup add and the invite link.
  insert into public.players (team_id, name_realm, class_spec_id, is_trial, join_date, team_member_id)
  values (p_team_id, v_character.name_realm, p_class_spec_id, true, v_today, v_member_id)
  on conflict (team_id, name_realm_key) do update
     set team_member_id = excluded.team_member_id,
         class_spec_id = excluded.class_spec_id,
         is_bench = false,
         is_backup_tank = false,
         is_backup_healer = false,
         wishlist_allowed = false,
         bis_allowed = false,
         archived_at = null
   -- Only a character off the roster, and never one someone else held here.
   where players.archived_at is not null
     and (players.team_member_id is null or players.team_member_id = excluded.team_member_id)
  returning id into v_player_id;

  if v_player_id is null then
    if exists (
      select 1 from public.players p
       where p.team_id = p_team_id and p.name_realm_key = v_character.name_realm_key and p.archived_at is null
    ) then
      raise exception '% is already on this roster', v_character.name_realm;
    end if;
    raise exception '% was someone else''s on this team. Ask one of its officers.', v_character.name_realm;
  end if;

  -- write_audit_log() is an officer's, so this writes its own row, as
  -- team_invite_link_join() does. Same action and detail shape as an
  -- officer's add, so both read alike in the Audit Log.
  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (p_team_id, v_uid, 'Player Added', 'players', v_player_id,
          to_jsonb(v_spec_label || ', added by the member'));

  perform queue_discord_post(p_team_id, 'officer_requests', 'addCharacter', jsonb_build_object(
    'member', coalesce((select n.label from public.names n where n.team_member_id = v_member_id limit 1), 'A member'),
    'nameRealm', v_character.name_realm, 'classSpec', v_spec_label));

  return v_player_id;
end;
$function$;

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
    off_specs, player_note, is_backup_tank, is_backup_healer, status
  )
  values (
    p_team_id, p_season, v_person_id, v_character.id, v_uid, v_character.name_realm,
    case when v_swap then null else p_class_spec_id end, v_swap,
    case when v_swap then p_class_spec_id end, case when v_swap then v_current end,
    nullif(btrim(p_off_specs), ''), nullif(btrim(p_note), ''), v_backup_tank, v_backup_healer, 'pending'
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

CREATE OR REPLACE FUNCTION public.request_main_swap(p_team_id integer, p_character_id integer, p_class_spec_id integer, p_note text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_person_id integer := public.my_person_id();
  v_character public.characters%rowtype;
  v_from_player_id integer;
  v_from_name_realm text;
  v_spec_class text;
  v_spec_name text;
  v_request_id integer;
  v_open text;
begin
  if v_person_id is null then
    raise exception 'Not signed in';
  end if;

  select * into v_character from public.characters
   where id = p_character_id and person_id = v_person_id and game = 'retail';
  if not found then
    raise exception 'That character is not on your account';
  end if;

  select p.id, p.name_realm into v_from_player_id, v_from_name_realm
    from public.players p
    join public.team_members tm on tm.id = p.team_member_id
   where p.team_id = p_team_id
     and p.archived_at is null
     and tm.archived_at is null
     and tm.person_id = v_person_id
   order by p.id
   limit 1
  -- Held until the request is saved, so a removal cannot take the character
  -- off the roster between this check and the insert and leave a swap
  -- waiting from it (#1428). Only the character: locking the membership here
  -- too would take it after the character, the opposite of Archive Member.
     for share of p;
  if v_from_player_id is null then
    raise exception 'You have no character on this team''s roster';
  end if;

  if exists (
    select 1 from public.players p
     where p.team_id = p_team_id
       and p.archived_at is null
       and p.name_realm_key = v_character.name_realm_key
  ) then
    raise exception '% is already on this roster', v_character.name_realm;
  end if;

  -- A decline stands for the same alt, by name (#1430). One read for this
  -- and the waiting check below, so a decline landing mid-ask cannot pass both.
  select r.status into v_open
    from public.main_swap_requests r
   where r.team_id = p_team_id
     and r.person_id = v_person_id
     and (r.status = 'pending'
          or (r.status = 'declined' and lower(replace(r.name_realm, ' ', '')) = v_character.name_realm_key))
   order by r.status = 'declined' desc
   limit 1;
  if v_open = 'declined' then
    raise exception 'An officer declined your main swap to %. Ask one of this team''s officers if that should change.',
      v_character.name_realm;
  end if;

  select cs.class, cs.spec into v_spec_class, v_spec_name from public.classes_specs cs where cs.id = p_class_spec_id;
  if v_spec_class is null then
    raise exception 'Unknown spec';
  end if;
  if v_character.class_name is not null and v_spec_class is distinct from v_character.class_name then
    raise exception '% is a %, not a %', v_character.name, v_character.class_name, v_spec_class;
  end if;

  if v_open = 'pending' then
    raise exception 'You already have a main swap waiting for an officer';
  end if;

  insert into public.main_swap_requests (
    team_id, person_id, from_player_id, character_id, name_realm, class_spec_id, note
  )
  values (
    p_team_id, v_person_id, v_from_player_id, p_character_id,
    v_character.name_realm, p_class_spec_id, nullif(btrim(p_note), '')
  )
  returning id into v_request_id;

  perform queue_discord_post(p_team_id, 'officer_requests', 'mainswap', jsonb_build_object(
    'fromNameRealm', v_from_name_realm, 'toNameRealm', v_character.name_realm,
    'spec', v_spec_name || ' ' || v_spec_class, 'notes', nullif(btrim(p_note), '')));

  return v_request_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.send_application(p_team_id integer, p_character_id integer, p_answers jsonb, p_recruiter_code text, p_friend_name text, p_time_zone text, p_other_specs text[] DEFAULT '{}'::text[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_me integer := my_person_id();
  v_guild integer;
  v_char characters;
  v_form jsonb;
  v_q jsonb;
  v_key text;
  v_a jsonb;
  v_text text;
  v_answers jsonb := '[]'::jsonb;
  v_sent_by text := 'nobody';
  v_recruiter integer;
  v_code text;
  v_sent_name text;
  v_friend text := nullif(btrim(p_friend_name), '');
  v_specs text[] := coalesce(p_other_specs, '{}');
  v_id integer;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from people where id = v_me and discord_id is not null) then
    raise exception 'Link your Discord account before applying';
  end if;
  select * into v_char from characters where id = p_character_id and person_id = v_me and game = 'retail';
  if not found then
    raise exception 'That character is not one of yours';
  end if;
  select t.guild_id into v_guild from teams t where t.id = p_team_id and t.archived_at is null for share;
  perform 1 from team_recruiting r
   where r.team_id = p_team_id and r.taking_applications and r.join_method = 'application' and v_guild is not null
     for share;
  if not found then
    raise exception 'That team isn''t taking applications';
  end if;
  if exists (select 1 from recruit_applications a
              where a.team_id = p_team_id and a.person_id = v_me and a.closed_at is null) then
    raise exception 'You already have an open application with this team';
  end if;
  if p_time_zone is not null and not exists (select 1 from pg_timezone_names z where z.name = p_time_zone) then
    raise exception 'That is not a time zone';
  end if;

  -- Other specs: up to four, each a spec of the character's own class other
  -- than the one it is applying as, none twice.
  if cardinality(v_specs) > 4 then
    raise exception 'Pick up to 4 other specs';
  end if;
  if exists (select 1 from unnest(v_specs) s
              where s is null
                 or s = v_char.spec_name
                 or not exists (select 1 from classes_specs cs where cs.class = v_char.class_name and cs.spec = s)) then
    raise exception 'Other specs must be other specs of your character''s class';
  end if;
  if (select count(distinct s) from unnest(v_specs) s) <> cardinality(v_specs) then
    raise exception 'Pick each other spec once';
  end if;

  -- Who sent them. A code is checked here, never trusted from the browser.
  if p_recruiter_code is not null and v_friend is not null then
    raise exception 'A recruiter or a friend sent you, not both';
  elsif p_recruiter_code is not null then
    select r.person_id, r.code, coalesce(guild_person_public_name(r.guild_id, r.person_id), 'A recruiter')
      into v_recruiter, v_code, v_sent_name
      from guild_recruiters r
     where r.guild_id = v_guild and r.code = lower(p_recruiter_code) and r.active and in_guild(r.guild_id, r.person_id);
    if not found then
      raise exception 'That recruiter link isn''t active';
    end if;
    if v_recruiter = v_me then
      raise exception 'You can''t be your own recruiter';
    end if;
    v_sent_by := 'recruiter';
  elsif v_friend is not null then
    if char_length(v_friend) > 100 or v_friend ~ '[\r\n]' then
      raise exception 'A friend''s name is one line of at most 100 characters';
    end if;
    v_sent_by := 'friend';
    v_sent_name := v_friend;
  end if;

  -- The answers, against the questions that are on now.
  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'Answers must be an object';
  end if;
  v_form := team_application_question_list(p_team_id);
  for v_q in
    select q from (
      select s || jsonb_build_object('akey', s ->> 'key') as q, 1 as part, o
        from jsonb_array_elements(v_form -> 'starters') with ordinality as e(s, o)
       where (s ->> 'on')::boolean and s ->> 'answer_type' <> 'recruiter'
      union all
      select s || jsonb_build_object('akey', s ->> 'id'), 2, o
        from jsonb_array_elements(v_form -> 'questions') with ordinality as e(s, o)
    ) x
    order by part, o
  loop
    v_key := v_q ->> 'akey';
    v_a := p_answers -> v_key;
    if v_a is null or v_a = 'null'::jsonb or (jsonb_typeof(v_a) = 'string' and btrim(v_a #>> '{}') = '') then
      if (v_q ->> 'required')::boolean then
        raise exception 'Please answer: %', v_q ->> 'prompt';
      end if;
      continue;
    end if;
    v_text := case when jsonb_typeof(v_a) = 'string' then v_a #>> '{}' end;
    if v_q ->> 'answer_type' = 'yes_no' then
      if jsonb_typeof(v_a) <> 'boolean' then
        raise exception 'Answer yes or no: %', v_q ->> 'prompt';
      end if;
    elsif v_text is null then
      raise exception 'That answer must be text: %', v_q ->> 'prompt';
    elsif v_q ->> 'answer_type' in ('short_text', 'paragraph') then
      v_text := btrim(v_text);
      if char_length(v_text) > (v_q ->> 'max_length')::integer then
        raise exception 'That answer is over % characters: %', v_q ->> 'max_length', v_q ->> 'prompt';
      end if;
    elsif v_q ->> 'answer_type' = 'link' then
      v_text := btrim(v_text);
      if v_text !~ '^https?://\S+$' or char_length(v_text) > 500 then
        raise exception 'That answer must be a link: %', v_q ->> 'prompt';
      end if;
    elsif v_q ->> 'answer_type' = 'choice' then
      if not (v_q -> 'choices') ? v_text then
        raise exception 'That is not one of the choices: %', v_q ->> 'prompt';
      end if;
    elsif v_q ->> 'answer_type' = 'picture' then
      if not starts_with(v_text, p_team_id || '/' || v_uid || '/')
         or not exists (select 1 from storage.objects o
                         where o.bucket_id = 'application-pictures' and o.name = v_text) then
        raise exception 'That picture is not one you uploaded for this team: %', v_q ->> 'prompt';
      end if;
    end if;
    v_answers := v_answers || jsonb_build_array(
      case when v_q ? 'key' then jsonb_build_object('key', v_q ->> 'key')
           else jsonb_build_object('question_id', (v_q ->> 'id')::integer) end
      || jsonb_build_object('label', v_q ->> 'label', 'prompt', v_q ->> 'prompt',
                            'answer_type', v_q ->> 'answer_type',
                            'answer', case when v_text is null then v_a else to_jsonb(v_text) end));
  end loop;
  if exists (select 1 from jsonb_object_keys(p_answers) as k
              where k not in (select a ->> 'key' from jsonb_array_elements(v_answers) a where a ? 'key'
                              union all
                              select a ->> 'question_id' from jsonb_array_elements(v_answers) a where a ? 'question_id')
                and (p_answers -> k) <> 'null'::jsonb
                and not (jsonb_typeof(p_answers -> k) = 'string' and btrim(p_answers ->> k) = '')) then
    raise exception 'An answer is for a question that is not on this form';
  end if;

  begin
    insert into recruit_applications (
      team_id, person_id, source, character_id, name_realm, class_name, spec_name, other_specs, item_level,
      answers, sent_by, recruiter_person_id, recruiter_code, sent_by_name, time_zone)
    values (p_team_id, v_me, 'application', v_char.id, v_char.name_realm, v_char.class_name, v_char.spec_name,
            v_specs, v_char.item_level, v_answers, v_sent_by, v_recruiter, v_code, v_sent_name, p_time_zone)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'You already have an open application with this team';
  end;
  insert into recruit_events (application_id, kind, actor_person_id) values (v_id, 'applied', v_me);
  perform recruit_log(p_team_id, v_me, 'Application Sent', v_id, jsonb_build_object('name_realm', v_char.name_realm));
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.guild_members(p_guild_id integer)
 RETURNS TABLE(person_id integer, display_name text, rank text, is_you boolean, teams jsonb, last_sign_in timestamp with time zone, characters text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'edit_guild_profile') then
    raise exception 'Not authorized';
  end if;

  return query
  with members as (
    select g.person_id from guild_ranks g where g.guild_id = p_guild_id and g.rank <> 'member'
    union
    select m.person_id
      from team_members m
      join teams t on t.id = m.team_id
     where t.guild_id = p_guild_id and m.archived_at is null and m.person_id is not null
  )
  select
    pe.id,
    -- Their Name on a current team in this guild, else their Discord name,
    -- as team_unnamed_members() reads it.
    coalesce(
      (select min(n.label)
         from names n
         join team_members m on m.id = n.team_member_id
         join teams t on t.id = m.team_id
        where m.person_id = pe.id and t.guild_id = p_guild_id and m.archived_at is null),
      (select coalesce(nullif(i.identity_data -> 'custom_claims' ->> 'global_name', ''),
                       nullif(i.identity_data ->> 'full_name', ''),
                       nullif(i.identity_data ->> 'name', ''))
         from auth.identities i
        where i.user_id = pe.auth_user_id and i.provider = 'discord'
        order by i.created_at desc
        limit 1),
      'Unnamed'),
    coalesce(g.rank, 'member'),
    pe.id = my_person_id(),
    coalesce(
      (select jsonb_agg(jsonb_build_object('team_id', t.id, 'name', t.name, 'rank', m.rank)
                        order by t.name)
         from team_members m
         join teams t on t.id = m.team_id
        where m.person_id = pe.id and t.guild_id = p_guild_id
          and m.archived_at is null and t.archived_at is null),
      '[]'::jsonb),
    (select u.last_sign_in_at from auth.users u where u.id = pe.auth_user_id),
    coalesce(
      (select array_agg(c.name_realm || case when c.game = 'forever' then ' (WoW: Forever)' else '' end
                        order by c.game desc, c.name_realm)
         from characters c
        where c.person_id = pe.id and c.name_realm is not null),
      '{}'::text[])
    from members s
    join people pe on pe.id = s.person_id
    left join guild_ranks g on g.guild_id = p_guild_id and g.person_id = pe.id
   order by array_position(array['owner', 'admin', 'team_lead', 'member'], coalesce(g.rank, 'member')), 2;
end;
$function$;
