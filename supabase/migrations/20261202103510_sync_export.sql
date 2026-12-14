-- #1996: the Sync app asks for a team's priority data (sync #3).
--
-- The Sync app writes a team's priority export into the game as a small data
-- addon, in place of copying the export and running /rcpl import. It has no
-- sign-in, only the device key #1452 gave it, so its calls arrive through the
-- `sync` Edge Function on the service role with the key's person named.
-- build_rclc_sync_export() (#1441) answers by auth.uid(), which the service
-- role does not have.
--
-- sync_export() does what upload_game_data() (#1440) does for uploads: it takes
-- the person, checks the person may act for the team (the loot council, Manage
-- loot, read now, exactly as sync_device_access() lists them), and then runs the
-- existing export with auth.uid() set to that person. It sets the caller's
-- identity for that one call, the way tests/rls/helpers.js does, so the
-- export's own check (view_loot on the team) stays the one rule and the
-- Priority tab's Export button, which calls the same functions, is not
-- touched. The identity is restored before it returns, and a failed call rolls
-- the setting back with the rest of the transaction.
--
-- What "as that person" means: only auth.uid() changes. The export still runs
-- as this function's owner (SECURITY DEFINER, below), so row-level security
-- does not apply inside it; its own view_loot check is the gate.
--
-- auth.uid() reads request.jwt.claim.sub first and the claims value second, so
-- both are set and both are put back. Setting only the claims value would
-- leave the export running as whoever the older setting names.
--
-- SECURITY DEFINER, because the two export functions are executable by signed-in
-- users only and the service role is not one. That is safe here only because
-- the service role is the only role that may execute this function (the revoke
-- and grant at the foot), and it authorises the named person itself before it
-- does anything. Nothing else may name a person.

create function public.sync_export(p_person_id integer, p_team_id integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_before_claims text;
  v_before_sub text;
  v_export jsonb;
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
  v_export := public.build_rclc_sync_export(p_team_id, public.current_season());
  perform set_config('request.jwt.claims', coalesce(v_before_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_before_sub, ''), true);
  return v_export;
end;
$$;

comment on function public.sync_export(integer, integer) is
  'The Sync app''s read of a team''s priority data (#1996). Service role only. Checks the person has Manage loot on the live team, then runs build_rclc_sync_export() for the current season with auth.uid() set to that person (it still runs as the function owner, so row-level security does not apply inside), so its own view_loot check stays the one rule.';

revoke all on function public.sync_export(integer, integer) from public;
revoke execute on function public.sync_export(integer, integer) from anon, authenticated;
grant execute on function public.sync_export(integer, integer) to service_role;
