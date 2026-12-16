-- #2003: Midnight Season 3's raids, bosses and Mythic+ dungeons, read from the
-- 12.2 PTR's own tables (wago.tools, build 12.2.0.71509). Names and order are
-- fixed once a raid is on the PTR. The season stays undated, so none of this is
-- the current season's yet.
--
-- 1. season_vault_raids, season_raid_bosses: by the Adventure Guide's ids.
-- 2. mplus_dungeons: Thraegar's Stand, the pool's only new dungeon, and
--    season_mplus_dungeons: the eight in the pool.
-- 3. raid_zones, raid_encounters: by Warcraft Logs' LIVE ids. 59 is The
--    Worldcore live; its PTR zone (60) and PTR boss ids (these plus 50000)
--    never go in, since boss order, lineups, kills and sims are keyed on them.
--    The Gearhold is a mini raid, and Warcraft Logs files its boss under the
--    main raid's zone, as it did Nymrissa Wavecaller's (zone 53).

insert into public.season_vault_raids (season, instance_id, name) values
  ('MID3', 1327, 'The Worldcore'),
  ('MID3', 1328, 'The Gearhold');

insert into public.season_raid_bosses (season, instance_id, encounter_id, name, sort_order) values
  ('MID3', 1327, 2902, 'Azhemoth', 1),
  ('MID3', 1327, 2903, 'Keth''rezar, Oblivion''s Grasp', 2),
  ('MID3', 1327, 2904, 'Forgewatcher Eccutus', 3),
  ('MID3', 1327, 2905, 'Vixilath', 4),
  ('MID3', 1327, 2907, 'Gemellus Prime', 5),
  ('MID3', 1327, 2906, 'The Oracle', 6),
  ('MID3', 1327, 2908, 'Echo of Archaedas', 7),
  ('MID3', 1327, 2909, 'Xal''atath', 8),
  ('MID3', 1328, 2910, 'Noctinaxx', 9);

insert into public.mplus_dungeons (dungeon_id, name) values (593, 'Thraegar''s Stand');

-- Iron Docks, The Underrot, Sanguine Depths, Uldaman: Legacy of Tyr, The
-- Stonecore, Magisters' Terrace, Maisara Caverns, Thraegar's Stand.
insert into public.season_mplus_dungeons (season, dungeon_id)
select 'MID3', unnest(array[169, 251, 380, 403, 541, 558, 560, 593]);

with zone as (
  insert into public.raid_zones (wcl_zone_id, name, season) values (59, 'The Worldcore', 'MID3') returning id
)
insert into public.raid_encounters (zone_id, wcl_encounter_id, name, sort_index)
select zone.id, b.wcl_encounter_id, b.name, b.sort_index
from zone, (values
  (3540, 'Azhemoth', 0),
  (3541, 'Keth''rezar, Oblivion''s Grasp', 1),
  (3542, 'Forgewatcher Eccutus', 2),
  (3543, 'Vixilath', 3),
  (3545, 'Gemellus Prime', 4),
  (3544, 'The Oracle', 5),
  (3546, 'Echo of Archaedas', 6),
  (3547, 'Xal''atath', 7),
  (3549, 'Noctinaxx', 8)
) as b (wcl_encounter_id, name, sort_index);
