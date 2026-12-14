-- #2006: the Sync app sends RCLootCouncil's loot history (sync #4).
--
-- After a raid the Sync app reads RCLootCouncil's saved loot history and sends
-- the entries, in place of an officer exporting JSON and pasting it into Loot
-- Import. It has no sign-in, only the device key #1452 gave it, so its calls
-- arrive through the `sync` Edge Function on the service role with the key's
-- person named. upload_rclc_loot() (#1442) answers by auth.uid(), which the
-- service role does not have.
--
-- sync_upload_loot() does for the upload what sync_export() (#1996) does for
-- the export: it takes the person, checks the person may act for the team (the
-- loot council, Manage loot, read now, exactly as sync_device_access() lists
-- them), and then runs upload_rclc_loot() with auth.uid() set to that person.
-- So upload_rclc_loot()'s own check (the team's Loot Import access setting),
-- its roster filter and import_rclc_loot()'s duplicate checks stay the one
-- rule, and the Loot Import tab, which calls the same function, is not
-- touched. The identity is restored before it returns, and a failed call rolls
-- the setting back with the rest of the transaction.
--
-- What "as that person" means: only auth.uid() changes. The upload still runs
-- as this function's owner (SECURITY DEFINER, below), so row-level security
-- does not apply inside it; its own checks are the gate. The audit log rows it
-- writes name the person, as an upload from the tab would.
--
-- auth.uid() reads request.jwt.claim.sub first and the claims value second, so
-- both are set and both are put back.
--
-- The season passed is today's: import_rclc_loot() files each entry by its own
-- date and uses this only for an entry with none.
--
-- SECURITY DEFINER, because upload_rclc_loot() is executable by signed-in users
-- only and the service role is not one. That is safe here only because the
-- service role is the only role that may execute this function (the revoke and
-- grant at the foot), and it authorises the named person itself before it
-- does anything. Nothing else may name a person.

create function public.sync_upload_loot(p_person_id integer, p_team_id integer, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
$$;

comment on function public.sync_upload_loot(integer, integer, jsonb) is
  'The Sync app''s upload of RCLootCouncil loot history (#2006). Service role only. Checks the person has Manage loot (or is Team Owner) on the live team, then runs upload_rclc_loot() with today''s season and auth.uid() set to that person (it still runs as the function owner, so row-level security does not apply inside), so its own Loot Import access check, roster filter and duplicate checks stay the one rule.';

revoke all on function public.sync_upload_loot(integer, integer, jsonb) from public;
revoke execute on function public.sync_upload_loot(integer, integer, jsonb) from anon, authenticated;
grant execute on function public.sync_upload_loot(integer, integer, jsonb) to service_role;
