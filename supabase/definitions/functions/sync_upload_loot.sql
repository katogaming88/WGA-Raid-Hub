-- Function public.sync_upload_loot: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.sync_upload_loot(p_person_id integer, p_team_id integer, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid;
  v_before_claims text;
  v_before_sub text;
  v_result jsonb;
begin
  -- Manage loot (or the team's owner) on a live team, as sync_device_access()
  -- reads it. Anything else is refused the same way, so a caller cannot tell a
  -- team it may not act for from one that does not exist.
  if p_person_id is null or p_team_id is null or not exists (
    select 1
      from team_members m
      join teams t on t.id = m.team_id and t.archived_at is null
     where m.person_id = p_person_id
       and m.team_id = p_team_id
       and m.archived_at is null
       and (m.rank = 'owner'
            or exists (select 1 from team_rank_permissions p
                        where p.team_id = m.team_id and p.rank = m.rank
                          and p.permission = 'manage_loot'))
  ) then
    raise exception 'Not authorized';
  end if;

  select auth_user_id into v_user from people where id = p_person_id;
  if v_user is null then
    raise exception 'Not authorized';
  end if;

  v_before_claims := current_setting('request.jwt.claims', true);
  v_before_sub := current_setting('request.jwt.claim.sub', true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  v_result := public.upload_rclc_loot(p_team_id, public.current_season(), p_rows);
  perform set_config('request.jwt.claims', coalesce(v_before_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_before_sub, ''), true);
  return v_result;
end;
$function$;
