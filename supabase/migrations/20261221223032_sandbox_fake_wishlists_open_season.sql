-- #2263: the Sandbox's fake raiders get a full wishlist for the season the
-- Sandbox has open, so the priority tools can be tested on it.
--
-- #2029 gave the 20 fake raiders five BiS picks each, for the live season
-- (MID2). The Sandbox has the next season open for wishlists (MID3), so on
-- its Priority page the fake raiders had no wishlist at all, and the items on
-- the Unmanaged tab had one BiS mark between them at best. Build every order
-- (#2231) and the tank and healer lines had nothing to work on. Kat asked
-- for filled-out wishlists on 2026-12-21.
--
-- Each fake raider gets, for every season the Sandbox has open for wishlists
-- where they have no pick yet (a raider who has one is left alone):
--   - BiS: a pick in every slot they can use from that season's raid -
--     armor of their own type, neck, cloak, two rings, two trinkets, a
--     weapon their class can wield, and an off-hand when the weapon is
--     one-handed. In four of the five tier slots (head, shoulder, chest,
--     hands, legs) the pick is the tier token for their class, in the fifth
--     a plain piece.
--   - Sidegrade on the second choice in a slot, Pass on the third, so the
--     wishlist page reads like a real raider's.
-- Picks are only items their main stat takes; an item is picked by a hash
-- of name and item, so every run gives the same result. PTR items count:
-- the next season's items are all still marked PTR.
--
-- Priority lists are not saved for any of it: the new picks show on
-- Priority > Unmanaged for Build every order to fill in. Only the fake
-- raiders on We Go Again's Sandbox (team keys repeat across guilds); the
-- real testers and Katorri's own wishlists are untouched, and so is every
-- earlier season. Nothing is added where there is none (the local seed, CI),
-- and a second run adds nothing: those raiders now have a pick that season,
-- and on conflict with no target covers the unique key.

create temporary table sandbox_wish_people as
select p.id as player_id, p.team_id, p.name_realm, cs.class, cs.spec, cs.role,
       ts.season_code as season,
       case
         when cs.class in ('Warrior', 'Paladin', 'Death Knight') then 'Plate'
         when cs.class in ('Hunter', 'Shaman', 'Evoker') then 'Mail'
         when cs.class in ('Rogue', 'Monk', 'Druid', 'Demon Hunter') then 'Leather'
         else 'Cloth'
       end as armor_type,
       case
         when cs.role = 'Heal' then 'INTELLECT'
         when cs.class in ('Mage', 'Priest', 'Warlock', 'Evoker') then 'INTELLECT'
         when cs.class in ('Warrior', 'Death Knight') or cs.spec in ('Protection', 'Retribution') then 'STRENGTH'
         when cs.class in ('Rogue', 'Hunter', 'Demon Hunter')
              or cs.spec in ('Feral', 'Guardian', 'Brewmaster', 'Windwalker', 'Enhancement') then 'AGILITY'
         else 'INTELLECT'
       end as stat
  from public.players p
  join public.teams t on t.id = p.team_id and t.slug = 'sandbox'
  join public.guilds g on g.id = t.guild_id and g.url_key = 'wga'
  join public.team_seasons ts on ts.team_id = t.id and ts.wishlist_open
  join public.classes_specs cs on cs.id = p.class_spec_id
 where p.name_realm like '%-Sandbox'
   and p.archived_at is null
   and not exists (
     select 1 from public.item_preferences ip
      where ip.player_id = p.id and ip.season = ts.season_code
   );

-- The weapon types each class can wield, by handedness (the wishlist page's
-- own list, app/src/profile/wishlist.ts).
create temporary table sandbox_wish_weapons (class text, slot text, subtypes text[]);
insert into sandbox_wish_weapons values
  ('Death Knight', 'One-Hand', array['Axe', 'Mace', 'Sword']),
  ('Death Knight', 'Two-Hand', array['Axe', 'Mace', 'Sword', 'Polearm']),
  ('Demon Hunter', 'One-Hand', array['Axe', 'Sword', 'Dagger', 'Fist Weapon', 'Warglaive']),
  ('Druid', 'One-Hand', array['Mace', 'Dagger', 'Fist Weapon']),
  ('Druid', 'Two-Hand', array['Mace', 'Staff', 'Polearm']),
  ('Evoker', 'One-Hand', array['Axe', 'Mace', 'Sword', 'Dagger', 'Fist Weapon']),
  ('Evoker', 'Two-Hand', array['Axe', 'Mace', 'Sword', 'Staff']),
  ('Hunter', 'One-Hand', array['Axe', 'Sword', 'Fist Weapon']),
  ('Hunter', 'Two-Hand', array['Axe', 'Sword', 'Polearm']),
  ('Hunter', 'Ranged', array['Bow', 'Gun', 'Crossbow']),
  ('Mage', 'One-Hand', array['Sword', 'Dagger', 'Wand']),
  ('Mage', 'Two-Hand', array['Staff']),
  ('Monk', 'One-Hand', array['Axe', 'Mace', 'Sword', 'Fist Weapon']),
  ('Monk', 'Two-Hand', array['Staff', 'Polearm']),
  ('Paladin', 'One-Hand', array['Axe', 'Mace', 'Sword']),
  ('Paladin', 'Two-Hand', array['Axe', 'Mace', 'Sword', 'Polearm']),
  ('Priest', 'One-Hand', array['Mace', 'Dagger', 'Wand']),
  ('Priest', 'Two-Hand', array['Staff']),
  ('Rogue', 'One-Hand', array['Axe', 'Sword', 'Dagger', 'Fist Weapon']),
  ('Shaman', 'One-Hand', array['Axe', 'Mace', 'Dagger', 'Fist Weapon']),
  ('Shaman', 'Two-Hand', array['Staff']),
  ('Warlock', 'One-Hand', array['Sword', 'Dagger', 'Wand']),
  ('Warlock', 'Two-Hand', array['Staff']),
  ('Warrior', 'One-Hand', array['Axe', 'Mace', 'Sword', 'Dagger', 'Fist Weapon']),
  ('Warrior', 'Two-Hand', array['Axe', 'Mace', 'Sword', 'Polearm', 'Staff']);

-- What each raider could wish for in that season's raid, grouped by the
-- wishlist slot it competes in, best choice first: a tier token for their
-- class comes first in four of the five tier slots, then the hash.
create temporary table sandbox_wish_picks as
select c.*,
       row_number() over (
         partition by c.player_id, c.grp
         order by case when c.is_token and c.use_tier then 0 else 1 end,
                  md5(c.name_realm || ':' || c.item_id)
       ) as pick
  from (
    select pp.player_id, pp.team_id, pp.name_realm, pp.season, pp.class, i.id as item_id, i.slot as item_slot,
           case when i.slot in ('One-Hand', 'Two-Hand', 'Ranged') then 'Weapon'
                when i.slot in ('Held In Off-hand', 'Off Hand') then 'Off Hand'
                else i.slot end as grp,
           exists (select 1 from public.tier_token_map m where m.token_item_id = i.id and m.season = pp.season) as is_token,
           get_byte(decode(md5(pp.name_realm || ':tier:' || i.slot), 'hex'), 0) % 5 <> 0 as use_tier
      from sandbox_wish_people pp
      join public.raid_zones z on z.season = pp.season
      join public.items i on i.wcl_zone_id = z.wcl_zone_id
     where i.source = 'raid'
       and not i.is_placeholder
       and (coalesce(jsonb_array_length(i.main_stats), 0) = 0 or i.main_stats @> jsonb_build_array(pp.stat))
       -- A tier token is only for the classes it maps.
       and (not exists (select 1 from public.tier_token_map m where m.token_item_id = i.id and m.season = pp.season)
            or exists (select 1 from public.tier_token_map m
                        where m.token_item_id = i.id and m.season = pp.season and m.class = pp.class))
       and (
         (i.slot in ('Head', 'Shoulder', 'Chest', 'Hands', 'Legs', 'Waist', 'Wrist', 'Feet')
            and i.armor_type = pp.armor_type)
         or i.slot in ('Neck', 'Back', 'Finger', 'Trinket')
         or (i.slot in ('One-Hand', 'Two-Hand', 'Ranged') and exists (
               select 1 from sandbox_wish_weapons w
                where w.class = pp.class and w.slot = i.slot and i.weapon_subtype = any (w.subtypes)))
         or i.slot = 'Held In Off-hand'
         or (i.slot = 'Off Hand' and pp.class in ('Warrior', 'Paladin', 'Shaman') and pp.role in ('Tank', 'Heal'))
       )
  ) c;

insert into public.item_preferences (team_id, player_id, item_id, status, slot, season)
select k.team_id, k.player_id, k.item_id, k.status, k.slot, k.season
  from (
    select s.*,
           case
             -- Rings and trinkets: the first two are the two slots; a third
             -- trinket is a sidegrade.
             when s.grp in ('Finger', 'Trinket') then
               case when s.pick <= 2 then 'bis' when s.grp = 'Trinket' and s.pick = 3 then 'ok' end
             else case s.pick when 1 then 'bis' when 2 then 'ok' when 3 then 'pass' end
           end as status,
           case
             when s.grp = 'Finger' then 'Finger ' || s.pick
             when s.grp = 'Trinket' then 'Trinket ' || case when s.pick = 2 then 2 else 1 end
             when s.grp in ('Weapon', 'Off Hand') then s.grp
           end as slot
      from sandbox_wish_picks s
  ) k
 where k.status is not null
   -- An off-hand goes with a one-handed weapon only.
   and (k.grp <> 'Off Hand' or exists (
         select 1 from sandbox_wish_picks w
          where w.player_id = k.player_id and w.grp = 'Weapon' and w.pick = 1 and w.item_slot = 'One-Hand'))
on conflict do nothing;

drop table sandbox_wish_picks, sandbox_wish_weapons, sandbox_wish_people;
