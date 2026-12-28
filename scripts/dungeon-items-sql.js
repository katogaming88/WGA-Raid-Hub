// dungeon-items-sql.js
// Turns a season's dungeon loot file (scripts/season-items/<season>-dungeons.txt,
// made in game by scripts/wow/WGA_LootDump) into one SQL file that adds those
// items to the catalog as source 'dungeon' (#1166), with the season each is offered
// in. A list from /wgacrafts (same addon) works the same with a "-- source: crafted"
// line under the season line, except that a crafted item belongs to the season's
// expansion (#1335): it is offered in every season of it, so the crafted list
// is loaded once per expansion, not each season. Requires Node 18+.
//
// The game already gives the item id, name, slot and armor or weapon type, and
// a crafted item's profession, so the only lookup is each item's icon (plus
// quality and item level, for the optional "-- min quality" and "-- min item
// level" lines, and whether a crafted item's wearer needs the profession,
// #2222), from Wowhead's tooltip endpoint. An item only its PTR data has is marked is_ptr, and running
// this again once the patch is live clears that. Stats and weapon type come afterwards from fetch-item-stats.js, the
// same follow-up every new item takes.
//
// Why a data file and not a migration: same as fetch-boe-items.js, the seed
// inserts item ids explicitly after migrations run, so sequence-assigned rows
// in a migration would collide on a `supabase db reset`. The file is
// gitignored (data/) and applied by hand at a checkpoint:
//
//   node scripts/dungeon-items-sql.js scripts/season-items/MID2-dungeons.txt
//   psql service=wga-admin -X -v ON_ERROR_STOP=1 -f data/sql/dungeon-items.sql
//
// Safe to run twice, and each season: an item already in the catalog is kept
// and only gets the season, so a dungeon that returns needs no edit. An item
// that clashes with another catalog row on name stops the run and undoes it.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { sqlBool, sqlNumber, sqlString } from './import/lib/sql.js';
import { wowheadTooltip } from './import/lib/wowhead.js';

const ARMOR_TYPES = new Set(['Cloth', 'Leather', 'Mail', 'Plate']);
// Worn slots that always have an armor type; without one the item is cosmetic.
const ARMOR_SLOTS = new Set(['Head', 'Shoulder', 'Chest', 'Wrist', 'Hands', 'Waist', 'Legs', 'Feet']);
const NOT_GEAR = '(no slot: not gear)';

// The gear rows of a dump, one per item id (an item that drops from two bosses
// is one catalog row). Throws on a file with no season line or a bad id, so a
// hand-edit cannot reach the SQL file.
export function parseDungeonLoot(text) {
  const season = text.match(/^-- season: (\S+)/m)?.[1];
  if (!season) throw new Error('No "-- season: CODE" line at the top of the file');
  // A crafted list (from /wgacrafts) says so on a second line; the default is a dungeon list.
  const source = text.match(/^-- source: (\S+)/m)?.[1] ?? 'dungeon';
  if (!['dungeon', 'crafted'].includes(source)) throw new Error(`Unknown source: ${source}`);
  // Optional filters, applied once each item's level and quality are looked up.
  // A crafted list holds leveling gear, cosmetics and PvP sets next to the
  // endgame pieces, and only quality and item level tell them apart.
  const minQuality = text.match(/^-- min quality: (\d+)/m)?.[1];
  const minItemLevel = text.match(/^-- min item level: (\d+)/m)?.[1];

  const items = new Map();
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('--')) continue;
    const [dungeon, boss, id, name, slot, type] = line.split('|').map((s) => s.trim());
    if (!/^\d+$/.test(id ?? '')) throw new Error(`Bad item id in line: ${line}`);
    if (!name || !slot || slot === NOT_GEAR || items.has(Number(id))) continue;
    if (ARMOR_SLOTS.has(slot) && !ARMOR_TYPES.has(type)) continue;
    items.set(Number(id), {
      id: Number(id),
      name,
      slot,
      // Weapons and shields carry their own type here; weapon_subtype is filled
      // by fetch-item-stats.js, so armor_type stays null for them.
      armorType: ARMOR_TYPES.has(type) ? type : null,
      dungeon,
      boss
    });
  }
  return {
    season,
    source,
    minQuality: minQuality ? Number(minQuality) : null,
    minItemLevel: minItemLevel ? Number(minItemLevel) : null,
    items: [...items.values()]
  };
}

// What the tooltip endpoint says about an item: its icon, quality (2 green, 3
// rare, 4 epic), and from the tooltip text its item level and whether it
// "Requires" a profession, linked to that skill's page, to wear (#2222).
export function itemFacts(tooltip) {
  const html = tooltip?.tooltip ?? '';
  const level = html.match(/Item Level (?:<[^>]*>)?(\d+)/) ?? html.match(/ilvl-->(\d+)/);
  return {
    icon: tooltip?.icon ?? null,
    quality: typeof tooltip?.quality === 'number' ? tooltip.quality : null,
    itemLevel: level ? Number(level[1]) : null,
    needsProfession: /Requires <a href="[^"]*\/skill=/.test(html)
  };
}

// Whether an item passes the file's filters. An item whose level or quality
// could not be read never passes a filter that needs it: guessing here would
// put the wrong gear in the catalog.
export function keepsItem(facts, { minQuality, minItemLevel }) {
  if (minQuality != null && !(facts.quality >= minQuality)) return false;
  if (minItemLevel != null && !(facts.itemLevel >= minItemLevel)) return false;
  return true;
}

export function dungeonItemsSql({ season, source = 'dungeon', items }, icons = {}) {
  const crafted = source === 'crafted';
  // The list's first column is the dungeon, or for a crafted list the profession (#2222).
  const origin = (i) =>
    crafted
      ? `null, ${sqlString(i.dungeon)}, ${sqlBool(Boolean(i.needsProfession))}`
      : `${sqlString(i.dungeon)}, null, null`;
  const rows = items.map(
    (i) =>
      `  (${sqlNumber(i.id)}, ${sqlString(i.name)}, ${sqlString(i.slot)}, ${sqlString(i.armorType)}, ${sqlString(icons[i.id])}, ${sqlBool(Boolean(i.isPtr))}, ${origin(i)})`
  );
  const expansion = `(select expansion from public.seasons where code = ${sqlString(season)})`;
  return [
    `-- ${source} items for season ${season} (#1166): ${items.length} rows.`,
    '-- Made by scripts/dungeon-items-sql.js. Items already in the catalog are kept and only get the season.',
    'begin;',
    'create temp table incoming (wow_item_id integer primary key, name text, slot text, armor_type text, icon text, is_ptr boolean, dungeon text, profession text, wear_needs boolean) on commit drop;',
    'insert into incoming values',
    rows.join(',\n') + ';',
    // A unique index on wow_item_id and one on lower(name) both guard the
    // catalog, so a clash on either is skipped here and caught below.
    // A crafted item takes the season's expansion (#1335); a season with none stops the run.
    ...(crafted
      ? [
          'do $$',
          'begin',
          `  if ${expansion} is null then raise exception 'Season ${season} has no expansion set'; end if;`,
          'end $$;'
        ]
      : []),
    'insert into public.items (wow_item_id, name, slot, armor_type, icon, is_ptr, source, expansion, dungeon, crafting_profession, wear_needs_profession)',
    `select wow_item_id, name, slot, armor_type, icon, is_ptr, ${sqlString(source)}, ${crafted ? expansion : 'null'}, dungeon, profession, wear_needs from incoming`,
    'on conflict do nothing;',
    'update public.items i set is_ptr = n.is_ptr from incoming n',
    ' where i.wow_item_id = n.wow_item_id and i.is_ptr <> n.is_ptr;',
    'update public.items i set dungeon = n.dungeon, crafting_profession = n.profession, wear_needs_profession = n.wear_needs from incoming n',
    ` where i.wow_item_id = n.wow_item_id and i.source = ${sqlString(source)};`,
    // Stop, and undo everything, if any listed item is not in the catalog as
    // a dungeon or crafted item: a name clash with another item would
    // otherwise leave it silently unoffered.
    'do $$',
    'declare bad text;',
    'begin',
    "  select string_agg(n.wow_item_id || ' ' || n.name, '; ') into bad from incoming n",
    // The list's own source (#1335): a crafted list naming a dungeon item, or the
    // other way round, would leave it with no season and no expansion.
    `  where not exists (select 1 from public.items i where i.wow_item_id = n.wow_item_id and i.source = ${sqlString(source)});`,
    `  if bad is not null then raise exception 'Not in the catalog as a ${source} item (name clash?): %', bad; end if;`,
    'end $$;',
    // A dungeon item gets the season; a crafted one already has its expansion.
    ...(crafted
      ? []
      : [
          'insert into public.item_seasons (item_id, season)',
          `select i.id, ${sqlString(season)} from incoming n join public.items i on i.wow_item_id = n.wow_item_id`,
          'on conflict do nothing;'
        ]),
    'commit;',
    ''
  ].join('\n');
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/dungeon-items-sql.js scripts/season-items/MID2-dungeons.txt');
    process.exit(1);
  }
  const parsed = parseDungeonLoot(readFileSync(file, 'utf8'));
  console.log(`${parsed.items.length} gear items for ${parsed.season}. Looking up icons and levels...`);

  const icons = {};
  const kept = [];
  const dropped = [];
  const unreadable = [];
  const failed = [];
  for (const item of parsed.items) {
    let facts = { icon: null, quality: null, itemLevel: null };
    try {
      const { data, isPtr } = await wowheadTooltip(item.id);
      if (!data) throw new Error('not on Wowhead');
      facts = itemFacts(data);
      item.isPtr = isPtr;
      item.needsProfession = facts.needsProfession;
    } catch (err) {
      failed.push(`${item.id} ${item.name} (${err.message})`);
    }
    icons[item.id] = facts.icon;
    const filtered = parsed.minQuality != null || parsed.minItemLevel != null;
    if (filtered && (facts.quality == null || facts.itemLevel == null)) unreadable.push(item);
    else if (keepsItem(facts, parsed)) kept.push(item);
    else dropped.push(`${item.name} (quality ${facts.quality}, item level ${facts.itemLevel})`);
    await new Promise((r) => setTimeout(r, 150));
  }
  // A missed lookup would go in with no icon and marked live.
  if (failed.length) {
    console.error(`Wowhead lookup failed for ${failed.length} items, so nothing was written: ${failed.join('; ')}`);
    process.exit(1);
  }
  if (unreadable.length) {
    console.error(
      `Could not read the level or quality of ${unreadable.length} items, so nothing was written: ` +
        unreadable.map((i) => `${i.id} ${i.name}`).join('; ')
    );
    process.exit(1);
  }
  if (dropped.length)
    console.log(`Left out ${dropped.length} below the file's filters, for example: ${dropped.slice(0, 3).join('; ')}`);

  mkdirSync('data/sql', { recursive: true });
  const out = `data/sql/${parsed.source}-items.sql`;
  writeFileSync(out, dungeonItemsSql({ ...parsed, items: kept }, icons), 'utf8');
  console.log(`Wrote ${out} with ${kept.length} items. Next: apply it, then run fetch-item-stats.js for the new ids.`);
}

// Run only when executed directly, so tests can import the module without
// kicking off the Wowhead lookups.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
