// The sims reminder (#1891): on the days and at the time a team picks on
// Settings > Loot > Sims, the bot tags the raiders who need a sim, by the
// Priority page's Missing sims rule (missingSims() in _shared/sims.ts).
// Nobody needing one posts nothing.
//
// It runs with the signup sheets, every 15 minutes. The posting day is taken
// right before the post, and only while the settings are still the ones read,
// so two runs at once can't tag people twice and a reminder just turned off or
// moved doesn't post. A post that fails gives the day back and the next run
// tries again.
//
// No reads or Discord calls of its own, like rsvp-batch.ts.
import { type DiscordCall, type QuietHours, inQuietHours } from '../_shared/signup-sheet.ts';
import { teamSimSettings } from '../_shared/sim-settings.ts';
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_ORDER,
  type Difficulty,
  missingSims,
  type RosterPlayer,
  type TeamSim
} from '../_shared/sims.ts';
import { isoDate, weekdayOf, zonedTimeToUtc } from '../_shared/time.ts';

export type SimsReminder = {
  teamId: number;
  teamName: string;
  serverId: string;
  channelId: string;
  weekdays: number[];
  time: string;
  timezone: string;
  // The last posting day dealt with.
  doneOn: string | null;
  lastPostedAt: string | null;
  // Moves with every change to the reminder.
  revision: string;
  quietHours: QuietHours | null;
};
export type ReminderPlayer = RosterPlayer & { nickname: string | null; discordId: string | null };

export interface SimsReminderDb {
  reminders(): Promise<SimsReminder[]>;
  // Moves the team's last day dealt with on to `day`, and "last posted" when it
  // is about to post; the claim, or null when the reminder has changed since it
  // was read (another run took the day, or an officer saved).
  takeDay(r: SimsReminder, day: string, posting: boolean): Promise<string | null>;
  // Undoes a claim, unless the reminder has changed since.
  giveBack(r: SimsReminder, claim: string): Promise<void>;
  teamConfig(teamId: number): Promise<unknown>;
  players(teamId: number): Promise<ReminderPlayer[]>;
  sims(teamId: number): Promise<TeamSim[]>;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// The posting day due by now and not dealt with, as a date in the team's time
// zone; null when none is. Yesterday's still counts for a day after its time,
// for a post that quiet hours held overnight: 26 hours, the longest a day gets
// anywhere when the clocks change (Antarctica/Troll).
export function dueDay(r: Pick<SimsReminder, 'weekdays' | 'time' | 'timezone' | 'doneOn'>, now: Date): string | null {
  // Today's date where the team is: the UTC date, or the one either side.
  const utc = isoDate(now);
  const around = [1, 0, -1, -2].map((n) => isoDate(new Date(Date.parse(utc + 'T00:00:00Z') + n * DAY)));
  for (const day of around) {
    if (!r.weekdays.includes(weekdayOf(day))) continue;
    const at = zonedTimeToUtc(day, r.time, r.timezone).getTime();
    if (at > now.getTime()) continue;
    return now.getTime() - at < DAY + 2 * HOUR && (r.doneOn === null || r.doneOn < day) ? day : null;
  }
  return null;
}

const orList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`);
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export type Need = { player: ReminderPlayer; text: string };

// Everyone who needs a sim and why, across the difficulties the team needs:
// "No Heroic or Mythic sim", "Mythic sim out of date".
export function whoNeedsSims(players: ReminderPlayer[], sims: TeamSim[], config: unknown, now: Date): Need[] {
  const settings = teamSimSettings(config);
  if (!settings) return [];
  type Why = { none: string[]; stale: string[]; setup: string[] };
  const by = new Map<ReminderPlayer, Why>();
  const needed: Difficulty[] = DIFFICULTY_ORDER.filter((d) => settings.difficulties.includes(d)).reverse();
  for (const d of needed) {
    for (const m of missingSims(players, sims, settings, d, now.getTime())) {
      const why = by.get(m.player) ?? { none: [], stale: [], setup: [] };
      const label = DIFFICULTY_LABELS[d];
      why[m.why].push(m.why === 'setup' ? `${label}: ${m.reason.charAt(0).toLowerCase()}${m.reason.slice(1)}` : label);
      by.set(m.player, why);
    }
  }
  return [...by].map(([player, why]) => ({
    player,
    text: [
      ...(why.none.length ? [`No ${orList(why.none)} sim`] : []),
      ...(why.stale.length ? [`${andList(why.stale)} ${why.stale.length > 1 ? 'sims' : 'sim'} out of date`] : []),
      ...why.setup
    ].join('. ')
  }));
}

// A name can't carry a mention of its own.
const plain = (name: string) => name.replace(/[<>]/g, '');

// Discord refuses a message over 2,000 characters.
const MESSAGE_MAX = 1900;

// The post: one line per reason, tagging the raiders it fits. A raider with
// no Discord account on file is named instead, and so is each character of
// someone with two on the roster. Long ones go out as several messages.
export function reminderMessages(teamName: string, needs: Need[], anyDifficulty: boolean) {
  const count = needs.length;
  const perPerson = new Map<string, number>();
  for (const { player } of needs) {
    if (player.discordId) perPerson.set(player.discordId, (perPerson.get(player.discordId) ?? 0) + 1);
  }
  const who = ({ player }: Need) => {
    const name = plain(player.nickname ?? '').trim() || player.name_realm.split('-')[0];
    if (!player.discordId) return name;
    return `<@${player.discordId}>${perPerson.get(player.discordId)! > 1 ? ` (${player.name_realm.split('-')[0]})` : ''}`;
  };
  const byReason = new Map<string, string[]>();
  for (const need of needs) byReason.set(need.text, [...(byReason.get(need.text) ?? []), who(need)]);
  const lines = [
    `**${plain(teamName)}: ${count} ${count === 1 ? 'raider needs' : 'raiders need'} a sim**`,
    ...[...byReason].map(([reason, names]) => `${reason}: ${names.join(', ')}`),
    `Add one with \`/raider sim\`: a Raidbots droptimizer for DPS and tanks, a QE Live upgrade report for healers.${
      anyDifficulty ? ' One at any of these difficulties is enough.' : ''
    }`
  ];
  const contents: string[] = [];
  for (const line of lines) {
    // A line too long by itself breaks between names.
    let rest = line;
    while (rest) {
      const cut = rest.length <= MESSAGE_MAX ? rest.length : rest.lastIndexOf(' ', MESSAGE_MAX);
      const part = rest.slice(0, cut);
      rest = rest.slice(cut).trimStart();
      const last = contents.at(-1);
      if (last !== undefined && last.length + 1 + part.length <= MESSAGE_MAX) {
        contents[contents.length - 1] = `${last}\n${part}`;
      } else contents.push(part);
    }
  }
  return contents.map((content) => ({
    content,
    allowed_mentions: { parse: [], users: [...perPerson.keys()].filter((id) => content.includes(`<@${id}>`)) }
  }));
}

export type ReminderContext = { db: SimsReminderDb; discord: DiscordCall; now: Date };

async function remind(ctx: ReminderContext, r: SimsReminder): Promise<'posted' | 'nobody' | 'waiting'> {
  const { db, now } = ctx;
  const day = dueDay(r, now);
  if (!day || inQuietHours(r.quietHours, now)) return 'waiting';
  const [config, players, sims] = await Promise.all([db.teamConfig(r.teamId), db.players(r.teamId), db.sims(r.teamId)]);
  const needs = whoNeedsSims(players, sims, config, now);
  if (!needs.length) {
    await db.takeDay(r, day, false);
    return 'nobody';
  }
  // The channel must be in the team's own server (#1712).
  const channel = await ctx.discord('GET', `/channels/${r.channelId}`);
  if (channel.status !== 200 || channel.body?.guild_id !== r.serverId) {
    throw new Error(`channel not in the team's server, or the bot can't see it (${channel.status})`);
  }
  const settings = teamSimSettings(config)!;
  const messages = reminderMessages(r.teamName, needs, !settings.needEach && settings.difficulties.length > 1);
  const claim = await db.takeDay(r, day, true);
  if (!claim) return 'waiting';
  let sent = 0;
  try {
    for (const message of messages) {
      const res = await ctx.discord('POST', `/channels/${r.channelId}/messages`, message);
      if (res.status !== 200) throw new Error(`Discord answered ${res.status} to the post`);
      sent++;
    }
  } catch (err) {
    // Once people have been tagged the day stays taken: trying again would tag
    // them twice.
    if (!sent) await db.giveBack(r, claim);
    throw err;
  }
  return 'posted';
}

// The scheduled run: every team's reminder that is due. One failing does not
// stop the rest, and none of it fails the sheets and lineups run before it.
export async function sweepSimsReminders(ctx: ReminderContext): Promise<{ posted: number; failed: number }> {
  const counts = { posted: 0, failed: 0 };
  let reminders: SimsReminder[] = [];
  try {
    reminders = await ctx.db.reminders();
  } catch (err) {
    counts.failed++;
    console.error('sims reminder: reminders not read:', err instanceof Error ? err.message : err);
  }
  for (const r of reminders) {
    try {
      if ((await remind(ctx, r)) === 'posted') counts.posted++;
    } catch (err) {
      counts.failed++;
      console.error(`sims reminder: team ${r.teamId}:`, err instanceof Error ? err.message : err);
    }
  }
  return counts;
}
