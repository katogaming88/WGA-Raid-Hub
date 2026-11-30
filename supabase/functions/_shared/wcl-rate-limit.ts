// Where this hour's Warcraft Logs points stand (#1592).
//
// Warcraft Logs is splitting its hourly limit into App points and a smaller
// Database-points limit, and our key (no subscription) drops to 1,000 App and
// 250 DB points an hour after the beta. Nothing records what a refresh or a
// sync actually costs, so this logs it: the hour's points before and after one
// run, from the `rateLimitData` field every query can ask for. It costs no
// points to ask.
//
// Only the three fields below are asked for: the v2 docs were offline when
// this was written, so a field not known to exist is not requested. The
// Database-points part is not logged for that reason; if rateLimitData gains a
// field for it, add it here.
//
// Reading the number must never break a run: anything that goes wrong reads
// as null and the line says "not readable".

export type RateLimit = { spent: number; limit: number; resetIn: number };

export const RATE_LIMIT_QUERY = 'query { rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn } }';

// `query` sends one GraphQL query the way the caller does and returns the
// parsed reply (or null), so each function keeps its own token and fetch.
export async function readRateLimit(query: (q: string) => Promise<any>): Promise<RateLimit | null> {
  try {
    const data = (await query(RATE_LIMIT_QUERY))?.data?.rateLimitData;
    if (typeof data?.pointsSpentThisHour !== 'number' || typeof data?.limitPerHour !== 'number') return null;
    return { spent: data.pointsSpentThisHour, limit: data.limitPerHour, resetIn: Number(data.pointsResetIn) || 0 };
  } catch {
    return null;
  }
}

// One line a person can read in the function's logs. The difference is
// whatever the key spent between the two reads, so another run overlapping
// this one adds to it.
export function rateLimitLine(label: string, before: RateLimit | null, after: RateLimit | null): string {
  if (!after) return `wcl points: ${label}: not readable`;
  const used = before ? `, this run used about ${after.spent - before.spent}` : '';
  return `wcl points: ${label}: ${after.spent} of ${after.limit} an hour spent${used}, resets in ${after.resetIn}s`;
}

export function logRateLimit(label: string, before: RateLimit | null, after: RateLimit | null): void {
  console.log(rateLimitLine(label, before, after));
}

// Runs `run`, then logs the hour's points before and after it.
export async function measured<T>(
  label: string,
  query: (q: string) => Promise<any>,
  run: () => Promise<T>
): Promise<T> {
  const before = await readRateLimit(query);
  try {
    return await run();
  } finally {
    logRateLimit(label, before, await readRateLimit(query));
  }
}
