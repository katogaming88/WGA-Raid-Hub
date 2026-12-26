-- #2304: a new M+ group's Discord post is a card the bot keeps up to date.
--
-- 1. mplus_group_posts: which Discord message is a group's card, and when the
--    bot next has to bring it up to date.
-- 2. Triggers that mark the card due when who is in the group changes, and when
--    the group is deleted, by hand or with its leader's character or its team.

-- 1.
create table public.mplus_group_posts (
  group_id integer primary key,
  channel_id text not null,
  message_id text not null,
  refresh_at timestamp with time zone default now()
);

comment on table public.mplus_group_posts is
  'The Discord message that is an M+ group''s card (#2304), one row per posted group, written by the Edge Functions with the service role. group_id is not a foreign key on purpose: the row outlives a deleted group until the bot has removed its message.';
comment on column public.mplus_group_posts.refresh_at is
  'When the bot next edits the card (#2304): now() after a change, the group''s start once it is up to date, null once it has shown the start.';

alter table public.mplus_group_posts owner to postgres;
alter table public.mplus_group_posts enable row level security;
create policy "Claude readers read mplus_group_posts" on public.mplus_group_posts
  for select to claude_readers using (true);
revoke all on table public.mplus_group_posts from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.mplus_group_posts to service_role;
grant select on table public.mplus_group_posts to claude_readers;

-- 2.
-- Security definer so it runs the same whichever function, or cascade, changed
-- the row. It takes no input from the caller beyond the row itself.
create function public.mplus_group_card_due() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'mplus_groups' then
    update mplus_group_posts set refresh_at = now() where group_id = old.id;
  elsif tg_op = 'INSERT' then
    update mplus_group_posts set refresh_at = now() where group_id = new.group_id;
  else
    update mplus_group_posts set refresh_at = now() where group_id = old.group_id;
  end if;
  return null;
end;
$$;

comment on function public.mplus_group_card_due() is
  'Marks an M+ group''s Discord card to be brought up to date (#2304). Runs only as a trigger.';

revoke all on function public.mplus_group_card_due() from public, anon, authenticated, service_role;

-- Only who is in the group shows on the card: asking, being declined and
-- reminders leave it alone.
create trigger trg_mplus_group_members_card_added
  after insert on public.mplus_group_members
  for each row when (new.status = 'member')
  execute function public.mplus_group_card_due();
create trigger trg_mplus_group_members_card_changed
  after update on public.mplus_group_members
  for each row when (
    (old.status = 'member' or new.status = 'member')
    and (old.status, old.role) is distinct from (new.status, new.role)
  )
  execute function public.mplus_group_card_due();
create trigger trg_mplus_group_members_card_removed
  after delete on public.mplus_group_members
  for each row when (old.status = 'member')
  execute function public.mplus_group_card_due();
create trigger trg_mplus_groups_card_removed
  after delete on public.mplus_groups
  for each row
  execute function public.mplus_group_card_due();
