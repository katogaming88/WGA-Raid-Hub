-- #2118: the Sandbox gets loot this season, so its loot pages aren't empty for
-- the guild test and the raiders' video tour (#1697).
--
-- The Sandbox's 20 fake raiders (#2029) and Kat's own Sandbox character
-- (Katorrí-Stormrage, the tour signs in as her) have wishlists but had no loot:
-- Team home said "Items this season 0", My profile's Loot tab "Nothing
-- received", and Loot priority "No priority lists saved". Kat picked a
-- migration, as #2029 and #2031 were, with Heroic and Mythic loot and more
-- than one kind of response (2026-12-10).
--
--   1. Received loot, on the Sandbox's raid nights from 2026-11-10 to
--      2026-12-08: Tuesdays are Heroic (Hero track), Thursdays Mythic (Myth),
--      as its schedule has them. Each of them receives:
--        - one to four of their own BiS picks that a boss drops (not tier
--          pieces or dungeon items), response BiS;
--        - zero to two other boss drops of their armor type that aren't on
--          their wishlist, response Upgrade or OS/M+ (the response the
--          off-spec rule knows).
--      A hash of name and item picks which, how many and which night, so
--      every run picks the same, and the counts differ, so the loot fairness
--      report has a spread.
--   2. Priority lists, Heroic and Mythic: every boss drop two or more of them
--      still want on that track (any wish but a pass, as the generator
--      lists) gets a list ranking them, in an order a hash picks. A received
--      or worn copy counts as owned: any copy takes a raider off its Heroic
--      list, only a Mythic one off the Mythic list. The order is not the
--      generator's (it needs a signed-in officer), so the current site's
--      drift check calls most of these lists out of date.
--
-- No one else on the Sandbox (the real testers) receives loot or a rank. Only
-- We Go Again's Sandbox (team keys repeat across guilds); nothing is added
-- where there is none (the local seed, CI), and a second run adds nothing:
-- loot is keyed 'sandbox-fake:<character>:<item>' (dedupe_key), and on
-- conflict with no target covers both of priority_order's unique keys.
-- Taking it off later is another migration.

create temporary table sandbox_loot_people as
select p.id as player_id, p.team_id, p.name_realm,
       case
         when cs.class in ('Warrior', 'Paladin', 'Death Knight') then 'Plate'
         when cs.class in ('Hunter', 'Shaman', 'Evoker') then 'Mail'
         when cs.class in ('Rogue', 'Monk', 'Druid', 'Demon Hunter') then 'Leather'
         else 'Cloth'
       end as armor_type
  from public.players p
  join public.teams t on t.id = p.team_id and t.slug = 'sandbox'
  join public.guilds g on g.id = t.guild_id and g.url_key = 'wga'
  left join public.classes_specs cs on cs.id = p.class_spec_id
 where p.archived_at is null
   and (p.name_realm like '%-Sandbox' or p.name_realm = 'Katorrí-Stormrage');

-- Each character's BiS boss drops this season, once per item (a ring or
-- trinket can sit in two slots).
create temporary table sandbox_loot_wanted as
select distinct w.team_id, w.player_id, w.name_realm, ip.item_id
  from sandbox_loot_people w
  join public.item_preferences ip on ip.player_id = w.player_id and ip.team_id = w.team_id
 where ip.status = 'bis'
   and ip.season = public.current_season()
   and exists (select 1 from public.item_bosses ib where ib.item_id = ip.item_id);

with nights (n, night) as (
  select row_number() over (order by d) - 1, d::date
    from generate_series(date '2026-11-10', date '2026-12-08', interval '1 day') d
   where extract(isodow from d) in (2, 4)
),
bis as (
  select w.team_id, w.player_id, w.name_realm, w.item_id, 'BiS' as response,
         row_number() over (partition by w.player_id order by md5(w.name_realm || ':' || w.item_id)) as pick,
         1 + ('x' || substr(md5(w.name_realm), 1, 2))::bit(8)::int % 4 as takes
    from sandbox_loot_wanted w
),
extra as (
  select w.team_id, w.player_id, w.name_realm, i.id as item_id,
         case when ('x' || substr(md5(w.name_realm || ':' || i.id || ':os'), 1, 2))::bit(8)::int % 3 = 0
              then 'OS/M+' else 'Upgrade' end as response,
         row_number() over (partition by w.player_id order by md5(w.name_realm || ':' || i.id || ':extra')) as pick,
         ('x' || substr(md5(w.name_realm || ':extra'), 1, 2))::bit(8)::int % 3 as takes
    from sandbox_loot_people w
    join public.items i on i.armor_type = w.armor_type
    join public.raid_zones z on z.wcl_zone_id = i.wcl_zone_id and z.season = public.current_season()
   where i.source = 'raid'
     and not i.is_placeholder
     and not i.is_ptr
     and exists (select 1 from public.item_bosses ib where ib.item_id = i.id)
     and not exists (
       select 1 from public.item_preferences ip
        where ip.player_id = w.player_id and ip.item_id = i.id and ip.season = public.current_season()
     )
),
awards as (
  select * from bis where pick <= takes
  union all
  select * from extra where pick <= takes
)
insert into public.rclc_loot (team_id, player_id, item_id, track, season, awarded_at, dedupe_key, boss, response)
select a.team_id, a.player_id, a.item_id,
       case extract(isodow from nt.night) when 4 then 'Myth' else 'Hero' end,
       public.current_season(),
       (nt.night + time '21:45') at time zone 'America/New_York',
       'sandbox-fake:' || a.player_id || ':' || a.item_id,
       (select min(ib.boss) from public.item_bosses ib where ib.item_id = a.item_id),
       a.response
  from awards a
  join nights nt
    on nt.n = ('x' || substr(md5(a.name_realm || ':' || a.item_id || ':night'), 1, 7))::bit(28)::int
              % (select count(*) from nights)
on conflict do nothing;

with tracks (track) as (values ('Hero'), ('Myth')),
-- Every wish but a pass, as the priority generator lists them, once per
-- item, on a boss drop.
wishes as (
  select distinct w.team_id, w.player_id, w.name_realm, ip.item_id, i.wow_item_id
    from sandbox_loot_people w
    join public.item_preferences ip on ip.player_id = w.player_id and ip.team_id = w.team_id
    join public.items i on i.id = ip.item_id
   where ip.status <> 'pass'
     and ip.season = public.current_season()
     and exists (select 1 from public.item_bosses ib where ib.item_id = ip.item_id)
),
still_wanted as (
  select w.team_id, w.item_id, w.player_id, w.name_realm, tr.track
    from wishes w
   cross join tracks tr
   where not exists (
     select 1 from public.rclc_loot l
      where l.player_id = w.player_id and l.item_id = w.item_id and l.season = public.current_season()
        and (tr.track = 'Hero' or l.track = 'Myth')
   )
     -- Worn counts as owned, as the generator counts it: a Myth copy takes
     -- them off both lists, a Hero copy off the Heroic one. (The generator
     -- treats a worn Myth copy below 9/6 of a drops_myth_top item as Hero;
     -- this doesn't, so such a raider is left off that Mythic list.)
     and not exists (
       select 1 from public.player_equipped_gear g
        where g.player_id = w.player_id and g.wow_item_id = w.wow_item_id
          and (g.track = 'Myth' or (tr.track = 'Hero' and g.track = 'Hero'))
   )
),
listed as (
  select s.*,
         count(*) over (partition by s.item_id, s.track) as wishers,
         row_number() over (
           partition by s.item_id, s.track
           order by md5(s.name_realm || ':' || s.item_id || ':' || s.track || ':rank')
         ) as rank
    from still_wanted s
)
insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
select l.team_id, public.current_season(), l.item_id, l.track, l.rank, l.player_id
  from listed l
 where l.wishers >= 2
on conflict do nothing;

drop table sandbox_loot_people, sandbox_loot_wanted;
