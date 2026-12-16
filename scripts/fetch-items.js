// fetch-items.js
// A season's raid loot, ready for the catalog (#2003): reads which boss drops
// which item, and each item's name, slot and armor type, from the game's own
// journal tables (wago.tools), then each item's icon and stats from Wowhead.
// It also adds each class's tier pieces, and which token becomes which piece
// (tier_token_map, #1988).
// Requires Node 18+ (uses native fetch). No external dependencies.
//
//   node scripts/fetch-items.js MID3
//   psql service=wga-admin -X -v ON_ERROR_STOP=1 -f data/sql/raid-items.sql
//
// The SQL file adds or updates `items` and replaces those items' `item_bosses`
// rows, so it is safe to run again, and running it on launch day is what turns
// PTR rows live: an item Wowhead's live site knows stops being is_ptr. It is a
// data file and not a migration for the reason in fetch-boe-items.js.

import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { sqlBool, sqlJsonb, sqlNumber, sqlString } from './import/lib/sql.js';
import { wowheadTooltip } from './import/lib/wowhead.js';
import { statsFromTooltip } from './fetch-item-stats.js';

// ---------------------------------------------------------------------------
// ADD ONE ENTRY PER SEASON
// build: the newest build with the raid (wago.tools/api/builds/latest; the 12.2
//   PTR was `wowxptr`).
// instances: the raids' JournalInstance ids, the same ones season_vault_raids has.
// wclZoneId: the raid's LIVE Warcraft Logs zone, even during the PTR, whose own
//   zone id must never reach the database (#2004). A mini raid's boss is filed
//   under the main raid's zone.
// tokenSlots: a tier token's noun -> slot, from its Wowhead page ("Create a
//   soulbound set hand item"). curio: the any-slot token's name.
// tierPieces: the first and last item id of the season's class sets, which sit
//   together in ItemSparse (ItemSet set, AllowableClass one class).
// fabled: the name of a group-loot drop that makes a Fabled item at the Catalyst.
//   Its slot is 'Fabled', which no wishlist offers, so it is never ranked; it is
//   in the catalog for loot imports and history (#1988).
// mythTop: the bosses whose Mythic loot drops at the 9/6 step (#2086): on Wowhead
//   it shows a higher item level than the other bosses' and no upgrade level.
const SEASONS = {
  MID2: {
    build: '12.1.7.71423',
    instances: [1320, 1317, 1324],
    wclZoneId: 53,
    tokenSlots: { Effigy: 'Head', Icon: 'Chest', Idol: 'Hands', Relic: 'Legs', Remnant: 'Shoulder' },
    curio: 'Slumbering Coil Curio',
    tierPieces: [271451, 271567],
    mythTop: ["Ula'tek", 'The Coiled Altar']
  },
  MID3: {
    build: '12.2.0.71509',
    instances: [1327, 1328],
    wclZoneId: 59,
    tokenSlots: {
      Matrix: 'Head',
      Schematic: 'Chest',
      Framework: 'Hands',
      Configuration: 'Legs',
      Blueprint: 'Shoulder'
    },
    curio: 'Aberrant Titan Curio',
    tierPieces: [281752, 281868],
    fabled: 'Fabled Titan Framework',
    mythTop: ['Echo of Archaedas', "Xal'atath"]
  }
};
// ---------------------------------------------------------------------------

// A token's armor type is in its name ("Orderwoven Matrix"), every tier so far.
const TOKEN_ARMOR = { cast: 'Mail', cured: 'Leather', forged: 'Plate', woven: 'Cloth' };

const ARMOR_SUBCLASS = { 1: 'Cloth', 2: 'Leather', 3: 'Mail', 4: 'Plate' };

// AllowableClass is one bit per class, Warrior the first.
const CLASSES = [
  'Warrior',
  'Paladin',
  'Hunter',
  'Rogue',
  'Priest',
  'Death Knight',
  'Shaman',
  'Mage',
  'Warlock',
  'Monk',
  'Druid',
  'Demon Hunter',
  'Evoker'
];

// Blizzard's InventoryType -> the words items.slot holds. 0 is not equippable:
// a tier token, or a mount, decor or currency that is left out.
const INVTYPE_SLOT = {
  1: 'Head',
  2: 'Neck',
  3: 'Shoulder',
  5: 'Chest',
  6: 'Waist',
  7: 'Legs',
  8: 'Feet',
  9: 'Wrist',
  10: 'Hands',
  11: 'Finger',
  12: 'Trinket',
  13: 'One-Hand',
  14: 'Off Hand',
  15: 'Ranged',
  16: 'Back',
  17: 'Two-Hand',
  20: 'Chest',
  21: 'One-Hand',
  22: 'Off Hand',
  23: 'Held In Off-hand',
  26: 'Ranged'
};

// A row of the CSVs wago.tools serves: quoted fields may hold commas, doubled
// quotes and line breaks.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[i++];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(field), (field = ''));
    else if (c === '\n') (row.push(field), rows.push(row), (row = []), (field = ''));
    else if (c !== '\r') field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// The catalog rows of a season's raids, and what was left out as not gear.
// tables: the parsed JournalEncounter, JournalEncounterItem, ItemSparse and Item.
export function raidItems(season, tables) {
  const bosses = new Map(
    tables.JournalEncounter.filter((e) => season.instances.includes(Number(e.JournalInstanceID))).map((e) => [
      e.ID,
      e.Name_lang
    ])
  );
  const drops = new Map();
  for (const { JournalEncounterID, ItemID } of tables.JournalEncounterItem) {
    if (!bosses.has(JournalEncounterID)) continue;
    if (!drops.has(ItemID)) drops.set(ItemID, new Set());
    drops.get(ItemID).add(bosses.get(JournalEncounterID));
  }
  const kinds = new Map(tables.Item.filter((i) => drops.has(i.ID)).map((i) => [i.ID, i]));
  const items = [];
  const skipped = [];
  const found = new Set();
  for (const sparse of tables.ItemSparse) {
    if (!drops.has(sparse.ID)) continue;
    found.add(sparse.ID);
    const name = sparse.Display_lang;
    const kind = kinds.get(sparse.ID);
    const token = Object.entries(season.tokenSlots).find(([noun]) => name.endsWith(` ${noun}`));
    const tokenArmor = Object.entries(TOKEN_ARMOR).find(([end]) => name.split(' ')[0].endsWith(end));
    const inv = Number(sparse.InventoryType);
    let slot = INVTYPE_SLOT[inv] ?? null;
    // Cloaks are cloth to the game, and worn by everyone.
    let armorType = kind?.ClassID === '4' && inv !== 16 ? (ARMOR_SUBCLASS[kind.SubclassID] ?? null) : null;
    // Subclass 5 is cosmetic: a transmog helm, worn by nobody for its stats.
    if (kind?.ClassID === '4' && kind.SubclassID === '5') slot = null;
    if (inv === 0 && name === season.curio) slot = 'Curio';
    else if (inv === 0 && season.fabled && name === season.fabled) slot = 'Fabled';
    else if (inv === 0 && token && tokenArmor) [slot, armorType] = [token[1], tokenArmor[1]];
    if (!slot) skipped.push(name);
    else {
      const from = [...drops.get(sparse.ID)];
      items.push({
        id: Number(sparse.ID),
        name,
        slot,
        armorType,
        bosses: from,
        isToken: inv === 0 && !!armorType,
        mythTop: from.some((b) => season.mythTop.includes(b))
      });
    }
  }
  const unnamed = [...drops.keys()].filter((id) => !found.has(id));
  if (unnamed.length) throw new Error(`No name in ItemSparse for ${unnamed.join(', ')}`);
  return { items: items.sort((a, b) => a.id - b.id), skipped };
}

// Every class's tier pieces, each with the id of the token it is made from.
// items: what raidItems returned, which holds the tokens. Throws unless every
// class has one piece for each of the five slots, so a wrong id range or a
// missing token can't file half a tier.
export function tierPieces(season, tables, items) {
  const [first, last] = season.tierPieces;
  const inRange = (r) => Number(r.ID) >= first && Number(r.ID) <= last;
  const kinds = new Map(tables.Item.filter(inRange).map((i) => [i.ID, i]));
  const slots = Object.values(season.tokenSlots);
  const pieces = tables.ItemSparse.filter((r) => inRange(r) && r.ItemSet !== '0').map((r) => {
    const slot = INVTYPE_SLOT[Number(r.InventoryType)];
    const armorType = ARMOR_SUBCLASS[kinds.get(r.ID)?.SubclassID];
    const token = items.find((i) => i.isToken && i.slot === slot && i.armorType === armorType);
    return {
      id: Number(r.ID),
      name: r.Display_lang,
      slot,
      armorType,
      bosses: [],
      mythTop: false,
      className: CLASSES[Math.log2(Number(r.AllowableClass))],
      tokenId: token?.id
    };
  });
  const have = new Set(pieces.filter((p) => p.tokenId).map((p) => `${p.className} ${p.slot}`));
  const missing = CLASSES.flatMap((c) => slots.map((s) => `${c} ${s}`)).filter((k) => !have.has(k));
  if (missing.length || pieces.length !== have.size)
    throw new Error(`${pieces.length} tier pieces, ${have.size} usable. Missing: ${missing.join(', ') || 'none'}`);
  return pieces;
}

export function raidItemsSql(code, season, items) {
  const rows = items.map(
    (i) =>
      `  (${[
        sqlNumber(i.id),
        sqlString(i.name),
        sqlString(i.slot),
        sqlString(i.armorType),
        sqlString(i.icon),
        sqlBool(i.isPtr),
        sqlJsonb(i.stats),
        sqlJsonb(i.mainStats),
        sqlString(i.weaponSubtype),
        sqlBool(i.mythTop)
      ].join(', ')})`
  );
  const drops = items.flatMap((i) => i.bosses.map((b) => `  (${sqlNumber(i.id)}, ${sqlString(b)})`));
  const tier = items.filter((i) => i.tokenId);
  const cols =
    'wow_item_id, name, slot, armor_type, icon, is_ptr, secondary_stats, main_stats, weapon_subtype, drops_myth_top';
  return [
    `-- Raid items for season ${code} (#2003): ${items.length} rows. Made by scripts/fetch-items.js; safe to run again.`,
    'begin;',
    'create temp table incoming (wow_item_id integer primary key, name text, slot text, armor_type text, icon text,',
    '  is_ptr boolean, secondary_stats jsonb, main_stats jsonb, weapon_subtype text, drops_myth_top boolean) on commit drop;',
    'insert into incoming values',
    rows.join(',\n') + ';',
    'create temp table incoming_bosses (wow_item_id integer, boss text) on commit drop;',
    'insert into incoming_bosses values',
    drops.join(',\n') + ';',
    // A name already on another item breaks items_lower_name_key here, which
    // stops and undoes the whole run.
    `insert into public.items (${cols}, wcl_zone_id)`,
    `select ${cols}, ${sqlNumber(season.wclZoneId)} from incoming`,
    'on conflict (wow_item_id) where wow_item_id is not null do update set',
    // Wowhead lists no stats for a few items whose stats Blizzard's own data has
    // (fetch-item-stats.js), so an empty list never replaces a filled one.
    [...cols.split(', ').slice(1), 'wcl_zone_id']
      .map((c) =>
        c.endsWith('_stats')
          ? `  ${c} = case when excluded.${c} = '[]' then items.${c} else excluded.${c} end`
          : `  ${c} = excluded.${c}`
      )
      .join(',\n') + ';',
    'delete from public.item_bosses b using public.items i, incoming n',
    ' where b.item_id = i.id and i.wow_item_id = n.wow_item_id;',
    'insert into public.item_bosses (item_id, boss)',
    'select i.id, b.boss from incoming_bosses b join public.items i on i.wow_item_id = b.wow_item_id;',
    // Added beside earlier seasons' rows, which archived seasons still read (#1108).
    ...(tier.length
      ? [
          'insert into public.tier_token_map (season, token_item_id, class, resolved_item_id)',
          `select ${sqlString(code)}, t.id, m.class, r.id from (values`,
          tier.map((i) => `  (${sqlNumber(i.tokenId)}, ${sqlString(i.className)}, ${sqlNumber(i.id)})`).join(',\n'),
          ') as m (token, class, piece)',
          'join public.items t on t.wow_item_id = m.token join public.items r on r.wow_item_id = m.piece',
          'on conflict (season, token_item_id, class) do update set resolved_item_id = excluded.resolved_item_id;'
        ]
      : []),
    'commit;',
    ''
  ].join('\n');
}

async function table(name, build) {
  const res = await fetch(`https://wago.tools/db2/${name}/csv?build=${build}`);
  if (!res.ok) throw new Error(`wago.tools ${name}: HTTP ${res.status}`);
  return parseCsv(await res.text());
}

async function main() {
  const code = process.argv[2];
  const season = SEASONS[code];
  if (!season) {
    console.error(`Usage: node scripts/fetch-items.js <${Object.keys(SEASONS).join('|')}>`);
    process.exit(1);
  }
  console.log(`Reading the journal of build ${season.build}...`);
  const names = ['JournalEncounter', 'JournalEncounterItem', 'ItemSparse', 'Item'];
  const read = await Promise.all(names.map((n) => table(n, season.build)));
  const tables = Object.fromEntries(names.map((n, i) => [n, read[i]]));
  const { items, skipped } = raidItems(season, tables);
  const pieces = tierPieces(season, tables, items);
  items.push(...pieces);
  console.log(
    `${items.length} items, ${pieces.length} of them tier pieces. Left out as not gear: ${skipped.join(', ') || 'none'}`
  );

  const bad = [];
  for (const item of items) {
    const { data, isPtr } = await wowheadTooltip(item.id);
    if (!data?.icon) bad.push(`${item.id} ${item.name}`);
    else Object.assign(item, { icon: data.icon, isPtr, ...statsFromTooltip(data) });
    await new Promise((r) => setTimeout(r, 100));
  }
  if (bad.length) {
    console.error(`Wowhead has no icon for ${bad.length} items, so nothing was written: ${bad.join('; ')}`);
    process.exit(1);
  }
  mkdirSync('data/sql', { recursive: true });
  writeFileSync('data/sql/raid-items.sql', raidItemsSql(code, season, items), 'utf8');
  console.log(
    `Wrote data/sql/raid-items.sql: ${items.length} items, ${items.filter((i) => i.isPtr).length} still PTR.`
  );
}

// Run only when executed directly, so tests can import the module without
// kicking off the fetches.
if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
