// The numbers behind Suggest order (#1566). Saved in team_settings.config
// under priorityCalc; generate_priority_order() reads them for a team on the
// team plan and falls back to these defaults for anything missing or odd.

export type Factor = { on: boolean; share: number };
export type SimMissing = 'zero' | 'fifty' | 'skip';

export type PriorityCalc = {
  perf: Factor;
  attend: Factor;
  sim: Factor;
  simMissing: SimMissing;
  heal: number;
  tank: number;
  mythicNone: number;
  mythicChamp: number;
  mythicHero: number;
  heroChamp: number;
  // Pieces worn, first pick first; 4 stands for "4 or 5".
  tier: number[];
  // Role lines (#2231): each role ranked against its own, merged by headcount.
  roleLines: boolean;
};

export const DEFAULT_CALC: PriorityCalc = {
  perf: { on: true, share: 50 },
  attend: { on: true, share: 50 },
  sim: { on: false, share: 0 },
  simMissing: 'zero',
  heal: 0.75,
  tank: 0.5,
  mythicNone: 1.0,
  mythicChamp: 0.95,
  mythicHero: 0.75,
  heroChamp: 0.9,
  tier: [1, 0, 3, 2, 4],
  roleLines: false
};

export const TIER_LABELS: Record<number, { label: string; hint?: string }> = {
  0: { label: 'Wearing none' },
  1: { label: 'Wearing 1 piece', hint: 'next one unlocks the 2-piece' },
  2: { label: 'Wearing 2 pieces' },
  3: { label: 'Wearing 3 pieces', hint: 'next one unlocks the 4-piece' },
  4: { label: 'Wearing 4 or 5 pieces' }
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const factor = (v: unknown, d: Factor): Factor =>
  isObj(v) ? { on: typeof v.on === 'boolean' ? v.on : d.on, share: num(v.share, d.share) } : d;

// What was saved, with anything missing read as the default.
export function asCalc(raw: unknown): PriorityCalc {
  const d = DEFAULT_CALC;
  if (!isObj(raw)) return d;
  const tier = Array.isArray(raw.tier) ? raw.tier.map(Number) : [];
  return {
    perf: factor(raw.perf, d.perf),
    attend: factor(raw.attend, d.attend),
    sim: factor(raw.sim, d.sim),
    simMissing: raw.simMissing === 'fifty' || raw.simMissing === 'skip' ? raw.simMissing : 'zero',
    heal: num(raw.heal, d.heal),
    tank: num(raw.tank, d.tank),
    mythicNone: num(raw.mythicNone, d.mythicNone),
    mythicChamp: num(raw.mythicChamp, d.mythicChamp),
    mythicHero: num(raw.mythicHero, d.mythicHero),
    heroChamp: num(raw.heroChamp, d.heroChamp),
    tier: [0, 1, 2, 3, 4].every((n) => tier.includes(n)) && tier.length === 5 ? tier : d.tier,
    roleLines: raw.roleLines === true
  };
}

export const shareTotal = (c: PriorityCalc) =>
  [c.perf, c.attend, c.sim].reduce((sum, f) => sum + (f.on ? f.share : 0), 0);

// Why Save is off, or null when it can save.
export function calcProblem(c: PriorityCalc): string | null {
  const shares = [c.perf, c.attend, c.sim].filter((f) => f.on).map((f) => f.share);
  // Whole percents, so the page and the database add up the same way.
  if (shares.some((n) => !Number.isInteger(n) || n < 0 || n > 100))
    return 'Each share is a whole number from 0 to 100.';
  const total = shareTotal(c);
  if (total !== 100) return `The shares add up to ${total}%. They need to add up to 100%.`;
  const mults = [c.heal, c.tank, c.mythicNone, c.mythicChamp, c.mythicHero, c.heroChamp];
  if (mults.some((m) => !(m >= 0 && m <= 2))) return 'Each multiplier is between 0 and 2.';
  return null;
}

// Each raider's up-to-date sim gain, as sent to Suggest order. A raider with
// no up-to-date sim is left out of the answer, and the database applies the
// team's choice for them. The database scales the gains so the biggest one
// among the raiders it ranks counts 100.
export function simScores(gains: Map<number, number | null>): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [id, g] of gains) if (g !== null) out[id] = Math.max(0, g);
  return out;
}
