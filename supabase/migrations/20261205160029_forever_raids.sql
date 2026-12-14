-- #2002: a WoW: Forever raid night names its raid, and its size follows.
--
-- Forever raids come from the game's own files, the Map table of the latest
-- WoW: Forever build on wago.tools: each raid instance and its MaxPlayers.
-- Blizzard's API has no Forever raid data (its Forever journal lists are
-- empty). The forever-raids-sync Edge Function reads that table once a day
-- and adds or renames raids here (Kat, 2026-12-05); this migration fills in
-- what build 1.60.1.71309 lists, so nights can pick a raid before the first
-- sync runs.
--
-- A night's size is the raid's own unless an officer lowers it for a smaller
-- run. Signups are not capped by the database: a 41st Present on a 40-player
-- night is allowed and the app flags it (Kat, 2026-12-05). Forever nights have
-- no lineup yet (Kat, 2026-12-05).

create table public.forever_raids (
  -- The game's own map id, so a sync matches a raid by it after a rename.
  id integer primary key,
  name text not null check (char_length(name) between 1 and 80),
  max_players integer not null check (max_players between 1 and 40),
  updated_at timestamptz not null default now()
);

comment on table public.forever_raids is
  'WoW: Forever raids and their player counts, from the game''s Map table on wago.tools (#2002). Written by the forever-raids-sync Edge Function; never deleted, since nights point at them.';
comment on column public.forever_raids.id is 'The game''s map id.';
comment on column public.forever_raids.max_players is 'The raid''s player count in the game (10, 20 or 40).';

alter table public.forever_raids owner to postgres;
alter table public.forever_raids enable row level security;

create trigger trg_forever_raids_updated_at
  before update on public.forever_raids
  for each row execute function public.set_updated_at();

-- Game facts, read by anyone, as the calendar is.
create policy "Anyone reads forever_raids" on public.forever_raids for select using (true);
create policy "Claude readers read forever_raids" on public.forever_raids
  for select to claude_readers using (true);

-- Read only for the site's roles, and no delete for anyone: every other
-- privilege is revoked, so a direct write fails loudly. The sync inserts and
-- renames.
revoke all on table public.forever_raids from public, anon, authenticated, service_role;
grant select on table public.forever_raids to anon, authenticated;
grant select, insert, update on table public.forever_raids to service_role;

insert into public.forever_raids (id, name, max_players) values
  (169, 'Emerald Dream', 40),
  (249, 'Onyxia''s Lair', 40),
  (309, 'Zul''Gurub', 20),
  (409, 'Molten Core', 40),
  (469, 'Blackwing Lair', 40),
  (509, 'Ruins of Ahn''Qiraj', 20),
  (531, 'Ahn''Qiraj Temple', 40),
  (533, 'Naxxramas', 40),
  (2789, 'The Tainted Scar', 40),
  (2791, 'Storm Cliffs', 40);

-- The night's raid and size, on a weekly night and on an extra one, where a
-- retail night keeps its difficulty.
alter table public.raid_schedule
  add column forever_raid_id integer references public.forever_raids (id),
  add column raid_size integer check (raid_size between 1 and 40);
alter table public.raid_schedule_exceptions
  add column forever_raid_id integer references public.forever_raids (id),
  add column raid_size integer check (raid_size between 1 and 40);

comment on column public.raid_schedule.forever_raid_id is 'A WoW: Forever team''s raid on this night (#2002). Null on retail.';
comment on column public.raid_schedule.raid_size is 'Players on the night when an officer brings fewer than the raid takes; null is the raid''s own size (#2002).';
comment on column public.raid_schedule_exceptions.forever_raid_id is 'A WoW: Forever team''s raid on this added night (#2002). Null on retail and on a cancellation.';
comment on column public.raid_schedule_exceptions.raid_size is 'Players on the added night when fewer than the raid takes; null is the raid''s own size (#2002).';

-- A raid only on a Forever team's night, and a size only with a raid and never
-- above it. Runs on every insert and update, so a write that moves a night to
-- another team is held to the same rule.
create or replace function public.check_forever_raid_night()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_max integer;
  v_name text;
begin
  if new.forever_raid_id is null then
    if new.raid_size is not null then
      raise exception 'A night''s size comes with its raid';
    end if;
    return new;
  end if;

  if not exists (select 1 from public.teams t where t.id = new.team_id and t.game = 'forever') then
    raise exception 'Only a WoW: Forever team''s night names a Forever raid';
  end if;

  select r.max_players, r.name into v_max, v_name from public.forever_raids r where r.id = new.forever_raid_id;
  if not found then
    raise exception 'That raid isn''t in the WoW: Forever raid list';
  end if;
  -- An edit that leaves the raid and its size alone is not held to the size:
  -- the daily sync may have lowered the raid's size since the night was saved,
  -- and moving the night's start time shouldn't fail over it.
  if tg_op = 'UPDATE' and new.forever_raid_id = old.forever_raid_id
     and new.raid_size is not distinct from old.raid_size then
    return new;
  end if;
  if new.raid_size is not null and new.raid_size > v_max then
    raise exception '% takes at most % players', v_name, v_max;
  end if;
  return new;
end;
$$;

create trigger forever_raid_night_check
  before insert or update on public.raid_schedule
  for each row execute function public.check_forever_raid_night();
create trigger forever_raid_night_check
  before insert or update on public.raid_schedule_exceptions
  for each row execute function public.check_forever_raid_night();

-- The daily sync, the pg_cron + pg_net shape recruit-reminders uses, with the
-- same vault secret. 10:15 UTC is between the US and EU weekly resets.
do $$
begin
  perform cron.unschedule('forever-raids-sync');
exception when others then
  null;
end $$;

select cron.schedule(
  'forever-raids-sync',
  '15 10 * * *',
  $cron$
  select net.http_post(
    url := 'https://kxgjqnpwfklbgrxdgmmv.supabase.co/functions/v1/forever-raids-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'optional_rsvp_reminders_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);
