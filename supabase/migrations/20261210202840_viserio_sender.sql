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
-- Both functions are for the service role only: the Edge Function checks the
-- caller itself, and has no auth.uid() to pass.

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
           'removed_characters', coalesce(to_jsonb(q.removed_characters), '[]'::jsonb)
         ) order by q.queued_at), '[]'::jsonb)
    from viserio_roster_queue q
    left join team_members m on m.id = q.team_member_id and m.team_id = q.team_id
    left join viserio_member_links l on l.team_id = q.team_id and l.team_member_id = q.team_member_id
    -- The Member's raiding characters, oldest first: the first is their main.
    left join lateral (
      select jsonb_agg(p.name_realm order by p.id) as characters,
             bool_or(p.is_trial) as trial,
             (array_agg(cs.role order by p.id))[1] as role
        from players p
        left join classes_specs cs on cs.id = p.class_spec_id
       where p.team_id = q.team_id and p.team_member_id = q.team_member_id and p.archived_at is null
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
