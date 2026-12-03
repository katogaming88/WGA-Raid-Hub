-- #2000: WoW: Forever characters next to retail ones on `characters`.
--
-- Battle.net's account character list answers for WoW: Forever too (the
-- profile-forever namespace, same sign-in). A Forever character has no realm:
-- in its place it has a surname ("Katorri Lothian") and a ruleset (Normal,
-- PvP, Roleplay, Roleplay PvP). This migration lets `characters` hold both
-- games; the Edge Function that reads Forever characters, and the app showing
-- them, come in the next pull request.
--
-- - game: 'retail' or 'forever', default 'retail', so every row on file and
--   every call that names no game stays retail.
-- - surname and ruleset: Forever only. realm and realm_slug: retail only. A
--   check holds each game to its own fields.
-- - blizzard_id is unique per game, not across the table: the two games number
--   characters separately, so a retail and a Forever character may share one.
-- - name_realm is "Name-Realm" for retail, as before, and "Name Surname" for
--   Forever, the way the game shows it. name_realm_key strips spaces and
--   lowercases, as it always has, which is also how every roster read
--   normalises players.name_realm, so a Forever roster row (#2001) keys the
--   same way. A retail key always holds a '-' and a Forever key never does, so
--   the two games' keys cannot meet.
-- - save_battlenet_characters() takes game, surname and ruleset, and keys its
--   delete and upsert on (game, blizzard_id).
-- - team_invite_link_join() reads the character by Battle.net id for the
--   caller: retail only, so a Forever character sharing the id is never picked.
--   Forever teams join their own way (#2001).
--
-- Column changes on an existing table: the table's grants and its read rules
-- are row-level and cover the new columns unchanged.

alter table public.characters
  add column game text not null default 'retail',
  add column surname text,
  add column ruleset text,
  alter column realm drop not null,
  alter column realm_slug drop not null;

alter table public.characters
  add constraint characters_game_check check (game in ('retail', 'forever')),
  add constraint characters_game_fields_check check (
    case game
      when 'retail' then realm is not null and realm_slug is not null and surname is null and ruleset is null
      else realm is null and realm_slug is null and surname is not null
    end
  );

alter table public.characters drop constraint characters_blizzard_id_key;
alter table public.characters
  add constraint characters_game_blizzard_id_key unique (game, blizzard_id);

alter table public.characters
  alter column name_realm set expression as (
    case game when 'forever' then name || ' ' || surname else name || '-' || realm end
  ),
  alter column name_realm_key set expression as (
    lower(replace(case game when 'forever' then name || ' ' || surname else name || '-' || realm end, ' ', ''))
  );

comment on column public.characters.game is
  'Which game the character is in: retail or forever (WoW: Forever, #2000). Battle.net numbers each game''s characters separately, so blizzard_id is unique per game.';
comment on column public.characters.surname is
  'WoW: Forever only: the surname that stands in for a realm ("Katorri Lothian").';
comment on column public.characters.ruleset is
  'WoW: Forever only: the server ruleset Battle.net names (Normal, PvP, Roleplay, Roleplay PvP).';

CREATE OR REPLACE FUNCTION public.save_battlenet_characters(p_person_id integer, p_characters jsonb)
 RETURNS SETOF characters
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team integer;
begin
  if not exists (select 1 from people where id = p_person_id) then
    raise exception 'No person with id %', p_person_id;
  end if;

  -- A character is its game and its Battle.net id (#2000); no game means retail.
  for v_team in
    with listed as (
      select coalesce(x ->> 'game', 'retail') as game, (x ->> 'blizzard_id')::bigint as blizzard_id
      from jsonb_array_elements(coalesce(p_characters, '[]'::jsonb)) x
    ),
    touched as (
      select c.id from characters c
      where (c.person_id = p_person_id and (c.game, c.blizzard_id) not in (select game, blizzard_id from listed))
         or (c.person_id <> p_person_id and (c.game, c.blizzard_id) in (select game, blizzard_id from listed))
    )
    select l.team_id from raid_night_lineups l where l.character_id in (select id from touched)
    union
    select g.team_id from boss_groups g where g.character_id in (select id from touched)
    order by 1
  loop
    perform pg_advisory_xact_lock(hashtext('boss_lineup'), v_team);
  end loop;

  delete from characters c
   where c.person_id = p_person_id
     and (c.game, c.blizzard_id) not in (
       select coalesce(x ->> 'game', 'retail'), (x ->> 'blizzard_id')::bigint
         from jsonb_array_elements(coalesce(p_characters, '[]'::jsonb)) x
     );

  insert into characters (person_id, game, blizzard_id, name, realm, realm_slug, surname, ruleset,
                          class_name, spec_name, level, item_level)
  select p_person_id,
         coalesce(x ->> 'game', 'retail'),
         (x ->> 'blizzard_id')::bigint,
         x ->> 'name',
         x ->> 'realm',
         x ->> 'realm_slug',
         x ->> 'surname',
         x ->> 'ruleset',
         x ->> 'class_name',
         x ->> 'spec_name',
         (x ->> 'level')::integer,
         (x ->> 'item_level')::integer
    from jsonb_array_elements(coalesce(p_characters, '[]'::jsonb)) x
  on conflict (game, blizzard_id) do update
    set person_id = excluded.person_id,
        name = excluded.name,
        realm = excluded.realm,
        realm_slug = excluded.realm_slug,
        surname = excluded.surname,
        ruleset = excluded.ruleset,
        class_name = excluded.class_name,
        spec_name = excluded.spec_name,
        level = excluded.level,
        item_level = excluded.item_level,
        saved_at = now();

  return query select * from characters where person_id = p_person_id order by name, realm, surname;
end;
$function$;

CREATE OR REPLACE FUNCTION public.team_invite_link_join(p_code text, p_blizzard_id bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_discord_id text;
  v_team_id integer;
  v_member_id integer;
  v_character public.characters%rowtype;
  v_spec_id integer;
  v_player_id integer;
  v_joined boolean;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select l.team_id into v_team_id
    from public.team_invite_links l
   where l.code = p_code
     and (l.expires_at is null or l.expires_at > now());
  if v_team_id is null then
    raise exception 'This invite link does not work';
  end if;

  -- team_members is keyed on the Discord id, as claim_character() is.
  v_discord_id := public.current_discord_id();
  if v_discord_id is null then
    raise exception 'Connect Discord before joining a team';
  end if;

  -- The character has to be one Blizzard confirmed for this person, the way
  -- request_main_swap() takes a character id rather than a name. Everything
  -- below reads the name from this row, so the caller never supplies it. No
  -- character (#1355) means joining the team only; checked before the
  -- membership is written, so a wrong character joins nothing.
  if p_blizzard_id is not null then
    select * into v_character
      from public.characters c
     where c.blizzard_id = p_blizzard_id
       and c.game = 'retail'
       and c.person_id = public.my_person_id();
    if not found then
      raise exception 'That character is not on your account';
    end if;

    select cs.id into v_spec_id
      from public.classes_specs cs
     where cs.class = v_character.class_name and cs.spec = v_character.spec_name;
  end if;

  -- The membership goes the same way, for the same reason: a person opening
  -- the link in two tabs would otherwise have both find no membership and both
  -- insert, and the second would surface team_members_team_id_person_id_key
  -- instead of joining. The trigger fills person_id before the conflict is
  -- checked, so it can arbitrate on it. An existing membership is updated only
  -- when it was archived (#1355): the person is coming back, and as a raider,
  -- since the link is a raider's way in. A current one is left alone, since an
  -- update would touch its updated_at for nothing; the select below finds it.
  insert into public.team_members (team_id, discord_id, role)
  values (v_team_id, v_discord_id, 'raider')
  on conflict (team_id, person_id) do update
     set role = 'raider', archived_at = null
   where team_members.archived_at is not null
  returning id into v_member_id;

  -- A row came back only when the membership was made or brought back.
  v_joined := v_member_id is not null;

  if v_member_id is null then
    select tm.id into v_member_id
      from public.team_members tm
     where tm.team_id = v_team_id and tm.person_id = public.my_person_id();
  end if;

  if p_blizzard_id is null then
    -- The caller is a raider, so write_audit_log()'s officer gate would refuse
    -- them; this is one of the functions that writes its own row. Only for a
    -- real join: a member reopening the link, or the page's own second step,
    -- adds nothing to the log (fresh-agent review).
    if v_joined then
      insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
      values (v_team_id, v_uid, 'Joined via Invite Link', 'team_members', v_member_id, null);
    end if;
    return 'joined';
  end if;

  -- One statement for the new character and the returning one, so a join
  -- racing another on the same name cannot pass a check and then write.
  insert into public.players (team_id, name_realm, class_spec_id, is_trial, join_date, team_member_id)
  values (v_team_id, v_character.name_realm, v_spec_id, true, v_today, v_member_id)
  on conflict (team_id, name_realm_key) do update
     set team_member_id = excluded.team_member_id,
         class_spec_id = coalesce(excluded.class_spec_id, players.class_spec_id),
         -- Back from the archive: a new stint, on trial and without the flags an
         -- officer set for the last one, like any new add.
         is_trial = case when players.archived_at is not null then excluded.is_trial else players.is_trial end,
         join_date = case when players.archived_at is not null then excluded.join_date else players.join_date end,
         -- The backup flags add_signup_to_roster() resets, plus the two
         -- grants an officer made to whoever held the character before.
         is_backup_tank = case when players.archived_at is not null then false else players.is_backup_tank end,
         is_backup_healer = case when players.archived_at is not null then false else players.is_backup_healer end,
         wishlist_allowed = case when players.archived_at is not null then false else players.wishlist_allowed end,
         bis_allowed = case when players.archived_at is not null then false else players.bis_allowed end,
         archived_at = null
   -- Never take over a character that belongs to someone else, active or
   -- archived; the same guard claim_character() applies, on the write itself.
   where players.team_member_id is null or players.team_member_id = excluded.team_member_id
  returning id into v_player_id;

  if v_player_id is null then
    raise exception '% is already claimed', v_character.name_realm;
  end if;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team_id, v_uid, 'Joined via Invite Link', 'players', v_player_id, to_jsonb(v_character.name_realm));

  return 'joined';
end;
$function$;
