-- #2029: the Sandbox team gets 20 fake raiders, so its pages aren't empty.
--
-- The Sandbox (slug 'sandbox', the guild test's team, #1347) had 4 people on
-- it, so loot priority, the lineup grid and the roster looked nearly empty to
-- testers and to the video tour (#1697). Kat asked for 20 fake players and
-- picked a migration over adding Members by hand, since a hand-added Member
-- has no character and shows on none of those pages (2026-12-05). It is the
-- one exception to #1347's "filled through the site".
--
-- Each is an unclaimed character, as Immolation's unclaimed ones are, with a
-- spec: 2 tanks, 4 healers, 7 melee, 7 ranged. The realm 'Sandbox' is made
-- up, so no name can match a real character, and the morning gear read
-- leaves that realm out (blizzard-gear-sync, same pull request). They
-- joined on Season MID2's first day, so the Roster's "joined recently"
-- checks don't list all 20. Nothing is added where there is no Sandbox team
-- (the local seed, CI), and a second run adds nothing: on conflict with no
-- target covers both unique keys, name_realm and name_realm_key.

insert into public.players (team_id, name_realm, class_spec_id, join_date)
select t.id, v.name_realm, cs.id, date '2026-08-11'
  from public.teams t
 cross join (values
   ('Ironvow-Sandbox', 'Warrior', 'Protection'),
   ('Mossbrew-Sandbox', 'Monk', 'Brewmaster'),
   ('Dawnmend-Sandbox', 'Paladin', 'Holy'),
   ('Tidewhisper-Sandbox', 'Shaman', 'Restoration'),
   ('Glimmerleaf-Sandbox', 'Druid', 'Restoration'),
   ('Verdantwing-Sandbox', 'Evoker', 'Preservation'),
   ('Ashblade-Sandbox', 'Warrior', 'Fury'),
   ('Rimefang-Sandbox', 'Death Knight', 'Frost'),
   ('Quietstep-Sandbox', 'Rogue', 'Subtlety'),
   ('Stormfist-Sandbox', 'Monk', 'Windwalker'),
   ('Brightoath-Sandbox', 'Paladin', 'Retribution'),
   ('Felscar-Sandbox', 'Demon Hunter', 'Havoc'),
   ('Thornclaw-Sandbox', 'Druid', 'Feral'),
   ('Emberwick-Sandbox', 'Mage', 'Fire'),
   ('Hollowsong-Sandbox', 'Warlock', 'Affliction'),
   ('Farshot-Sandbox', 'Hunter', 'Marksmanship'),
   ('Duskveil-Sandbox', 'Priest', 'Shadow'),
   ('Skyrend-Sandbox', 'Shaman', 'Elemental'),
   ('Starfall-Sandbox', 'Druid', 'Balance'),
   ('Cinderscale-Sandbox', 'Evoker', 'Devastation')
 ) as v(name_realm, class, spec)
  join public.classes_specs cs on cs.class = v.class and cs.spec = v.spec
 where t.slug = 'sandbox'
on conflict do nothing;

-- Their wishlists (Kat, 2026-12-05): loot priority lists only raiders with
-- wishlist rows, so each gets five BiS picks from the current season's raid,
-- in five different slots: armor of their own type, or a neck, ring, cloak
-- or trinket. Picked by a hash of name and item, so the spread is the same
-- on every run. A raider who already has a wishlist row this season is left
-- alone, so a second run adds nothing.
with raiders as (
  select p.id as player_id, p.team_id, p.name_realm,
         case
           when cs.class in ('Warrior', 'Paladin', 'Death Knight') then 'Plate'
           when cs.class in ('Hunter', 'Shaman', 'Evoker') then 'Mail'
           when cs.class in ('Rogue', 'Monk', 'Druid', 'Demon Hunter') then 'Leather'
           else 'Cloth'
         end as armor
    from public.players p
    join public.teams t on t.id = p.team_id and t.slug = 'sandbox'
    join public.classes_specs cs on cs.id = p.class_spec_id
   where p.name_realm like '%-Sandbox'
     and p.archived_at is null
     and not exists (
       select 1 from public.item_preferences ip
        where ip.player_id = p.id and ip.season = public.current_season()
     )
),
choices as (
  select r.player_id, r.team_id, r.name_realm, i.id as item_id, i.slot,
         row_number() over (
           partition by r.player_id, i.slot order by md5(r.name_realm || ':' || i.id)
         ) as pick_in_slot
    from raiders r
    join public.items i
      on (i.armor_type = r.armor or i.slot in ('Neck', 'Finger', 'Back', 'Trinket'))
    join public.raid_zones z on z.wcl_zone_id = i.wcl_zone_id
   where z.season = public.current_season()
     and i.source = 'raid'
     and not i.is_placeholder
     and not i.is_ptr
),
slots as (
  select c.*,
         row_number() over (partition by c.player_id order by md5(c.name_realm || ':' || c.slot)) as slot_pick
    from choices c
   where c.pick_in_slot = 1
)
insert into public.item_preferences (team_id, player_id, item_id, status, slot, season)
select s.team_id, s.player_id, s.item_id, 'bis',
       case s.slot when 'Finger' then 'Finger 1' when 'Trinket' then 'Trinket 1' end,
       public.current_season()
  from slots s
 where s.slot_pick <= 5
on conflict do nothing;
