// fetch-item-effects.js
// Whether each raid weapon, armor piece, ring or neck has a special effect (an
// "Equip:" or "Use:" line) or a built-in socket, read from Wowhead's tooltip,
// for the rare-item suggestion on the Priority page (#2231). Writes one UPDATE
// that sets items.has_effect and items.has_socket.
//
// Wowhead's live tooltip is complete; the PTR data set covers items the live
// site does not have yet (wowheadTooltip falls back on its own). Trinkets are
// left out: nearly all of them have an effect, so officers tag those by hand.
//
// --- How to run ---
//   psql ... -tAc "select wow_item_id from items i join raid_zones z on z.wcl_zone_id = i.wcl_zone_id
//                  where z.season = 'MID3' and i.slot in (...weapon, armor, Finger, Neck...)" > ids.txt
//   node scripts/fetch-item-effects.js ids.txt > effects.sql
// Paste effects.sql into a migration. An id Wowhead does not know is printed
// to stderr and left out, so its has_effect stays null (unknown).

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { wowheadTooltip } from './import/lib/wowhead.js';

const text = (tooltipHtml) => tooltipHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// An effect line in the tooltip's text: "Equip: ..." or "Use: ...". Stats
// and set bonuses are not written that way. A raid's own "Equip: Damage taken
// from Deadly Venom on the Coiled Isle ..." (on most of MID2's rings and necks)
// is the raid's mechanic, not an effect (Kat, 2026-12-22).
export function hasEffect(tooltipHtml) {
  return /\b(Equip|Use): (?!Damage taken from)/.test(text(tooltipHtml));
}

// A socket the item drops with ("Prismatic Socket"), not a "Socket Bonus".
export function hasSocket(tooltipHtml) {
  return /\bSocket\b(?! Bonus)/.test(text(tooltipHtml));
}

export function effectsSql(results) {
  const rows = results.map(({ id, effect, socket }) => `  (${Number(id)}, ${!!effect}, ${!!socket})`);
  return [
    'update public.items i',
    '   set has_effect = v.has_effect, has_socket = v.has_socket',
    '  from (values',
    rows.join(',\n'),
    '  ) as v (wow_item_id, has_effect, has_socket)',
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
    results.push({ id, effect: hasEffect(data.tooltip), socket: hasSocket(data.tooltip) });
    // Gentle on Wowhead.
    await new Promise((r) => setTimeout(r, 150));
  }
  process.stdout.write(effectsSql(results) + '\n');
  const n = (key) => results.filter((r) => r[key]).length;
  process.stderr.write(`${n('effect')} of ${results.length} have an effect, ${n('socket')} a socket\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
