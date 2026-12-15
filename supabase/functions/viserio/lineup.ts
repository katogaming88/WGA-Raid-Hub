// viserio (#1514 part 3): Send to Viserio on Boss Lineup. One raid night's
// saved lineup (one half: Heroic or Mythic) goes into a setup in the newest
// week plan (reset) the team has published in Viserio: its API can't make a
// week plan. The team picks the setup (lineup_setups): one per raid night,
// "Tue Dec 15 Heroic", or one per difficulty, "WGA Raid Hub Heroic". Either
// way the same setup is overwritten on the next send. Only setups a send made
// (viserio_lineup_setups) are overwritten; the team's own are never touched.
//
// Viserio's rules: a boss list only takes players marked in, so in/benched
// goes first, then each boss's list. Players are named by their character
// ("name-realm"); no member links are needed.
import { type Call, type ViserioMember, ViserioStop, charKey, rosterOf } from './viserio.ts';

export type LineupSetups = 'night' | 'difficulty';
export type Plan = 'heroic' | 'mythic';
// A boss as saved for the night: who is in, on which character, in which spec.
export type SavedBoss = { name: string; skipped: boolean; players: Array<{ nameRealm: string; spec: string | null }> };

export const NO_WEEK = 'Viserio has no week plan yet. Make one in Viserio, then send again.';
export const NOT_OURS = (name: string) =>
  `Viserio's week plan already has a setup named “${name}” that the Raid Hub didn't make. Rename it in Viserio, then send again.`;
export const FULL_WEEK = "Viserio's week plan already has 7 setups. Remove one in Viserio, then send again.";
export const NOT_IN_SETUP = (names: string[]) =>
  `Not in this Viserio setup: ${names.join(', ')}. Add them in Viserio, then send again.`;

const DIFFICULTY: Record<Plan, string> = { heroic: 'Heroic', mythic: 'Mythic' };

// The setups Send to Viserio made: only these are overwritten.
export type OurSetups = { has(setupId: string): Promise<boolean>; keep(setupId: string): Promise<void> };

// "Tue Dec 15 Heroic", or "WGA Raid Hub Heroic".
export function setupName(setups: LineupSetups, date: string, plan: Plan) {
  if (setups === 'difficulty') return `WGA Raid Hub ${DIFFICULTY[plan]}`;
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
  return `${day.replace(',', '')} ${DIFFICULTY[plan]}`;
}

// Boss names as both sides can compare them: accents, case, spaces and
// punctuation dropped.
export const bossKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

type Entry = { id: string; characterId?: string; displayName: string };
type BossColumn = { bossSlug: string; bossName: string | null; wholeRaid: boolean };
type Setup = { inSetupEntries: Entry[]; benchEntries: Entry[]; bossAssignments: BossColumn[] };

export type LineupResult = { setup: string; week: string; problems: string[] };

export async function sendLineup(
  call: Call,
  groupId: string,
  setups: LineupSetups,
  date: string,
  plan: Plan,
  bosses: SavedBoss[],
  ours: OurSetups
): Promise<LineupResult> {
  const group = `/v1/groups/${groupId}`;
  const week = await call('GET', `${group}/latest-reset`);
  if (week.status === 404) throw new ViserioStop(NO_WEEK);
  if (week.status !== 200 || !week.body) throw new ViserioStop(failed(week));
  const resetId = String(week.body.resetId);
  const reset = `${group}/resets/${resetId}`;
  const name = setupName(setups, date, plan);

  const existing = (week.body.setups as Array<{ setupId: number; name: string }> | undefined) ?? [];
  let setupId = existing.find((s) => s.name === name)?.setupId;
  if (setupId !== undefined) {
    // A setup the team made under this name is theirs, not ours to overwrite.
    if (!(await ours.has(String(setupId)))) throw new ViserioStop(NOT_OURS(name));
  } else {
    if (existing.length >= 7) throw new ViserioStop(FULL_WEEK);
    const made = await call(
      'POST',
      `${reset}/setups`,
      { name, difficulty: DIFFICULTY[plan] },
      `wga-${groupId}-${resetId}-${name}`
    );
    if (made.status !== 200 || !made.body) throw new ViserioStop(failed(made));
    setupId = Number(made.body.setupId);
  }
  await ours.keep(String(setupId));
  const at = `${reset}/setups/${setupId}`;

  const full = await call('GET', `${at}/full`);
  if (full.status !== 200 || !full.body) throw new ViserioStop(failed(full));
  const setup = full.body as unknown as Setup;

  // Viserio's id for each of a character's spellings: the roster's player id.
  const roster: ViserioMember[] = await rosterOf(call, groupId);
  const ids = new Map<string, string>();
  for (const m of roster) for (const c of m.characters) ids.set(charKey(c.playerId), c.playerId);
  const idOf = (nameRealm: string) => ids.get(charKey(nameRealm)) ?? nameRealm;

  const problems: string[] = [];
  const entryKey = (e: Entry) => charKey(e.characterId ?? e.id);
  const inNow = new Set(setup.inSetupEntries.map(entryKey));

  // A setup's roster is fixed when Viserio makes it, and its API can't add to
  // it, while a boss list naming anyone outside it is refused whole (#2162).
  // So they are left out of every list, and named once.
  const inSetup = new Set([...setup.inSetupEntries, ...setup.benchEntries].map(entryKey));
  const missing = new Set<string>();
  const sent = bosses
    .filter((b) => !b.skipped)
    .map((b) => ({
      ...b,
      players: b.players.filter((p) => {
        if (inSetup.has(charKey(p.nameRealm))) return true;
        missing.add(p.nameRealm.split('-')[0]!);
        return false;
      })
    }));
  if (missing.size) problems.push(NOT_IN_SETUP([...missing]));
  const wanted = new Map<string, string>();
  for (const b of sent) for (const p of b.players) wanted.set(charKey(p.nameRealm), idOf(p.nameRealm));

  // In/benched first: Viserio refuses a boss list naming someone benched.
  for (const e of setup.inSetupEntries) {
    if (wanted.has(entryKey(e))) continue;
    const res = await call('PUT', `${at}/players/${encodeURIComponent(e.characterId ?? e.id)}/active`, {
      active: false
    });
    if (res.status !== 200) problems.push(`${e.displayName}${why(res)}`);
  }
  for (const [key, id] of wanted) {
    if (inNow.has(key)) continue;
    const res = await call('PUT', `${at}/players/${encodeURIComponent(id)}/active`, { active: true });
    if (res.status !== 200) problems.push(`${id}${why(res)}`);
  }

  const columns = new Map(
    setup.bossAssignments.filter((c) => !c.wholeRaid && c.bossName).map((c) => [bossKey(c.bossName!), c.bossSlug])
  );
  for (const b of sent) {
    const slug = columns.get(bossKey(b.name));
    if (!slug) {
      problems.push(`${b.name}: not in this Viserio setup`);
      continue;
    }
    columns.delete(bossKey(b.name));
    const assignments = b.players.map((p) => ({ playerId: idOf(p.nameRealm), ...(p.spec ? { spec: p.spec } : {}) }));
    const res = await call('PUT', `${at}/bosses/${encodeURIComponent(slug)}/assignments`, { assignments });
    if (res.status !== 200) problems.push(`${b.name}${why(res)}`);
  }
  // A boss skipped (or gone) since the last send keeps no old list.
  for (const slug of columns.values()) {
    const res = await call('PUT', `${at}/bosses/${encodeURIComponent(slug)}/assignments`, { assignments: [] });
    if (res.status !== 200) problems.push(`${slug}${why(res)}`);
  }

  return { setup: name, week: String(week.body.name ?? ''), problems };
}

// Viserio's errors read { error: { message } }.
function why(res: { body: Record<string, unknown> | null }) {
  const message = (res.body?.error as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' ? `: ${message}` : '';
}

const failed = (res: { status: number; body: Record<string, unknown> | null }) =>
  `Viserio refused the lineup (${res.status})${why(res)}.`;
