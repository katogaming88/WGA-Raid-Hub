-- #2050: an expired team invite link is removed 14 days after it expired.
--
-- Until now an expired link sat in General settings forever. The officers
-- now see it on Guild home's "Needs your attention" card while it is expired
-- (a read of team_invite_links they already have), and after 14 days this
-- job deletes the row, so the Invite link section offers a new one. Resetting
-- the link before then gives it a new expiry, so it is never removed.
--
-- Same effect as team_invite_link_revoke() on each row; no audit_log row, as
-- nobody acted. Only the scheduled job calls it: no grant to any app role.
-- A local `supabase db reset` never fires it: seed.sql deactivates every pg_cron
-- job. Applied on top of a restored backup without a reset, it stays active.

create function public.remove_expired_invite_links()
returns integer
language sql
set search_path = public
as $$
  with gone as (
    delete from team_invite_links
     where expires_at < now() - interval '14 days'
    returning 1
  )
  select count(*)::integer from gone;
$$;

comment on function public.remove_expired_invite_links() is
  'Deletes team invite links that expired more than 14 days ago and returns how many (#2050). Called daily by the remove-expired-invite-links pg_cron job; granted to no app role.';

revoke all on function public.remove_expired_invite_links() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('remove-expired-invite-links');
exception when others then
  null;
end $$;

select cron.schedule(
  'remove-expired-invite-links',
  '30 9 * * *',
  $cron$ select public.remove_expired_invite_links(); $cron$
);
