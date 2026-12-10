-- #2118: the Sandbox gets loot this season, so its loot pages aren't empty for
-- the guild test and the raiders' video tour (#1697).
--
-- The Sandbox's 20 fake raiders (#2029) and Kat's own Sandbox character
-- (Katorrí-Stormrage, the tour signs in as her) have wishlists but had no loot:
-- Team home said "Items this season 0", My profile's Loot tab "Nothing
-- received", and Loot priority "No priority lists saved". Kat picked a
-- migration, as #2029 and #2031 were (2026-12-10).
--
--   1. Received loot: each of them receives one to four of their own BiS
--      picks that a boss drops (not tier pieces or dungeon items), Heroic
--      (Hero track), from the boss that drops it, on one of the
--      Sandbox's Tuesday or Thursday raid nights from 2026-11-10 to 2026-12-08.
--      A hash of name and item picks which and when, so every run picks the
--      same, and the counts differ, so the loot fairness report has a spread.
--   2. Heroic priority lists: every boss drop two or more of them still want
--      (on their wishlist, not received) gets a list ranking those raiders, in an
--      order a hash picks.
--
-- No one else on the Sandbox (the real testers) receives loot or a rank. Only
-- We Go Again's Sandbox (team keys repeat across guilds); nothing is added
-- where there is none (the local seed, CI), and a second run adds nothing:
-- loot is keyed 'sandbox-fake:<character>:<item>' (dedupe_key), and on
-- conflict with no target covers both of priority_order's unique keys.
-- Taking it off later is another migration.

with wanted as (
  select ip.team_id, p.id as player_id, p.name_realm, ip.item_id,
         row_number() over (partition by p.id order by md5(p.name_realm || ':' || ip.item_id)) as pick
    from public.item_preferences ip
    join public.players p on p.id = ip.player_id and p.archived_at is null
    join public.teams t on t.id = ip.team_id and t.slug = 'sandbox'
    join public.guilds g on g.id = t.guild_id and g.url_key = 'wga'
   where ip.status = 'bis'
     and ip.season = public.current_season()
     and (p.name_realm like '%-Sandbox' or p.name_realm = 'Katorrí-Stormrage')
     and exists (select 1 from public.item_bosses ib where ib.item_id = ip.item_id)
),
nights (n, night) as (
  select row_number() over (order by d) - 1, d::date
    from generate_series(date '2026-11-10', date '2026-12-08', interval '1 day') d
   where extract(isodow from d) in (2, 4)
)
insert into public.rclc_loot (team_id, player_id, item_id, track, season, awarded_at, dedupe_key, boss, response)
select w.team_id, w.player_id, w.item_id, 'Hero', public.current_season(),
       (nt.night + time '21:45') at time zone 'America/New_York',
       'sandbox-fake:' || w.player_id || ':' || w.item_id,
       (select min(ib.boss) from public.item_bosses ib where ib.item_id = w.item_id),
       'BiS'
  from wanted w
  join nights nt
    on nt.n = ('x' || substr(md5(w.name_realm || ':' || w.item_id || ':night'), 1, 7))::bit(28)::int
              % (select count(*) from nights)
 where w.pick <= 1 + ('x' || substr(md5(w.name_realm), 1, 2))::bit(8)::int % 4
on conflict do nothing;

with still_wanted as (
  select ip.team_id, ip.item_id, p.id as player_id, p.name_realm
    from public.item_preferences ip
    join public.players p on p.id = ip.player_id and p.archived_at is null
    join public.teams t on t.id = ip.team_id and t.slug = 'sandbox'
    join public.guilds g on g.id = t.guild_id and g.url_key = 'wga'
   where ip.status = 'bis'
     and ip.season = public.current_season()
     and (p.name_realm like '%-Sandbox' or p.name_realm = 'Katorrí-Stormrage')
     and exists (select 1 from public.item_bosses ib where ib.item_id = ip.item_id)
     and not exists (
       select 1 from public.rclc_loot l
        where l.player_id = p.id and l.item_id = ip.item_id and l.season = ip.season
     )
),
listed as (
  select s.*,
         count(*) over (partition by s.item_id) as wishers,
         row_number() over (partition by s.item_id order by md5(s.name_realm || ':' || s.item_id || ':rank')) as rank
    from still_wanted s
)
insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
select l.team_id, public.current_season(), l.item_id, 'Hero', l.rank, l.player_id
  from listed l
 where l.wishers >= 2
on conflict do nothing;
