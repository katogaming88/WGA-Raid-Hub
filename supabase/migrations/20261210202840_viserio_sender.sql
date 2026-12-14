-- #1514, part 2a of 3: the viserio Edge Function's database side.
--
-- Part 1 (20261210185200_viserio_link_tables.sql) made the key, the member
-- links and the roster queue. This part adds what the viserio Edge Function
-- reads and the job that wakes it:
--
-- * viserio_pending(): each queued Member as the function sends them: still
--   on the roster or not, name, rank, trial, main role and characters, with
--   the Viserio member id from their link (or the queue, for a Member removed
--   outright) and the characters a removed Member had.
-- * viserio_queue_team(): queues every current Member of a team, for the
--   first send after a key is saved.
-- * send-viserio-roster: every minute, and only while the queue holds
--   anything, calls the function. "Right away" (Kat, 2026-12-10) means
--   within the minute. The call carries the optional_rsvp_reminders_secret
--   Vault value as x-cron-secret, as recruit-reminders does, so no new
--   secret is owed.
--
-- * team_viserio_keys gains blocked_until (Viserio's Retry-After: no call to
--   the group before it) and sending_until (one send per team at a time,
--   across separate function calls).
-- * viserio_connection(): the key and its group from one read, with
--   blocked_until.
-- * viserio_claim_send(): claims a team's send and answers the claim's id,
--   or null while another send holds it or Viserio asked us to wait. Only
--   the holder of that id frees it (send_claim), and removing or replacing
--   the key waits while a send holds the team, so a send can't outlive its
--   key. Edge Functions stop within minutes, under the 5-minute hold.
--
-- All four functions are for the service role only: the Edge Function checks
-- the caller itself, and has no auth.uid() to pass.

-- viserio_connection() reads the key with its group, so part 1's
-- team_viserio_api_key() has no caller left.
drop function public.team_viserio_api_key(integer);

comment on table public.team_viserio_keys is
  'A team''s Viserio API key and group (#1514). The key is the Viserio group''s secret: it is kept encrypted in Vault (key_secret_id), with its last four characters in key_hint. Only the service role (the viserio Edge Function) reads or writes this table, through save_team_viserio_key() and viserio_connection(). The site reads team_viserio_settings().';

alter table public.team_viserio_keys
  add column blocked_until timestamptz,
  add column sending_until timestamptz,
  add column send_claim uuid;

comment on column public.team_viserio_keys.blocked_until is
  'Viserio asked us to wait (429 with Retry-After): no call to its group before this time (#1514).';
comment on column public.team_viserio_keys.sending_until is
  'A send holds the team until this time, so two sends never overlap; a send that dies frees it after 5 minutes (#1514). send_claim is that send''s id: only it frees the hold.';

create function public.viserio_connection(p_team_id integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('api_key', s.decrypted_secret, 'group_id', k.group_id, 'blocked_until', k.blocked_until,
                            'sending', coalesce(k.sending_until > now(), false))
    from team_viserio_keys k
    join vault.decrypted_secrets s on s.id = k.key_secret_id
   where k.team_id = p_team_id;
$$;

revoke all on function public.viserio_connection(integer) from public, anon, authenticated;
grant execute on function public.viserio_connection(integer) to service_role;

comment on function public.viserio_connection(integer) is
  'Service role only (#1514): a team''s Viserio key and group from one read, with blocked_until and whether a send holds the team, or null.';

create function public.viserio_claim_send(p_team_id integer)
returns uuid
language sql
security definer
set search_path = public
as $$
  with claimed as (
    update team_viserio_keys k
       set sending_until = now() + interval '5 minutes',
           send_claim = gen_random_uuid()
     where k.team_id = p_team_id
       and (k.sending_until is null or k.sending_until < now())
       and (k.blocked_until is null or k.blocked_until <= now())
    returning k.send_claim
  )
  select send_claim from claimed;
$$;

revoke all on function public.viserio_claim_send(integer) from public, anon, authenticated;
grant execute on function public.viserio_claim_send(integer) to service_role;

comment on function public.viserio_claim_send(integer) is
  'Service role only (#1514): claims a team''s Viserio send for 5 minutes and returns the claim''s id; null while another send holds it or before blocked_until.';

-- A send's outcome, for the send holding p_claim only: a clean send stamps
-- last_sent_at; an error is recorded. A wait Viserio asked for is never
-- shortened: two answers that arrive together keep the later one.
create function public.viserio_finish_send(
  p_team_id integer,
  p_claim uuid,
  p_error text,
  p_blocked_until timestamptz
)
returns void
language sql
security definer
set search_path = public
as $$
  update team_viserio_keys k
     set last_sent_at = case when p_error is null then now() else k.last_sent_at end,
         last_error = p_error,
         last_error_at = case when p_error is null then null else now() end,
         blocked_until = greatest(k.blocked_until, p_blocked_until),
         sending_until = null,
         send_claim = null
   where k.team_id = p_team_id and k.send_claim = p_claim;
$$;

revoke all on function public.viserio_finish_send(integer, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.viserio_finish_send(integer, uuid, text, timestamptz) to service_role;

comment on function public.viserio_finish_send(integer, uuid, text, timestamptz) is
  'Service role only (#1514): records a Viserio send''s outcome and frees its claim, for the claim''s holder only; keeps the later of two waits.';

-- A wait Viserio asked for on an officer's read: never shortens one already set.
create function public.viserio_block(p_team_id integer, p_until timestamptz)
returns void
language sql
security definer
set search_path = public
as $$
  update team_viserio_keys k set blocked_until = greatest(k.blocked_until, p_until) where k.team_id = p_team_id;
$$;

revoke all on function public.viserio_block(integer, timestamptz) from public, anon, authenticated;
grant execute on function public.viserio_block(integer, timestamptz) to service_role;

comment on function public.viserio_block(integer, timestamptz) is
  'Service role only (#1514): keeps the later of the team''s Viserio wait and this one.';

-- Saving a key, in one step with the check that no send holds the team: the
-- team's row is locked, so a send can't claim it between the check and the
-- save. Then every current Member is queued for the first send. False while a
-- send holds the team.
create function public.viserio_replace_key(
  p_team_id integer,
  p_api_key text,
  p_group_id text,
  p_group_name text,
  p_added_by integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1 from team_viserio_keys k where k.team_id = p_team_id for update;
  if exists (select 1 from team_viserio_keys k where k.team_id = p_team_id and k.sending_until > now()) then
    return false;
  end if;
  perform save_team_viserio_key(p_team_id, p_api_key, p_group_id, p_group_name, p_added_by);
  perform viserio_queue_team(p_team_id);
  return true;
end;
$$;

revoke all on function public.viserio_replace_key(integer, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.viserio_replace_key(integer, text, text, text, integer) to service_role;

comment on function public.viserio_replace_key(integer, text, text, text, integer) is
  'Service role only (#1514): saves a team''s Viserio key and queues every Member, refusing (false) while a send holds the team.';

create function public.viserio_pending(p_team_id integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'team_member_id', q.team_member_id,
           'queued_at', q.queued_at,
           'viserio_member_id', coalesce(l.viserio_member_id, q.viserio_member_id),
           'matched_by', l.matched_by,
           'on_roster', m.id is not null and m.archived_at is null,
           'name', case when m.id is not null then team_member_name(p_team_id, m.id) end,
           'rank', m.rank,
           'trial', coalesce(c.trial, false),
           'role', c.role,
           'characters', coalesce(c.characters, '[]'::jsonb),
           'removed_characters', coalesce(to_jsonb(q.removed_characters), '[]'::jsonb),
           -- Archived characters, only for finding an archived Member in
           -- Viserio to take them off; never sent.
           'former_characters', coalesce(c.former, '[]'::jsonb)
         ) order by q.queued_at), '[]'::jsonb)
    from viserio_roster_queue q
    left join team_members m on m.id = q.team_member_id and m.team_id = q.team_id
    left join viserio_member_links l on l.team_id = q.team_id and l.team_member_id = q.team_member_id
    -- The Member's raiding characters, oldest first: the first is their main.
    left join lateral (
      select jsonb_agg(p.name_realm order by p.id) filter (where p.archived_at is null) as characters,
             jsonb_agg(p.name_realm order by p.id) filter (where p.archived_at is not null) as former,
             coalesce(bool_or(p.is_trial) filter (where p.archived_at is null), false) as trial,
             (array_agg(cs.role order by p.id) filter (where p.archived_at is null))[1] as role
        from players p
        left join classes_specs cs on cs.id = p.class_spec_id
       where p.team_id = q.team_id and p.team_member_id = q.team_member_id
    ) c on true
   where q.team_id = p_team_id;
$$;

revoke all on function public.viserio_pending(integer) from public, anon, authenticated;
grant execute on function public.viserio_pending(integer) to service_role;

comment on function public.viserio_pending(integer) is
  'Service role only (#1514): each queued Member of a team as the viserio Edge Function sends them to Viserio.';

create function public.viserio_queue_team(p_team_id integer)
returns void
language sql
security definer
set search_path = public
as $$
  insert into viserio_roster_queue (team_id, team_member_id)
  select m.team_id, m.id
    from team_members m
    join team_viserio_keys k on k.team_id = m.team_id
   where m.team_id = p_team_id and m.archived_at is null
  on conflict (team_id, team_member_id) do update set queued_at = now();
$$;

revoke all on function public.viserio_queue_team(integer) from public, anon, authenticated;
grant execute on function public.viserio_queue_team(integer) to service_role;

comment on function public.viserio_queue_team(integer) is
  'Service role only (#1514): queues every current Member of a team that has a Viserio key, for the first send after the key is saved.';

-- Every minute, only while something waits: a team with nothing queued costs
-- no call. 09:45 UTC's remove-stale-viserio-links is the daily clean-up.
select cron.schedule(
  'send-viserio-roster',
  '* * * * *',
  $cron$
  select net.http_post(
    url := 'https://kxgjqnpwfklbgrxdgmmv.supabase.co/functions/v1/viserio',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'optional_rsvp_reminders_secret')
    ),
    body := '{"action":"send"}'::jsonb
  )
  where exists (select 1 from public.viserio_roster_queue);
  $cron$
);
