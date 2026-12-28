// season-catalog-report.js (#1979)
// Read-only: after a season's catalog import, lists what looks missing so a
// gap shows up here instead of on a raider's wishlist.
//
//   node scripts/season-catalog-report.js MID3
//
// Reads the database named by DATABASE_URL (default: the local stack) and, for
// dungeon bosses, scripts/season-items/<SEASON>-dungeons.txt when it exists
// (the catalog keeps no dungeon-to-boss link). Writes nothing. Exits 1 when it
// found a gap, so it can sit in a checklist.

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

// The slots every raid drops from. Weapons vary by raid, so they are not listed.
export const ARMOR_SLOTS = [
  'Head',
  'Neck',
  'Shoulder',
  'Back',
  'Chest',
  'Wrist',
  'Hands',
  'Waist',
  'Legs',
  'Feet',
  'Finger',
  'Trinket'
];

const LOCAL_URL = 'postgres://postgres:postgres@127.0.0.1:54322/postgres';

// data: { zones: [name], bosses: [name], raidItems: [{name, slot, icon, secondaryStats,
// mainStats, isBoe, dungeon, profession, bosses: [name]}], seasonItems: [same shape, dungeon/crafted],
// tokenRows: n, dungeonLines: [text] | null }. Returns the lines to print.
export function findGaps(season, data) {
  const out = [];
  if (!data.zones.length) out.push('No raid zone for this season (raid_zones; added by migration).');
  const gear = data.raidItems.filter((i) => !i.isBoe);
  const dropped = new Set(gear.flatMap((i) => i.bosses.map((b) => b.toLowerCase())));
  for (const [n, boss] of data.bosses.entries()) {
    if (!dropped.has(boss.toLowerCase())) out.push(`Boss ${n + 1} (${boss}) has 0 items.`);
  }
  if (!data.bosses.length) out.push('No raid bosses for this season (season_raid_bosses).');
  for (const slot of ARMOR_SLOTS) {
    if (!gear.some((i) => i.slot === slot)) out.push(`No raid item in the ${slot} slot.`);
  }
  if (!data.raidItems.some((i) => i.isBoe)) out.push('No BoEs for this raid (scripts/fetch-boe-items.js).');
  if (!data.seasonItems.some((i) => i.source === 'dungeon')) out.push('No dungeon items for this season.');
  if (!data.seasonItems.some((i) => i.source === 'crafted')) out.push('No crafted items for this season.');
  if (data.dungeonLines) {
    const bosses = new Map();
    for (const line of data.dungeonLines) {
      if (!line.trim() || line.startsWith('--')) continue;
      const [dungeon, boss, , name, slot] = line.split('|').map((s) => s.trim());
      const key = `${dungeon} / ${boss}`;
      if (!bosses.has(key)) bosses.set(key, 0);
      if (name && slot && !slot.startsWith('(no slot')) bosses.set(key, bosses.get(key) + 1);
    }
    for (const [key, n] of bosses) if (!n) out.push(`Dungeon boss ${key} has 0 gear items in the dump.`);
  }
  for (const i of [...data.raidItems, ...data.seasonItems]) {
    if (!i.icon) out.push(`${i.name} has no icon.`);
    if (!i.secondaryStats || !i.mainStats) out.push(`${i.name} has no stats (run fetch-item-stats.js).`);
    if (i.source === 'dungeon' && !i.dungeon) out.push(`${i.name} has no dungeon.`);
    if (i.source === 'crafted' && !i.profession) out.push(`${i.name} has no crafting profession.`);
  }
  if (!data.tokenRows) out.push('No tier tokens for this season (tier_token_map).');
  return out;
}

async function load(client, season) {
  const q = async (sql, params) => (await client.query(sql, params)).rows;
  const zones = await q('select wcl_zone_id, name from raid_zones where season = $1', [season]);
  const bosses = await q('select name from season_raid_bosses where season = $1 order by sort_order', [season]);
  const shape = (r) => ({
    name: r.name,
    slot: r.slot,
    icon: r.icon,
    source: r.source,
    secondaryStats: r.secondary_stats,
    mainStats: r.main_stats,
    isBoe: r.is_boe,
    dungeon: r.dungeon,
    profession: r.crafting_profession,
    bosses: r.bosses ?? []
  });
  const cols = `i.name, i.slot, i.icon, i.source, i.secondary_stats, i.main_stats, i.is_boe, i.dungeon, i.crafting_profession`;
  const raidItems = await q(
    `select ${cols}, array_remove(array_agg(b.boss), null) as bosses
       from items i left join item_bosses b on b.item_id = i.id
      where i.source = 'raid' and i.wcl_zone_id = any($1)
      group by i.id`,
    [zones.map((z) => z.wcl_zone_id)]
  );
  // Dungeon items by season; crafted ones by the season's expansion (#1335).
  const seasonItems = await q(
    `select ${cols} from items i join item_seasons s on s.item_id = i.id where s.season = $1
     union all
     select ${cols} from items i join seasons x on x.expansion = i.expansion where x.code = $1`,
    [season]
  );
  const [{ n }] = await q('select count(*)::int as n from tier_token_map where season = $1', [season]);
  const file = fileURLToPath(new URL(`./season-items/${season}-dungeons.txt`, import.meta.url));
  return {
    zones: zones.map((z) => z.name),
    bosses: bosses.map((b) => b.name),
    raidItems: raidItems.map(shape),
    seasonItems: seasonItems.map(shape),
    tokenRows: n,
    dungeonLines: existsSync(file) ? readFileSync(file, 'utf8').split('\n') : null
  };
}

async function main() {
  const season = process.argv[2];
  if (!season) {
    console.error('Usage: node scripts/season-catalog-report.js MID3');
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL ?? LOCAL_URL });
  await client.connect();
  try {
    await client.query('set default_transaction_read_only = on');
    const gaps = findGaps(season, await load(client, season));
    console.log(gaps.length ? `${season}: ${gaps.length} gaps\n- ${gaps.join('\n- ')}` : `${season}: nothing missing.`);
    process.exitCode = gaps.length ? 1 : 0;
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
