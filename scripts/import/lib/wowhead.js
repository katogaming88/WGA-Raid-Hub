// Wowhead's tooltip data for an item, shared by the catalog scripts (#2003).

// Which of Wowhead's data sets the next patch's PTR is in: 2 is "PTR", 10 is
// "PTR 2" (wowhead.com/ptr-2, where 12.2 is). An item missing from the wrong
// one answers "Entity not found". Check it when a new patch reaches the PTR,
// with the address ItemLink.tsx uses.
export const PTR_ENV = 10;
export const PTR_SITE = 'ptr-2';
const LIVE_ENV = 1;

export async function wowheadTooltipIn(id, env) {
  const res = await fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=${env}&locale=0`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wga-item-seeder/1.0)' }
  });
  // An unknown id is a 404 with a JSON {error} body.
  if (!res.ok && res.status !== 404) throw new Error(`Tooltip HTTP ${res.status}`);
  const data = await res.json();
  return data.error ? null : data;
}

// The live site can hold an empty stub of a coming patch's item, at item level 1
// with no stats (Val'denar, months before 12.2).
export const isStub = (data) => /<!--ilvl-->1(?!\d)/.test(data.tooltip ?? '');

// The live tooltip, or the PTR's for an item the live site doesn't have yet.
export async function wowheadTooltip(id) {
  const live = await wowheadTooltipIn(id, LIVE_ENV);
  if (live && !isStub(live)) return { data: live, isPtr: false };
  return { data: await wowheadTooltipIn(id, PTR_ENV), isPtr: true };
}
