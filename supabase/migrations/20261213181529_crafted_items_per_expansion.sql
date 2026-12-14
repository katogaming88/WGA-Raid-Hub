-- #1335: crafted items belong to the expansion, not a season.
--
-- #1166 linked crafted items to a season in item_seasons, the way it links
-- M+ dungeon items. Crafted gear stays the same for the whole expansion, so
-- that list would be re-loaded and re-linked every season. A crafted item now
-- names its expansion, each season names its own, and a crafted item is in
-- season for every season of its expansion. item_seasons keeps the dungeon
-- items, which do change each season.

-- The expansion a season belongs to. Null for a season made only by a test;
-- the migration that adds a real season sets it.
alter table public.seasons add column expansion text;

comment on column public.seasons.expansion is
  'The expansion the season belongs to (#1335), such as Midnight. A crafted item is offered in every season of its expansion.';

update public.seasons set expansion = 'Midnight' where code in ('MID1', 'MID2', 'MID3');

-- The expansion a crafted item belongs to; only crafted items have one.
alter table public.items add column expansion text;

comment on column public.items.expansion is
  'Crafted items only (#1335): the expansion it belongs to, so it is offered in every season of that expansion. Dungeon items are linked per season in item_seasons.';

-- Every crafted item is linked to one season on production (MID2, 97 items);
-- it takes that season's expansion.
update public.items i
   set expansion = s.expansion
  from public.item_seasons x
  join public.seasons s on s.code = x.season
 where x.item_id = i.id
   and i.source = 'crafted';

delete from public.item_seasons x
 using public.items i
 where i.id = x.item_id
   and i.source = 'crafted';

-- Every crafted item has an expansion and nothing else does (production has
-- no crafted item without a season link).
alter table public.items
  add constraint items_expansion_crafted_only
  check ((source = 'crafted') = (expansion is not null));
