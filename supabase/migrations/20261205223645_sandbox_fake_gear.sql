-- #2031: the Sandbox's fake raiders wear gear, some with missing or low
-- enchants and gems.
--
-- The 20 fake raiders #2029 added had no gear, so the Audit page and the gear
-- checks had nothing to show testers. Kat asked for examples of the problems
-- officers look for (2026-12-05). The gear read leaves the realm Sandbox out
-- since #2029, so this gear stays put.
--
-- How it is made:
--   1. Each fake raider's gear is copied from real raiders of the same class
--      on other teams (of the same armor type where no one of the class will
--      do), the same spec first, then the one with the most
--      enchanted pieces. That gives real items, item levels, tracks, bonus ids
--      and crafted pieces. A piece on the fake raider's own wishlist is never
--      copied, so the "equipped BiS is received" trigger doesn't mark it
--      received; that slot comes from the next raider of the class instead.
--      Their tier piece count is then counted from what they wear.
--   2. Every enchant and gem is brought up to the season's best. One that
--      already is stays (a death knight's runeforge counts, as the audit
--      counts it); any other becomes the top-rank enchant real raiders of
--      the class wear most on that slot, and a gem below the top rank becomes
--      the most worn top-rank one. A raider with no epic gem gets one.
--   3. A fixed list of problems goes on named raiders (below); the other
--      six (Ironvow, Verdantwing, Stormfist, Thornclaw, Farshot, Starfall)
--      stay clean.
--
-- Only a fake raider with no gear yet is given any, so a second run changes
-- nothing, and nothing happens where there is no Sandbox team (the local
-- seed, CI). The temporary tables go at the end of the transaction.

-- Real raiders on other teams who wear the same armor type, best source
-- first: the same class, the same spec, then the most enchanted pieces.
-- Another class is only reached for a slot every raider of the class fills
-- with a piece on the fake raider's wishlist (a tier piece, mostly).
create temporary table sandbox_gear_sources on commit drop as
select fake.id as fake_id, fake.team_id, fcs.class, p.id as source_id,
       row_number() over (
         partition by fake.id
         order by (cs.class = fcs.class) desc, (cs.class = fcs.class and cs.spec = fcs.spec) desc,
                  worn.enchanted desc, p.id
       ) as pick
  from public.players fake
  join public.teams t on t.id = fake.team_id and t.slug = 'sandbox'
  join public.classes_specs fcs on fcs.id = fake.class_spec_id
  join public.players p on p.team_id <> fake.team_id and p.archived_at is null
  join public.classes_specs cs
    on cs.id = p.class_spec_id
   and case
                when cs.class in ('Warrior', 'Paladin', 'Death Knight') then 'Plate'
                when cs.class in ('Hunter', 'Shaman', 'Evoker') then 'Mail'
                when cs.class in ('Rogue', 'Monk', 'Druid', 'Demon Hunter') then 'Leather'
                else 'Cloth'
              end = case
                when fcs.class in ('Warrior', 'Paladin', 'Death Knight') then 'Plate'
                when fcs.class in ('Hunter', 'Shaman', 'Evoker') then 'Mail'
                when fcs.class in ('Rogue', 'Monk', 'Druid', 'Demon Hunter') then 'Leather'
                else 'Cloth'
              end
  cross join lateral (
    select count(*) as pieces, count(g.enchantment_id) as enchanted
      from public.player_equipped_gear g where g.player_id = p.id
  ) worn
 where fake.name_realm like '%-Sandbox'
   and fake.archived_at is null
   and worn.pieces > 0
   and not exists (select 1 from public.player_equipped_gear g where g.player_id = fake.id);

create temporary table sandbox_gear_plan on commit drop as
select distinct fake_id, team_id, class from sandbox_gear_sources;

-- 1. The copy. Slots go in groups (both weapons, both rings, both trinkets,
-- else one slot), each from the best source with nothing in that group on
-- the fake raider's wishlist, so no slot is left empty and no pair is split
-- across two people.
with candidate as (
  select s.fake_id, s.team_id, s.pick, g.equipment_slot, g.wow_item_id, g.item_level, g.track,
         g.bonus_list, g.enchantment_id, g.gem_wow_item_ids, g.embellished, g.crafted,
         g.upgrade_rank, g.upgrade_max,
         case
           when g.equipment_slot in ('MAIN_HAND', 'OFF_HAND') then 'WEAPONS'
           when g.equipment_slot like 'FINGER_%' then 'FINGER'
           when g.equipment_slot like 'TRINKET_%' then 'TRINKET'
           else g.equipment_slot
         end as slot_group,
         exists (
           select 1 from public.item_preferences ip
             join public.items i on i.id = ip.item_id
            where ip.player_id = s.fake_id
              and (
                i.wow_item_id = g.wow_item_id
                -- A wishlisted tier token counts its tier pieces too, as the trigger does.
                or exists (
                  select 1 from public.tier_token_map ttm
                    join public.items piece on piece.id = ttm.resolved_item_id
                   where ttm.token_item_id = i.id
                     and ttm.season = public.current_season()
                     and piece.wow_item_id = g.wow_item_id
                )
              )
         ) as wishlisted
    from sandbox_gear_sources s
    join public.player_equipped_gear g on g.player_id = s.source_id
),
chosen as (
  select distinct on (fake_id, slot_group) fake_id, slot_group, pick
    from candidate
   group by fake_id, slot_group, pick
  having not bool_or(wishlisted)
   order by fake_id, slot_group, pick
)
insert into public.player_equipped_gear
  (player_id, team_id, equipment_slot, wow_item_id, item_level, track, bonus_list,
   enchantment_id, gem_wow_item_ids, embellished, crafted, upgrade_rank, upgrade_max)
select c.fake_id, c.team_id, c.equipment_slot, c.wow_item_id, c.item_level, c.track, c.bonus_list,
       c.enchantment_id, c.gem_wow_item_ids, c.embellished, c.crafted, c.upgrade_rank, c.upgrade_max
  from candidate c
  join chosen ch on ch.fake_id = c.fake_id and ch.slot_group = c.slot_group and ch.pick = c.pick
on conflict do nothing;

-- Tier pieces counted from what they now wear, as the priority page counts
-- them: worn items that are this season's tier pieces for the class.
update public.players p
   set tier_pieces_equipped = (
         select count(*) from public.player_equipped_gear g
          where g.player_id = p.id
            and exists (
              select 1 from public.tier_token_map ttm
                join public.items piece on piece.id = ttm.resolved_item_id
               where ttm.season = public.current_season()
                 and ttm.class = plan.class
                 and piece.wow_item_id = g.wow_item_id
            )
       )
  from sandbox_gear_plan plan
 where p.id = plan.fake_id;

-- 2. The season's best everywhere: every slot the season expects enchanted
-- (an off hand only when it already had one, since a shield or held item
-- takes none), then top-rank gems with the first socket of each raider's
-- first socketed piece an epic one.
update public.player_equipped_gear g
   set enchantment_id = coalesce(
         (
           select e.enchantment_id
             from public.season_enchants e
             join public.player_equipped_gear rg on rg.enchantment_id = e.enchantment_id
             join public.players rp on rp.id = rg.player_id and rp.team_id <> plan.team_id
             join public.classes_specs rcs on rcs.id = rp.class_spec_id
             join public.classes_specs fcs on fcs.id = (select fp.class_spec_id from public.players fp where fp.id = plan.fake_id)
            where e.season = public.current_season() and e.top_rank
              and e.slot = case
                           when g.equipment_slot in ('MAIN_HAND', 'OFF_HAND') then 'WEAPON'
                           when g.equipment_slot like 'FINGER_%' then 'FINGER'
                           else g.equipment_slot
                         end
              and rcs.class = fcs.class
            group by e.enchantment_id
            order by count(*) desc, e.enchantment_id
            limit 1
         ),
         (
           select min(e.enchantment_id) from public.season_enchants e
            where e.season = public.current_season() and e.top_rank
              and e.slot = case
                           when g.equipment_slot in ('MAIN_HAND', 'OFF_HAND') then 'WEAPON'
                           when g.equipment_slot like 'FINGER_%' then 'FINGER'
                           else g.equipment_slot
                         end
         )
       )
  from sandbox_gear_plan plan
 where g.player_id = plan.fake_id
   and g.wow_item_id is not null
   and g.equipment_slot in (
     select s.slot from public.season_enchant_slots s where s.season = public.current_season()
   )
   and (g.equipment_slot <> 'OFF_HAND' or g.enchantment_id is not null)
   and coalesce(g.enchantment_id, 0) <> all (
     select e.enchantment_id from public.season_enchants e
      where e.season = public.current_season() and e.top_rank
   )
   -- Death knight runeforges, which the audit counts as the best there is.
   and coalesce(g.enchantment_id, 0) <> all (array[3368, 3370, 3847, 6241, 6242, 6243, 6244, 6245]);

update public.player_equipped_gear g
   set gem_wow_item_ids = array(
         select case
                  when exists (
                    select 1 from public.season_gems sg
                     where sg.season = public.current_season() and sg.top_rank and sg.wow_item_id = x.gem
                  ) then x.gem
                  else coalesce(
                    (
                      select sg.wow_item_id
                        from public.season_gems sg
                        join public.player_equipped_gear rg on sg.wow_item_id = any (rg.gem_wow_item_ids)
                       where sg.season = public.current_season() and sg.top_rank and not sg.epic
                       group by sg.wow_item_id
                       order by count(*) desc, sg.wow_item_id
                       limit 1
                    ),
                    (select min(sg.wow_item_id) from public.season_gems sg
                      where sg.season = public.current_season() and sg.top_rank and not sg.epic)
                  )
                end
           from unnest(g.gem_wow_item_ids) with ordinality as x(gem, ord)
          order by x.ord
       )
  from sandbox_gear_plan plan
 where g.player_id = plan.fake_id
   and cardinality(g.gem_wow_item_ids) > 0;

-- A raider with no epic gem gets one in the first socket of the first
-- socketed piece.
update public.player_equipped_gear g
   set gem_wow_item_ids[1] = (
         select min(sg.wow_item_id) from public.season_gems sg
          where sg.season = public.current_season() and sg.top_rank and sg.epic
       )
  from (
    select distinct on (g2.player_id) g2.id
      from public.player_equipped_gear g2
      join sandbox_gear_plan plan on plan.fake_id = g2.player_id
     where cardinality(g2.gem_wow_item_ids) > 0
       and not exists (
         select 1 from public.player_equipped_gear g3
           join public.season_gems sg
             on sg.wow_item_id = any (g3.gem_wow_item_ids) and sg.season = public.current_season() and sg.epic
          where g3.player_id = g2.player_id
       )
     order by g2.player_id, g2.equipment_slot
  ) first_socket
 where g.id = first_socket.id;

-- 3. The problems. kind: no_enchant, low_enchant (below the top rank),
-- old_enchant (an enchant the season doesn't list), low_gem (every plain
-- gem below the top rank; the epic one stays, so only no_epic misses it), empty_socket (the last socket of the last socketed piece, so
-- the epic gem in the first stays),
-- no_epic (the epic gem swapped for a plain top one). slot '*' is every
-- enchanted slot.
create temporary table sandbox_gear_problems on commit drop as
select p.id as player_id, v.kind, v.slot
  from (values
    ('Mossbrew-Sandbox', 'no_enchant', 'LEGS'),
    ('Mossbrew-Sandbox', 'no_enchant', 'FEET'),
    ('Dawnmend-Sandbox', 'low_enchant', 'CHEST'),
    ('Dawnmend-Sandbox', 'low_enchant', 'FINGER_1'),
    ('Tidewhisper-Sandbox', 'empty_socket', null),
    ('Glimmerleaf-Sandbox', 'low_gem', null),
    ('Ashblade-Sandbox', 'old_enchant', 'MAIN_HAND'),
    ('Rimefang-Sandbox', 'no_enchant', 'MAIN_HAND'),
    ('Rimefang-Sandbox', 'empty_socket', null),
    ('Quietstep-Sandbox', 'no_epic', null),
    ('Brightoath-Sandbox', 'no_enchant', '*'),
    ('Felscar-Sandbox', 'low_enchant', 'CHEST'),
    ('Felscar-Sandbox', 'low_gem', null),
    ('Emberwick-Sandbox', 'no_enchant', 'HEAD'),
    ('Hollowsong-Sandbox', 'low_enchant', 'MAIN_HAND'),
    ('Duskveil-Sandbox', 'no_enchant', 'FINGER_1'),
    ('Duskveil-Sandbox', 'no_enchant', 'FINGER_2'),
    ('Skyrend-Sandbox', 'empty_socket', null),
    ('Skyrend-Sandbox', 'low_gem', null),
    ('Cinderscale-Sandbox', 'old_enchant', 'CHEST')
  ) as v(name_realm, kind, slot)
  join public.players p on p.name_realm = v.name_realm
  join sandbox_gear_plan plan on plan.fake_id = p.id;

update public.player_equipped_gear g
   set enchantment_id = null
  from sandbox_gear_problems pr
 where pr.kind = 'no_enchant' and g.player_id = pr.player_id
   and g.enchantment_id is not null
   and (pr.slot = '*' or g.equipment_slot = pr.slot);

update public.player_equipped_gear g
   set enchantment_id = coalesce(
         (
           select min(low.enchantment_id)
             from public.season_enchants top
             join public.season_enchants low
               on low.season = top.season and low.name = top.name and not low.top_rank
            where top.season = public.current_season() and top.enchantment_id = g.enchantment_id
         ),
         (
           select min(e.enchantment_id) from public.season_enchants e
            where e.season = public.current_season() and not e.top_rank
              and e.slot = case
                           when g.equipment_slot in ('MAIN_HAND', 'OFF_HAND') then 'WEAPON'
                           when g.equipment_slot like 'FINGER_%' then 'FINGER'
                           else g.equipment_slot
                         end
         ),
         g.enchantment_id
       )
  from sandbox_gear_problems pr
 where pr.kind = 'low_enchant' and g.player_id = pr.player_id
   and g.equipment_slot = pr.slot and g.enchantment_id is not null;

-- An enchant from an old expansion: 7364 on a chest and 6643 on a weapon,
-- real older enchants no season lists (6643 is not a death knight runeforge,
-- which the audit counts as current).
update public.player_equipped_gear g
   set enchantment_id = case when g.equipment_slot = 'CHEST' then 7364 else 6643 end
  from sandbox_gear_problems pr
 where pr.kind = 'old_enchant' and g.player_id = pr.player_id
   and g.equipment_slot = pr.slot and g.enchantment_id is not null;

update public.player_equipped_gear g
   set gem_wow_item_ids = array(
         select case
                  when exists (
                    select 1 from public.season_gems sg
                     where sg.season = public.current_season() and sg.epic and sg.wow_item_id = x.gem
                  ) then x.gem
                  else (select min(sg.wow_item_id) from public.season_gems sg
                         where sg.season = public.current_season() and not sg.top_rank and not sg.epic)
                end
           from unnest(g.gem_wow_item_ids) with ordinality as x(gem, ord)
          order by x.ord
       )
  from sandbox_gear_problems pr
 where pr.kind = 'low_gem' and g.player_id = pr.player_id
   and cardinality(g.gem_wow_item_ids) > 0;

update public.player_equipped_gear g
   set gem_wow_item_ids = array(
         select case
                  when exists (
                    select 1 from public.season_gems sg
                     where sg.season = public.current_season() and sg.epic and sg.wow_item_id = x.gem
                  )
                  then (select min(sg.wow_item_id) from public.season_gems sg
                         where sg.season = public.current_season() and sg.top_rank and not sg.epic)
                  else x.gem
                end
           from unnest(g.gem_wow_item_ids) with ordinality as x(gem, ord)
          order by x.ord
       )
  from sandbox_gear_problems pr
 where pr.kind = 'no_epic' and g.player_id = pr.player_id
   and cardinality(g.gem_wow_item_ids) > 0;

update public.player_equipped_gear g
   set gem_wow_item_ids[cardinality(g.gem_wow_item_ids)] = null
  from (
    select distinct on (g2.player_id) g2.id
      from public.player_equipped_gear g2
      join sandbox_gear_problems pr on pr.player_id = g2.player_id and pr.kind = 'empty_socket'
     where cardinality(g2.gem_wow_item_ids) > 0
     order by g2.player_id, g2.equipment_slot desc
  ) last_socket
 where g.id = last_socket.id;
