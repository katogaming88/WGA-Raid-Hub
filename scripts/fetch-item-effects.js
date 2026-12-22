// fetch-item-effects.js
// Whether each raid weapon or armor piece has a special effect (an "Equip:" or
// "Use:" line), read from Wowhead's tooltip, for the rare-item suggestion on
// the Priority page (#2231). Writes one UPDATE that sets items.has_effect.
//
// Wowhead's live tooltip is complete; the PTR data set covers items the live
// site does not have yet (wowheadTooltip falls back on its own). Trinkets,
// rings and necks are left out: nearly all of them have an effect, so
// officers tag those by hand.
//
// --- How to run ---
//   psql ... -tAc "select wow_item_id from items i join raid_zones z on z.wcl_zone_id = i.wcl_zone_id
//                  where z.season = 'MID3' and i.slot in (...weapon and armor slots...)" > ids.txt
//   node scripts/fetch-item-effects.js ids.txt > effects.sql
// Paste effects.sql into a migration. An id Wowhead does not know is printed
// to stderr and left out, so its has_effect stays null (unknown).

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { wowheadTooltip } from './import/lib/wowhead.js';

// An effect line in the tooltip's text: "Equip: ..." or "Use: ...". Stats
// and set bonuses are not written that way.
export function hasEffect(tooltipHtml) {
  const text = tooltipHtml.replace(/<[^>]+>/g, ' ');
  return /\b(Equip|Use):/.test(text);
}

export function effectsSql(results) {
  const rows = results.map(({ id, effect }) => `  (${Number(id)}, ${effect ? 'true' : 'false'})`);
  return [
    'update public.items i',
    '   set has_effect = v.has_effect',
    '  from (values',
    rows.join(',\n'),
    '  ) as v (wow_item_id, has_effect)',
    ' where i.wow_item_id = v.wow_item_id;'
  ].join('\n');
}

async function main() {
  const ids = readFileSync(process.argv[2], 'utf8')
    .split(/\s+/)
    .filter((s) => /^\d+$/.test(s));
  const results = [];
  for (const id of ids) {
    const { data } = await wowheadTooltip(id);
    if (!data?.tooltip) {
      process.stderr.write(`no tooltip for ${id}\n`);
      continue;
    }
    results.push({ id, effect: hasEffect(data.tooltip) });
    // Gentle on Wowhead.
    await new Promise((r) => setTimeout(r, 150));
  }
  process.stdout.write(effectsSql(results) + '\n');
  process.stderr.write(`${results.filter((r) => r.effect).length} of ${results.length} have an effect\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
