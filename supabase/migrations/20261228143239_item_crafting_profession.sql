-- #2222: which profession makes a crafted item, and whether its wearer needs
-- that profession too.
--
-- A raider's wishlist tags an item "Crafted" and says no more. Most crafted
-- gear can be worn by anyone, but some only by someone with the profession:
-- Aetherlume Eye Wrap says "Requires Midnight Engineering (1)", so a raider
-- without Engineering could mark a piece they can never equip.
--
--   crafting_profession     the profession, as the crafted list names it
--                           (scripts/season-items/MID2-crafted.txt).
--   wear_needs_profession   whether the item's Wowhead tooltip requires it to
--                           equip.
--
-- Both are null until read, and always null on an item that is not crafted.
-- scripts/dungeon-items-sql.js fills them for a new crafted list; the update
-- below fills the 97 Midnight items already in the catalog, read 2026-12-28.
-- It does nothing where the catalog is empty (a local reset). items already
-- grants its own access, and no existing column changes.

alter table public.items add column crafting_profession text;
alter table public.items add column wear_needs_profession boolean;

alter table public.items
  add constraint items_profession_crafted_only
  check (
    (crafting_profession is null) = (wear_needs_profession is null)
    and (crafting_profession is null or source = 'crafted')
  );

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
