-- #2222: where an item comes from: the dungeon an M+ item drops in, the
-- profession that makes a crafted one, and whether its wearer needs that
-- profession too.
--
-- A raider's wishlist tags an item "Crafted" and says no more. Most crafted
-- gear can be worn by anyone, but some only by someone with the profession:
-- Aetherlume Eye Wrap says "Requires Midnight Engineering (1)", so a raider
-- without Engineering could mark a piece they can never equip. An M+ item said
-- only "M+", not which dungeon to run for it (Kat, 2026-12-28).
--
--   dungeon                 the dungeon an M+ item drops in, as the Adventure
--                           Guide lists it (scripts/season-items/*-dungeons.txt).
--   crafting_profession     the profession, as the crafted list names it
--                           (scripts/season-items/MID2-crafted.txt).
--   wear_needs_profession   whether the item's Wowhead tooltip requires it to
--                           equip.
--
-- All are null until read, and always null on an item of another source.
-- scripts/dungeon-items-sql.js fills them for a new list; the updates below fill
-- the 97 crafted and 413 dungeon items already in the catalog on 2026-12-28.
-- They do nothing where the catalog is empty (a local reset). items already
-- grants its own access, and no existing column changes.

alter table public.items add column dungeon text;
alter table public.items add column crafting_profession text;
alter table public.items add column wear_needs_profession boolean;

alter table public.items
  add constraint items_profession_crafted_only
  check (
    (crafting_profession is null) = (wear_needs_profession is null)
    and (crafting_profession is null or source = 'crafted')
  );

alter table public.items
  add constraint items_dungeon_source_only check (dungeon is null or source = 'dungeon');

comment on column public.items.dungeon is
  'Dungeon items only (#2222): the dungeon it drops in, such as Iron Docks. Null until read.';
comment on column public.items.crafting_profession is
  'Crafted items only (#2222): the profession that makes it, such as Engineering. Null until read.';
comment on column public.items.wear_needs_profession is
  'Crafted items only (#2222): whether the wearer needs crafting_profession to equip it, from the item''s Wowhead tooltip. Null exactly when crafting_profession is.';

update public.items i
   set crafting_profession = c.profession,
       wear_needs_profession = i.wow_item_id in (244743, 244744, 244745, 244746)
  from (values
  ('Blacksmithing', array[
    237828, 237829, 237830, 237831, 237832, 237833, 237834, 237835, 237836, 237837,
    237838, 237839, 237840, 237841, 237842, 237843, 237844, 237845, 237846, 237847,
    237848, 237849, 237850, 244463, 244472, 244679
  ]),
  ('Enchanting', array[
    244179
  ]),
  ('Engineering', array[
    244743, 244744, 244745, 244746, 244747, 244748, 244749, 244750, 244771, 244772,
    244773, 244774, 268477
  ]),
  ('Inscription', array[
    245769, 245770, 245771, 246304, 246305, 246306, 246307, 265337
  ]),
  ('Jewelcrafting', array[
    240949, 240950, 241139, 241140, 251073, 251513
  ]),
  ('Leatherworking', array[
    244569, 244570, 244571, 244572, 244573, 244574, 244575, 244576, 244577, 244578,
    244579, 244580, 244581, 244582, 244583, 244584, 244601, 244602, 244605, 244606,
    244609, 244610, 244611, 244612, 244613, 244614
  ]),
  ('Tailoring', array[
    239648, 239649, 239650, 239651, 239652, 239653, 239654, 239655, 239656, 239657,
    239658, 239659, 239660, 239661, 239662, 239663, 239664
  ])
  ) as c(profession, ids)
 where i.wow_item_id = any (c.ids)
   and i.source = 'crafted';

update public.items i
   set dungeon = d.dungeon
  from (values
  ('Altar of Fangs', array[
    273773, 273774, 273775, 273776, 273777, 273778, 273779, 273780, 273781, 273782,
    273783, 273784, 273785, 273786, 273787, 273789, 273791, 273792, 273793, 273794,
    273795, 273796, 273797, 275070
  ]),
  ('Den of Nalorakk', array[
    250229, 250244, 250248, 251143, 251144, 251145, 251146, 251147, 251148, 251149,
    251150, 251151, 251152, 251153, 251154, 251155, 251156, 251158, 251159, 251160,
    251173, 251214, 271681
  ]),
  ('Iron Docks', array[
    109997, 110002, 110017, 110055, 110056, 110057, 110058, 110059, 110060, 286689,
    286690, 286691, 286692, 286694, 286695, 286696, 286697, 286698, 286699, 286701,
    286702, 286703, 286704, 286706
  ]),
  ('Kings'' Rest', array[
    159136, 159137, 159234, 159243, 159288, 159300, 159301, 159304, 159312, 159313,
    159369, 159371, 159409, 159412, 159413, 159418, 159459, 159617, 159618, 159642,
    159643, 159644, 159645, 159667, 160213, 160216, 239045, 239046, 239047, 239048,
    239049, 239050, 239051, 273649
  ]),
  ('Magisters'' Terrace', array[
    250242, 250246, 250257, 251100, 251101, 251102, 251103, 251104, 251105, 251106,
    251107, 251108, 251109, 251110, 251111, 251112, 251113, 251114, 251115, 251117,
    251118, 251119, 251120, 251121, 251122, 260312
  ]),
  ('Maisara Caverns', array[
    250223, 250258, 251161, 251162, 251163, 251164, 251166, 251167, 251168, 251169,
    251170, 251171, 251172, 251174, 251175, 251176, 251177, 251178, 251179, 263193,
    287548
  ]),
  ('Murder Row', array[
    250215, 250228, 250243, 250255, 251123, 251124, 251125, 251126, 251127, 251128,
    251129, 251130, 251131, 251132, 251133, 251134, 251135, 251136, 251137, 251138,
    251139, 251140, 251141, 251142, 258045, 271680
  ]),
  ('Ruby Life Pools', array[
    193691, 193728, 193748, 193750, 193751, 193752, 193753, 193754, 193755, 193756,
    193757, 193758, 193759, 193761, 193762, 193763, 193764, 193765, 193766, 193767
  ]),
  ('Sanguine Depths', array[
    178835, 178836, 178837, 178838, 178839, 178840, 178841, 178842, 178843, 178844,
    178845, 178846, 178847, 178848, 178849, 178850, 178851, 178852, 178853, 178854,
    178855, 178856, 178858, 178859, 178860, 178861, 178862
  ]),
  ('Temple of Sethraliss', array[
    158366, 158367, 158368, 158369, 158370, 158373, 158374, 158714, 159247, 159255,
    159259, 159263, 159317, 159327, 159329, 159337, 159375, 159380, 159388, 159425,
    159435, 159442, 159636, 159637, 159664, 162544, 239031, 239032, 239033, 239034,
    239035, 239036, 239037
  ]),
  ('The Blinding Vale', array[
    250214, 250238, 250254, 250259, 251165, 251180, 251181, 251182, 251183, 251184,
    251185, 251186, 251187, 251188, 251189, 251190, 251191, 251192, 251193, 251194,
    251195, 251196, 251197, 251198, 251199, 251200
  ]),
  ('The Stonecore', array[
    133206, 133207, 133208, 133209, 133211, 133212, 133213, 133214, 133215, 133216,
    133217, 133218, 133219, 133220, 133221, 133223, 133225, 133226, 133227, 133228,
    133356, 133364, 133365, 133366, 133375, 286679, 287547
  ]),
  ('The Underrot', array[
    159253, 159269, 159270, 159275, 159292, 159324, 159325, 159338, 159344, 159382,
    159384, 159396, 159402, 159410, 159433, 159436, 159443, 159463, 159624, 159625,
    159626, 159652, 159653, 159654, 159655, 159665, 286680, 286681, 286682, 286683,
    286684, 286685, 286686, 286687, 286722
  ]),
  ('Thraegar''s Stand', array[
    281643, 281647, 281654, 281656, 281658, 284337, 284338, 284339, 284340, 284341,
    284342, 284343, 284344, 284345, 284346, 284347, 284348, 284349, 284350, 284351,
    284352
  ]),
  ('Uldaman: Legacy of Tyr', array[
    193668, 193791, 193792, 193794, 193795, 193796, 193797, 193799, 193800, 193801,
    193802, 193803, 193804, 193806, 193807, 193808, 193809, 193810, 193811, 193813,
    193814, 193818, 212756, 287549
  ]),
  ('Voidscar Arena', array[
    250224, 250225, 250245, 251218, 251219, 251220, 251221, 251222, 251223, 251224,
    251225, 251226, 251227, 251228, 251229, 251230, 251231, 251232, 251233, 251234,
    251235, 252258
  ])
  ) as d(dungeon, ids)
 where i.wow_item_id = any (d.ids)
   and i.source = 'dungeon';
