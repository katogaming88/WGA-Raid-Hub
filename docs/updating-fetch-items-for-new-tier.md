# Loading a new tier's items

This is now the **sole** source for the web app's item catalog (name/slot/armor-type/boss) -- the GAS "Item Lookup" sheet was retired as a data source in [#391](https://github.com/katogaming88/WGA-Raid-Hub/issues/391). There's no second catalog to keep in sync each tier; whatever lands in `items`/`item_bosses` via this workflow is what the site shows.

## New season: catalog (#1979)

In this order. Each step has its own section below.

1. [The season row](#the-tier-itself-seasons-932): a migration, before anything else names the season.
2. The raids, bosses and Mythic+ pool, in one migration: `season_vault_raids`, `season_raid_bosses`, `raid_zones` and `raid_encounters` (live Warcraft Logs ids only), any dungeon `mplus_dungeons` lacks, and `season_mplus_dungeons`. `*_season_3_raids_and_dungeons.sql` is the model.
3. [Raid loot](#raid-loot-fetch-itemsjs-2003): `fetch-items.js`.
4. [BoEs](#boes-fetch-boe-itemsjs-875): `fetch-boe-items.js`.
5. [Dungeon loot](#m-dungeon-items-wga_lootdump-and-dungeon-items-sqljs-1166): `/wgaloot` and `dungeon-items-sql.js`.
6. [Crafted gear](#crafted-gear): `/wgacrafts`.
7. [Stats](#fetching-secondary-stats-main-stats-and-weapon-subtype-560-609): `fetch-item-stats.js`.

Step 3 also fills the [tier tokens](#tier-set-tokens-tier_token_map-1108), `tier_token_map`.

**Then run the report**:

```
node scripts/season-catalog-report.js MID3
```

It only reads. It lists raid bosses with no items ("Boss 4 (...) has 0 items"), armor slots with no raid item, a missing raid zone, BoE, dungeon, crafted or tier-token set, dungeon bosses with no gear in `scripts/season-items/<SEASON>-dungeons.txt`, and items with no icon or stats. It reads the local stack by default; point `DATABASE_URL` at a read-only connection to check production. A boss named differently in `season_raid_bosses` and `item_bosses` shows as "0 items", so fix the spelling. It exits 1 while any gap is left; a clean run prints "nothing missing."

## Raid loot: `fetch-items.js` (#2003)

The script reads which boss drops which item, and each item's name, slot and armor type, from the game's own Adventure Guide tables on wago.tools, so it works as soon as a raid is on the PTR. Wowhead then supplies each item's icon and stats, from its live site or, for an item only the PTR has, its PTR site. Run on Season 2 it matched the live catalog item for item.

1. Add the season to `SEASONS` at the top of the script; the comment above it says where each value comes from. `wclZoneId` is the raid's **live** Warcraft Logs zone, even while the raid is on the PTR: Warcraft Logs lists both, with different ids, and the PTR one must never reach the database. A mini raid's boss is filed under the main raid's zone.
2. `node scripts/fetch-items.js MID3`. Read the "Left out as not gear" list: mounts, decor, trophies, cosmetic helms and currency belong there, a piece of gear or a tier token does not.
3. Apply `data/sql/raid-items.sql` by hand at a checkpoint:

```
psql service=wga-admin -X -v ON_ERROR_STOP=1 -f data/sql/raid-items.sql
```

It adds the items, their bosses and the [tier tokens' class pieces](#tier-set-tokens-tier_token_map-1108), or updates them when they are already there, so it is safe to run again after a PTR build changes the loot. An item dropped from the raid since the last run is not removed. If a name clashes with another catalog item the whole run is undone.

If Wowhead has no data for the items, the patch is on its other PTR site: change `PTR_ENV` and `PTR_SITE` in `scripts/import/lib/wowhead.js` and the address in `app/src/components/ItemLink.tsx` together.

## BoEs: `fetch-boe-items.js` (#875)

Since #880 the raider form's item field is a list of these rows and nothing typed, so a BoE that is not in the catalog cannot be reported until this has run for its raid. The names file and the data-file apply below are part of a tier's setup, not a nicety.

`fetch-items.js` never sees a raid's Bind-on-Equip drops: the Adventure Guide lists boss loot only, and Wowhead has no trash-drop list to scrape. The BoEs are catalog rows all the same (the found form's picker offers them and `submit_boe_found` links a find to one), so they get their own small route:

1. Add the raid's BoE names to a file under `scripts/boe-names/` (one file per raid, e.g. `midnight-s2.txt`): the raid's `raid_zones.wcl_zone_id` on the first data line, then one name per line as Wowhead spells it. A BoE nobody has found yet is added when it appears. On the PTR they can be read from wago.tools' ItemSparse before anyone finds them: epic gear at the raid's item level that no boss drops and with two random stats (`StatModifier_bonusStat` 24 and 25) instead of fixed ones, as every Season 1 and 2 BoE had from its first test build. Those were two of each armor type, plus a neck in Season 2. The script looks on Wowhead's live site first and then its PTR one, and marks the PTR ones `is_ptr`; run it again once the tier is live to clear that.
2. Run `node scripts/fetch-boe-items.js`. Each name goes through Wowhead's search-suggestion endpoint (`/search/suggestions-template?q=<name>&locale=0`), which returns the item id, icon, armor type and slot in one hit; Wowhead's tooltip endpoint confirms the id. A name that does not come back as exactly one item hit is reported and left out, never guessed.
3. It writes `data/sql/boe-catalog.sql` (gitignored, like every generated SQL here): one transaction that inserts the rows into `items` with `is_boe` set (`on conflict ((lower(name))) do nothing`, so a re-run is a no-op and a name that already exists as a boss drop is reported rather than flagged), then links `boe_items` rows to them by name. (An alias route for misspellings from the Google Form existed until the Form closed; a misspelled row is a manager's Edit now.) Apply it by hand at a checkpoint:

```
psql service=wga-admin -X -v ON_ERROR_STOP=1 -f data/sql/boe-catalog.sql
```

The rows cannot ride in a migration: `seed.sql` inserts `items` ids 1 to 3 explicitly after migrations run, so sequence-assigned rows there would break every `supabase db reset` on the primary key. `buildItemMaps()` in `js/common.js` keeps flagged rows out of every existing map, which is what keeps BoEs out of the BiS grid, the wishlist and the Priority tab.

## M+ dungeon items: `WGA_LootDump` and `dungeon-items-sql.js` (#1166)

The season's M+ pool changes every season, and the older dungeons in it keep their old loot with new item levels. Wowhead's zone and boss pages get both wrong (a boss shared with a raid shows the raid's loot, and a dungeon can be missing a boss), so the list comes from the game's own Adventure Guide instead. Every item here is `items.source = 'dungeon'` and has a row in `item_seasons` for each season it is offered in, so it can be wishlisted and marked received but is never ranked or exported to RCLootCouncil.

1. Edit `DUNGEONS` at the top of `scripts/wow/WGA_LootDump/WGA_LootDump.lua` to the new season's pool (names as the Adventure Guide spells them; Raider.IO lists the pool). Copy the folder into `Interface/AddOns/`. It also works on the PTR, so the list can be ready before the season starts; run it again once the season is live, since PTR loot can change.
2. In game, open the Adventure Guide once, then type `/wgaloot`. It waits for every item name to load, then opens a window: Ctrl+A, Ctrl+C.
3. Save the text as `scripts/season-items/<SEASON>-dungeons.txt`, with a first line `-- season: <SEASON>` (the code from `seasons`, for example `MID3`). Check the "rows" line under each boss against the Adventure Guide: a "no slot" row is a mount, recipe or decor and is skipped.
4. `node scripts/dungeon-items-sql.js scripts/season-items/<SEASON>-dungeons.txt` reads each gear item's icon and writes `data/sql/dungeon-items.sql` (gitignored). It is safe to run twice, and a dungeon that returns from an earlier season needs nothing extra: an item already in the catalog is kept and only gets the new season. If an item clashes with another catalog row on name, the whole run stops and is undone, naming the item.
5. Apply it by hand at a checkpoint, then run the stats step below for the new ids:

```
psql service=wga-admin -X -v ON_ERROR_STOP=1 -f data/sql/dungeon-items.sql
```

The season row must exist first (`item_seasons.season` is a foreign key to `seasons`). A crafted list also needs `seasons.expansion` set on that row, or the run stops (#1335).

### Crafted gear

Crafted armor, weapons and jewelry work the same way, with a second command in the same addon. Crafted gear belongs to the expansion, not a season (#1335): each crafted item names its expansion and is offered in every season of it, so the list is loaded once per expansion. A later season only needs the crafted items that are new in it.

1. In game, open each crafting profession window once (Blacksmithing, Leatherworking, Tailoring, Jewelcrafting, Engineering, Inscription, Enchanting). Each opening notes that profession's recipes filed under the expansion. A character has only two professions, so visit each alt in turn: the notes are saved for the whole account between logins.
2. Type `/wgacrafts`. The window ends with a count per profession, so a profession you skipped, or one that opened empty (a character without that profession's current skill line), is easy to spot. Open the missing one on a character that has it and run `/wgacrafts` again; it keeps what it has already seen until `/wgacrafts reset`.
3. Save the text as `scripts/season-items/<SEASON>-crafted.txt` with these first lines, then run the importer on it as above:

```
-- season: <SEASON>
-- source: crafted
-- min quality: 4
-- min item level: 240
```

   The profession windows also list leveling gear, cosmetic cloaks, fishing hats and the PvP sets. The two `min` lines keep the importer to epic gear at or above the season's crafted item level; raise or lower 240 to the new season's endgame crafted level (the importer prints what it left out, so check that list). The importer reads each item's quality and level from Wowhead, and stops rather than guess if it cannot. It also fills `dungeon` from a dungeon list's first column, and for a crafted list `crafting_profession` from the list's first column and `wear_needs_profession` from the tooltip's "Requires" line, all of which the wishlist shows (#2222).
4. A profession nobody could open (Season 2: Engineering, no character with the Midnight skill) can be filled from Wowhead instead: its skill page (`wowhead.com/skill=202` for Engineering) has a crafted-items list. For the six professions collected in game, that list matched the game item for item in Season 2 (epic quality, item level 240+), so the same filter on it is a safe stand-in. Add those rows by hand in the same format, with a comment saying where they came from.

## Fetching secondary stats, main stats, and weapon subtype (#560, #609)

Raid items get all of this from `fetch-items.js` already; run this for them once the tier is live, since Blizzard lists stats for a few items that Wowhead does not. Once the new tier's rows exist in `items`, run `scripts/fetch-item-stats.js` to backfill `secondary_stats` (which of Crit/Haste/Mastery/Vers the item rolls, used by the Priority tab), `main_stats` (which of Strength/Agility/Intellect the item scales with, used by the Wishlist/BiS-grid Trinket/Weapon/Off Hand filter), and `weapon_subtype` (e.g. 'Sword'/'Staff'/'Shield', used by the same filter's `CLASS_WEAPON_TYPES`/`CLASS_SHIELD_USERS` class-eligibility check, #609) -- all three come from the same Blizzard/Wowhead calls, no extra fetches needed:

1. In the Supabase SQL Editor, run `select wow_item_id from items where wow_item_id is not null` and export the result as `item_ids.csv`.
2. `node scripts/fetch-item-stats.js` -- requires `BLIZZARD_CLIENT_ID`/`BLIZZARD_CLIENT_SECRET` in `.env` (see #559).
3. Paste the generated `item_stats_update.sql` into the Supabase SQL Editor.

**A new tier's items 404 against Blizzard's API for as long as the tier is still PTR-only** -- Blizzard's static item database lags PTR. The script automatically falls back to Wowhead's tooltip API (`PTR_ENV` in `scripts/import/lib/wowhead.js`) for anything Blizzard 404s on. Only an item missing from *both* sources gets logged as not-found and left untouched.

**`main_stats` can hold more than one value** -- this expansion's itemization lets a single item scale with several main stats at once (e.g. a Mail shoulder piece both a Hunter and an Elemental Shaman can use), shown on Wowhead/Blizzard as e.g. "Agility or Intellect". Wowhead marks these with numeric comment codes on the tooltip (`<!--stat73-->` = Agility or Intellect, etc -- see `WOWHEAD_STAT_ID_TO_MAIN_STATS` in the script) rather than plain stat-name text the way secondary stats are marked. Some trinkets (procs/on-use effects) have no raw stat entry at all and only imply their restriction in the Equip:/Use: effect description -- the script falls back to scanning that text for an explicit Strength/Agility/Intellect mention (`extractMainStatsFromEffectText`) when the raw stat list comes back empty, since Blizzard consistently names the exact stat when a proc is genuinely restricted and uses generic/all-three phrasing for universal trinkets.

## `items.is_ptr` (#561 follow-up)

Same PTR gap, client side this time: the Wowhead hover-tooltip widget (`window.whTooltips`, loaded on index.html/officer.html) resolves a bare `wowhead.com/item=<id>` link against live data only, so a still-PTR item's hover tooltip shows empty/wrong stats even once `secondary_stats` has the real data server-side. `itemNameBlockHtml()` (js/common.js) checks `items.is_ptr` and links to `wowhead.com/ptr/item=<id>` instead when true.

`fetch-items.js` and `dungeon-items-sql.js` set it: an item only Wowhead's PTR site has is `is_ptr`. Run both again once the tier is live and apply the files, and the flag clears. Then run `scripts/fetch-item-stats.js` for anything that only had PTR stats.

## Tier set tokens: `tier_token_map` (#1108)

Tier gear drops as a generic per-armor-type token ("Venomwoven Idol"), and each class turns it into its own named piece. `tier_token_map` links the two, one row per class per slot, and each row carries its **season code** (`MID2`). Three things read it:

- the Wishlist and BiS grid, to show a raider their class's piece instead of the token
- the tier-piece counter behind **Sync Roster Tier Counts**, which only looks at the season being generated
- `generate_priority_order()`, which only treats a drop as a tier token for the season it is generating

Seeding a new tier **adds** rows next to the old season's. Never delete or overwrite the previous season's rows: archived seasons still read them, and nothing else records them.

1. `fetch-items.js` writes the pieces and the rows into `data/sql/raid-items.sql` with the raid's loot. Its `tierPieces` for the season is the first and last item id of the class sets: in wago.tools' ItemSparse they are the run of ids with an `ItemSet` and one class in `AllowableClass`. It stops unless all 13 classes have a piece for all five slots and a token for each, and names what is missing. (A new class in the game goes in `CLASSES`.)
2. Check the Priority tab. Until the season the team is generating for has rows, it shows a **"No tier tokens are set up for …"** warning, and **Sync Roster Tier Counts** refuses to run. Those can also appear between the tier launching and the seed being imported; that is expected, and the fix is this section.

A season can also have a drop that is not gear but makes some, as Season 3's Fabled Titan Framework does (`fabled` in the script). Its slot is `Fabled`, which no wishlist offers, so it is never ranked; loot imports and Loot history know it (#1988).

The `season` column has no default on purpose: an insert without it fails instead of filing the new tier under no season.

## The tier itself: `seasons` (#932)

Every season column is a foreign key to `seasons`, one row per raid tier (`code` such as `MID3`, `display_name` such as `Midnight Season 3`, `starts_at`, `ends_at`). The row for a new tier is a migration, and it lands **before any team names the tier**: an officer can only open signups for a tier the row exists for (the Signups tab lists the rows, #934), and the tier everyone is on is the newest row whose start has passed (`current_season()`, and the same rule on the site since #938), so the row is what makes the new tier current: nothing per team names it any more. A BoE find takes the tier current on its date (`current_season()`, #937) and needs no name from the team. The tier-token seed above needs the row too.

**A season can be on file before it has a date (#1717).** An expansion's seasons go in together, undated, as soon as they are announced, so teams can open signups early; an undated season is never current. Dating one later is the migration below, with step 2 an update instead of an insert: `update public.seasons set starts_at = '<launch day>' where code = 'MID3';`. Inserting a row that is already on file fails on its code.

One migration, three statements, in this order:

1. Close the outgoing tier: `update public.seasons set ends_at = '<the day before launch>' where code = 'MID2';`
2. Date the new one: `update public.seasons set starts_at = '<launch day>' where code = 'MID3';` when it is on file undated, or `insert into public.seasons (code, display_name, starts_at, expansion) values ('MID3', 'Midnight Season 3', '<launch day>', 'Midnight');` when it is not. Always set `expansion` on a new season: without it the new app offers no crafted items in that season (#1335). Step 1 comes first either way: a start set while the outgoing tier is still open-ended overlaps it and is refused.
3. Insert its six track floors, the lowest item level of each upgrade track: `insert into public.season_track_floors (season, track, item_level) values ('MID3', 'Myth', <n>), ('MID3', 'Hero', <n>), ...` for Myth, Hero, Champion, Veteran, Adventurer and Explorer (#1267). The gear sync grades gear with no track bonus id (crafted, Timewarped) against the current tier's floors, so a tier without them leaves that gear with no track on every team. `tests/rls/season-track-floors.test.js` goes red on the pull request that adds a tier with fewer than six.

Tiers cannot overlap (`seasons_no_overlap`, inclusive on both ends), so a second open-ended insert before the first update is refused, and so is a start date on or before the outgoing tier's end. The migration can land early with a future date: which tier is current is the newest row whose start has passed, so a future-dated row changes nothing until its day, and every stamp (the sync's, the loot import's, the scores') moves to the new tier on that day with no click from any team.
