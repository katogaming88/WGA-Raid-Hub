-- Function public.discord_set_leave: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_set_leave(p_discord_id text, p_team_id integer, p_starts_on date, p_ends_on date, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_person integer;
  v_uid uuid;
  v_member integer;
begin
  if p_discord_id is null then
    raise exception 'No Discord account given.';
  end if;
  select id, auth_user_id into v_person, v_uid from people where discord_id = p_discord_id;
  if v_person is null then
    raise exception 'No Raid Hub profile has this Discord account.';
  end if;
  select tm.id into v_member from team_members tm
   where tm.person_id = v_person and tm.team_id = p_team_id and tm.archived_at is null;
  if v_member is null then
    raise exception 'You are not on this team''s roster.';
  end if;
  perform public.save_team_leave(v_member, p_starts_on, p_ends_on, p_reason, v_person, v_uid, false);
end;
$function$;
