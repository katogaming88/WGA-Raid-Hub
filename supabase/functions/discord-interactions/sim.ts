// /raider sim (#1891): a Raidbots or QE Live link added from Discord, read and
// checked by the site's own rules (_shared/sims.ts) and saved by
// discord_save_sims().
import {
  asSimSettings,
  setupOf,
  type SetupShape,
  type SimSettings,
  simIsStale,
  simStaleAt,
  type StaleShape
} from '../_shared/sim-settings.ts';
import {
  bestPerItem,
  type ClassSpec,
  type Difficulty,
  DIFFICULTY_LABELS,
  isRosterSim,
  type ParsedReport,
  type RosterSpec,
  showGain,
  simOrder,
  slotLabel,
  SOURCE_LABELS,
  type SimSource
} from '../_shared/sims.ts';

// What adding a sim reads: the team's settings, every spec, and the class and
// roster spec of each character asked about.
export type SimTeam = { config: unknown; specs: ClassSpec[]; roster: Map<number, RosterSpec> };
export type SimItem = { wowId: number; name: string; slot: string };
export type SavedSim = SetupShape &
  StaleShape & { player_id: number; difficulty: Difficulty; source: SimSource; spec: string; className: string };
// A refusal worded for people, or saved.
export type SimSaved = { ok: true } | { ok: false; message: string };

const GREEN = 0x3fb37f;
const TOP = 3;
export const SIM_LINK_MAX = 400;
export const NO_SIMS_HERE = (team: string) => `${team} doesn't use sims on Raid Hub, so nothing was added.`;

// The team's sim settings; null when it has switched loot off, which takes
// sims off the site too.
export function teamSimSettings(config: unknown): SimSettings | null {
  const features = (config as { features?: { loot?: unknown } } | null)?.features;
  return features?.loot === false ? null : asSimSettings(config);
}

const stamp = (at: string | Date, style: string) => `<t:${Math.floor(new Date(at).getTime() / 1000)}:${style}>`;

// The results each difficulty lists first: its biggest upgrades at the team's
// upgrade level.
export const topUpgrades = (report: ParsedReport, settings: SimSettings) =>
  report.sims.map((sim) => {
    const items = bestPerItem(sim.results, settings.upgrade[sim.difficulty]);
    return {
      difficulty: sim.difficulty,
      count: items.length,
      top: items.filter((r) => r.pct_gain > 0).slice(0, TOP)
    };
  });

export function simMessage(input: {
  teamName: string;
  character: string;
  roster: RosterSpec;
  spec: ClassSpec;
  report: ParsedReport;
  settings: SimSettings;
  items: SimItem[];
  now: Date;
}) {
  const { report, settings, spec, roster } = input;
  const known = new Map(input.items.map((i) => [i.wowId, i]));
  const sims = topUpgrades(report, settings);
  const counts = sims.map((s) => `${DIFFICULTY_LABELS[s.difficulty]}, ${s.count} ${s.count === 1 ? 'item' : 'items'}`);
  const gear = settings.gearRise === null ? '' : `, or until your gear goes up ${settings.gearRise} item levels`;
  const lines = [
    `${SOURCE_LABELS[report.source]}, ${spec.spec} ${spec.class}: ${counts.join('; ')}.`,
    simIsStale({ simmed_at: report.simmedAt }, settings, input.now.getTime())
      ? `It was run ${stamp(report.simmedAt, 'R')}, which ${input.teamName} already counts as out of date. Run a new one and add that.`
      : `It's on your profile and ${input.teamName}'s officers see it. It counts until ${stamp(simStaleAt(report.simmedAt, settings), 'D')}${gear}.`
  ];
  if (!isRosterSim({ spec: spec.spec, className: spec.class }, roster)) {
    lines.push(`Loot goes by your roster spec, ${roster.spec}, so officers see this one for information only.`);
  }
  return {
    embeds: [
      {
        color: GREEN,
        title: `Sim saved for ${input.character}`,
        description: lines.join('\n'),
        fields: sims.map((s) => ({
          name: `Biggest ${DIFFICULTY_LABELS[s.difficulty]} upgrades`,
          value: s.top.length
            ? s.top
                .map((r) => {
                  const item = known.get(r.wow_item_id);
                  const slot = item?.slot ?? slotLabel(r.slot);
                  const name = item?.name ?? r.item_name ?? `Item ${r.wow_item_id}`;
                  return `**${name}**${slot ? ` (${slot})` : ''}: ${showGain({ pct: r.pct_gain, dps: r.dps_gain }, settings.gainMode)}`;
                })
                .join('\n')
            : 'Nothing in this sim is an upgrade.'
        }))
      }
    ]
  };
}

// The Sims line of /raider me: each saved sim and whether it still counts, by
// character for someone with two on the team.
// Discord refuses the whole message over 1,024 characters in one field; this
// leaves room for the last line.
const FIELD_MAX = 980;
export function simsField(
  sims: SavedSim[],
  characters: { id: number; nameRealm: string }[],
  rosters: SimTeam['roster'],
  settings: SimSettings,
  now: Date
): string {
  if (!sims.length) return 'None yet. Add one with `/raider sim`.';
  const ordered = characters.flatMap((c) => {
    const who = characters.length > 1 ? `${c.nameRealm}: ` : '';
    const own = sims.filter((s) => s.player_id === c.id);
    return simOrder(own, rosters.get(c.id) ?? null).map((s) => ({ ...s, who }));
  });
  const lines = ordered.map((s) => {
    const setup = setupOf(s, settings.setups);
    const named = setup && setup !== 'all' && settings.setups.length > 1 ? `, ${setup.name}` : '';
    const state =
      setup === null
        ? "not one of the team's setups, so it doesn't count"
        : simIsStale(s, settings, now.getTime())
          ? 'out of date'
          : 'up to date';
    return `${s.who}**${DIFFICULTY_LABELS[s.difficulty]} ${s.spec}${named}** (${SOURCE_LABELS[s.source]}): simmed ${stamp(s.simmed_at, 'R')}, ${state}.`;
  });
  let shown = 0;
  let length = 0;
  while (shown < lines.length && length + lines[shown].length + 1 <= FIELD_MAX) length += lines[shown++].length + 1;
  const more = lines.length - shown;
  return [...lines.slice(0, shown), ...(more > 0 ? [`And ${more} more on your profile.`] : [])].join('\n');
}
