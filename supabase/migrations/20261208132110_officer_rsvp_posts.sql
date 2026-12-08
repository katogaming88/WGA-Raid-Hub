-- #2056: an officer changing or clearing someone's RSVP posts to the team's
-- RSVP changes channel, like a raider's own change does, naming the officer.
-- The post carries setBy (the officer's name on the guild, else their Discord
-- name, else "An officer"). A clear carries cleared, the answer it took away,
-- whether the night is optional and whether the raider is on the bench (the
-- Calendar shows them as Bench on a normal night), and posts only when there
-- was an answer to clear. A raider's own posts are unchanged.

CREATE OR REPLACE FUNCTION public.officer_set_rsvp(p_team_id integer, p_player_id integer, p_raid_date date, p_status text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_name_realm text;
  v_is_bench boolean;
  v_cleared text;
  v_set_by text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  if not (
    public.has_team_permission(p_team_id, 'attendance')
    or public.is_site_admin()
  ) then
    raise exception 'Not authorized';
  end if;

  if p_status is not null and p_status not in ('Attending', 'Late', 'Leaving Early', 'Tentative', 'Absent') then
    raise exception 'Invalid RSVP status: %', p_status;
  end if;

  if p_status is not null and public.rsvp_answer_off(p_team_id, p_status) then
    raise exception 'This team has turned off the % answer.', p_status;
  end if;

  if p_status = 'Attending' and not public.is_optional_raid_night(p_team_id, p_raid_date) then
    raise exception 'Attending is only valid on an optional raid night.';
  end if;

  if p_status is not null and coalesce(trim(p_note), '') = '' then
    raise exception 'A note is required so the raider knows why this was changed.';
  end if;

  if p_status is null then
    delete from raid_rsvps where team_id = p_team_id and player_id = p_player_id and raid_date = p_raid_date
    returning status into v_cleared;
  else
    insert into raid_rsvps (team_id, player_id, raid_date, status, note)
    values (p_team_id, p_player_id, p_raid_date, p_status, p_note)
    on conflict (team_id, player_id, raid_date)
    do update set status = excluded.status, note = excluded.note, updated_at = now();
  end if;

  perform public.write_audit_log(
    p_team_id,
    'Officer Set RSVP',
    'raid_rsvps',
    p_player_id,
    jsonb_build_object('raid_date', p_raid_date, 'status', p_status, 'note', p_note)
  );

  if p_status is null and v_cleared is null then
    return;
  end if;

  select name_realm, is_bench into v_name_realm, v_is_bench from players where id = p_player_id and team_id = p_team_id;
  v_set_by := coalesce(
    public.guild_person_public_name((select guild_id from teams where id = p_team_id), public.my_person_id()),
    'An officer');

  if p_status is null then
    perform queue_discord_post(p_team_id, 'rsvp_changes', 'rsvp', jsonb_build_object(
      'charName', v_name_realm, 'raidDate', p_raid_date::text, 'status', v_cleared, 'note', p_note,
      'setBy', v_set_by, 'cleared', true,
      'optional', public.is_optional_raid_night(p_team_id, p_raid_date), 'bench', coalesce(v_is_bench, false)));
  else
    perform queue_discord_post(p_team_id, 'rsvp_changes', 'rsvp', jsonb_build_object(
      'charName', v_name_realm, 'raidDate', p_raid_date::text, 'status', p_status, 'note', p_note,
      'setBy', v_set_by));
  end if;
end;
$function$;
