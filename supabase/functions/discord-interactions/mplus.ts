// /mplus start and /mplus find (#1889): the M+ groups page's groups from
// Discord. No I/O here: handler.ts reads and writes, and the database keeps
// the rules (start_mplus_group(), ask_mplus_join()).
//
// Every time in a reply is a Discord timestamp, which each reader sees in
// their own zone. Discord never says which zone a raider is in, so the time
// box and the button labels use the team's raid zone and name it.
import {
  ARMOR_BY_CLASS,
  GROUP_SIZE,
  type MplusRole,
  type Places,
  REMIND_MINUTES,
  ROLES,
  keyLabel,
  neededLabel,
  placesOpen,
  remindLabel,
  roleOfSpec
} from '../_shared/mplus.ts';
import type { DmChecks } from '../_shared/dm.ts';
import { isoDate, weekdayOf, zonedTimeToUtc } from '../_shared/time.ts';
import { readDay } from './leave.ts';

export const ASK_PREFIX = 'mplus-ask:';
export const JOIN_PREFIX = 'mplus-join:';
export const REMIND_PREFIX = 'mplus-remind:';
export const DEFAULT_ZONE = 'America/New_York';
export const MPLUS_NOTE_MAX = 200;
const BLUE = 0x5b8cff;

export type GroupMember = {
  player_id: number;
  role: MplusRole;
  status: 'requested' | 'member' | 'declined';
  name: string;
  className: string | null;
};
export type Group = {
  id: number;
  teamId: number;
  leader_player_id: number;
  startsAt: string;
  dungeon: string | null;
  key_min: number;
  key_max: number | null;
  need_tank: number;
  need_healer: number;
  need_dps: number;
  armor: string | null;
  note: string | null;
  members: GroupMember[];
};
export type NewGroup = {
  playerId: number;
  role: MplusRole;
  startsAt: string;
  dungeonId: number | null;
  keyMin: number;
  keyMax: number | null;
  places: Places;
  armor: string | null;
  note: string | null;
  remind: number | null;
};
export type Saved<T> = { ok: true; value: T } | { ok: false; message: string };

export interface MplusDb extends DmChecks {
  // Null when the team has M+ switched off; else its raid nights' time zone and
  // the M+ groups page's address without the host.
  team(teamId: number): Promise<{ zone: string; path: string } | null>;
  // The season's dungeons.
  dungeons(): Promise<{ id: number; name: string }[]>;
  // The role each character's spec plays, as classes_specs has it.
  roles(playerIds: number[]): Promise<Map<number, string | null>>;
  // The team's groups still to come, soonest first; and one group.
  groups(teamId: number): Promise<Group[]>;
  group(groupId: number): Promise<Group | null>;
  // discord_start_mplus_group(), discord_request_mplus_join() and
  // discord_set_mplus_reminder(): a refusal comes back worded for people.
  start(discordId: string, group: NewGroup): Promise<Saved<number>>;
  ask(discordId: string, groupId: number, playerId: number, role: string, remind: number | null): Promise<Saved<null>>;
  setReminder(discordId: string, groupId: number, playerId: number, minutes: number | null): Promise<Saved<null>>;
}

export const MPLUS_OFF = (team: string) => `${team} has M+ turned off on Raid Hub.`;
export const BAD_DAY = (typed: string) =>
  `Couldn't read "${typed}" as a day to come. Pick one from the list, or type it like Sat or Dec 30.`;
export const BAD_TIME = (typed: string) =>
  `Couldn't read "${typed}" as a time. Pick one from the list, or type it like 8pm or 7:30pm.`;
export const OTHER_ZONE = (typed: string, zone: string) =>
  `"${typed}" isn't in this team's time zone, ${zone}. Pick the time again from the list.`;
export const PASSED = 'That time has already passed. Pick a later one.';
export const PICK_CHARACTER = 'You have more than one character on this team. Pick one in the character box.';
export const NOT_YOURS = "That isn't one of your characters on this team. Pick one in the character box.";
export const BAD_DUNGEON =
  "That isn't one of this season's dungeons. Pick one from the list, or leave the box out for any.";
export const GONE = "That group isn't there any more.";
export const STARTED = 'That group has already started.';
export const FULL = 'That group is full now.';
export const ALREADY = 'Your characters on this team are already in that group or have asked to join it.';
export const UNSURE =
  'Something went wrong, and it may have saved anyway. Look at the M+ groups page or `/mplus find` before you try again.';

// ── When ──────────────────────────────────────────────────────────────────

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const addDays = (day: string, n: number) => isoDate(new Date(Date.parse(day + 'T00:00:00Z') + n * 86_400_000));
const todayIn = (now: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(now);

// "Sat", "Saturday"; -1 when it names no day.
const weekdayNamed = (word: string) =>
  word.length >= 3 ? WEEKDAYS.findIndex((w) => w.startsWith(word.toLowerCase())) : -1;

function dayOf(typed: string, today: string): string | null {
  const t = typed.toLowerCase();
  if (t === 'today' || t === 'tonight') return today;
  if (t === 'tomorrow') return addDays(today, 1);
  const weekday = weekdayNamed(t);
  if (weekday >= 0) return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
  // "Mon Dec 28", as the list writes it: the two have to agree.
  const both = /^([a-z]+) (.+)$/.exec(t);
  const named = both ? weekdayNamed(both[1]) : -1;
  // Today or later: "Jan 3" typed in December is next January.
  const day = readDay(named >= 0 ? both![2] : typed, today, today);
  return day && named >= 0 && weekdayOf(day) !== named ? null : day;
}

// "8pm", "8:30 pm", "20:00", "8": with no am or pm, an evening hour.
function timeOf(typed: string): string | null {
  const m = /^(\d{1,2})(?::(\d{2}))? ?(am|pm)?$/i.exec(typed);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (min > 59 || h > 23 || (m[3] && (h < 1 || h > 12))) return null;
  const half = m[3]?.toLowerCase() ?? (h >= 1 && h <= 11 ? 'pm' : null);
  if (half === 'pm' && h < 12) h += 12;
  if (half === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

const tidy = (typed: string) => typed.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();

// When a run starts, from the day and time boxes as picked, typed or edited;
// or what to tell them. A time zone at the end, as the list writes it, has to
// be the team's own: "8pm PST" on an Eastern team is refused, never read as
// 8pm Eastern.
export function readStart(typedDay: string, typedTime: string, now: Date, zone: string): Date | string {
  const today = todayIn(now, zone);
  const day = dayOf(tidy(typedDay), today);
  if (!day || day < today) return BAD_DAY(typedDay);
  const t = tidy(typedTime);
  const [, clock, typedZone] = /^(.*(?:\d|[ap]m)) ?(?![ap]m$)([a-z]{2,5}|gmt[+-][\d:]+)$/i.exec(t) ?? [];
  const time = timeOf(clock ?? t);
  if (!time) return BAD_TIME(typedTime);
  const at = zonedTimeToUtc(day, time, zone);
  const names = zoneNames(at, zone);
  if (typedZone && !names.includes(typedZone.toUpperCase())) return OTHER_ZONE(typedTime, names[0]);
  return at > now ? at : PASSED;
}

// What the zone is called, that day's name first: EST, EDT and ET for New York
// in winter. January's and July's both count, so a time picked before the day
// still reads once the clocks have changed.
// ponytail: 1-2am on the night the clocks go back is read as the first of the two.
const zoneNames = (at: Date, zone: string) =>
  [at, ...[0, 6].map((month) => new Date(Date.UTC(at.getUTCFullYear(), month, 15)))].flatMap((when) =>
    (['short', 'shortGeneric'] as const).map(
      (timeZoneName) =>
        new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName })
          .formatToParts(when)
          .find((p) => p.type === 'timeZoneName')!.value
    )
  );

const labelIn = (at: Date, zone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', ...options }).format(at);

export const TYPE_A_DAY = [{ name: 'Type a day, like Sat or Dec 30', value: '?' }];
export const TYPE_A_TIME = [{ name: 'Type a time, like 8pm', value: '?' }];

// The day box: the coming week, or the day that was typed read back.
export function dayChoices(typed: string, now: Date, zone: string): { name: string; value: string }[] {
  const today = todayIn(now, zone);
  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));
  const label = (day: string, year?: 'numeric') =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year
    }).format(new Date(day + 'T00:00:00Z'));
  const named = (day: string) => {
    if (day === today) return 'Today';
    if (day === week[1]) return 'Tomorrow';
    // With its year when it would read as another one without.
    return dayOf(tidy(label(day)), today) === day ? label(day) : label(day, 'numeric');
  };
  const choice = (day: string) => ({ name: named(day), value: day });
  const day = dayOf(tidy(typed), today);
  if (day && day >= today) return [choice(day)];
  const fits = week.map(choice).filter((c) => c.name.toLowerCase().includes(typed.trim().toLowerCase()));
  return fits.length ? fits : TYPE_A_DAY;
}

// Noon to 11:30 PM. Midnight is left out: it is the start of the day picked,
// not the end of its evening.
const HALF_HOURS = Array.from({ length: 24 }, (_, n) => `${12 + Math.floor(n / 2)}:${n % 2 ? '30' : '00'}`);

// The time box: every half hour still to come on the day picked, or what was
// typed read back, then the half hours that start with it.
export function timeChoices(
  typed: string,
  typedDay: string,
  now: Date,
  zone: string
): { name: string; value: string }[] {
  // Before a readable day is picked the times still list, as today's.
  const today = todayIn(now, zone);
  const picked = dayOf(tidy(typedDay), today);
  // Sent as it reads, so am or pm and the zone come back with it.
  const choice = (time: string) => {
    const name = tidy(labelIn(zonedTimeToUtc(picked ?? today, time, zone), zone, { timeZoneName: 'short' }));
    return { name, value: name };
  };
  const toCome = (time: string) => !picked || zonedTimeToUtc(picked, time, zone) > now;
  const exact = timeOf(tidy(typed));
  const fits = HALF_HOURS.filter((time) => time !== exact && choice(time).name.startsWith(tidy(typed).toUpperCase()));
  const times = (exact ? [exact, ...fits] : fits).filter(toCome).map(choice);
  return times.length ? times : TYPE_A_TIME;
}

// ── The places box ────────────────────────────────────────────────────────

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Every mix of at most one tank and one healer that fits beside the leader,
// fullest first. The page takes the rest.
export const PLACE_CHOICES: { name: string; value: string }[] = [0, 1]
  .flatMap((tank) => [0, 1].flatMap((healer) => [0, 1, 2, 3].map((dps) => ({ tank, healer, dps }))))
  .filter((p) => p.tank + p.healer + p.dps <= GROUP_SIZE - 1)
  .sort((a, b) => b.tank + b.healer + b.dps - (a.tank + a.healer + a.dps) || b.dps - a.dps)
  .map((p) => ({ name: capital(neededLabel(p)) || 'Nobody', value: `${p.tank}-${p.healer}-${p.dps}` }));

export function readPlaces(value: string | undefined): Places | null {
  const m = /^(\d)-(\d)-(\d)$/.exec(value ?? '');
  return m ? { tank: +m[1], healer: +m[2], dps: +m[3] } : null;
}

// ── What it says ──────────────────────────────────────────────────────────

const stamp = (startsAt: string) => `<t:${Math.floor(Date.parse(startsAt) / 1000)}:F>`;
const people = (g: Group) => g.members.filter((m) => m.status === 'member');
const leaderName = (g: Group) => g.members.find((m) => m.player_id === g.leader_player_id)?.name ?? 'the leader';
const run = (g: Pick<Group, 'dungeon' | 'key_min' | 'key_max'>) => `${g.dungeon ?? 'Any dungeon'}, ${keyLabel(g)}`;
export const isFull = (g: Group) => people(g).length >= GROUP_SIZE;

// This raider's characters that could ask: none once one of them is in.
export function mayAsk<P extends { id: number }>(g: Group, own: P[]): P[] {
  const status = new Map(g.members.map((m) => [m.player_id, m.status]));
  if (own.some((p) => status.get(p.id) === 'member')) return [];
  return own.filter((p) => status.get(p.id) !== 'requested');
}

const button = (label: string, customId: string, style: number) => ({
  type: 2,
  style,
  label: label.slice(0, 80),
  custom_id: customId
});
const rows = (buttons: unknown[]) =>
  Array.from({ length: Math.ceil(buttons.length / 5) }, (_, n) => ({
    type: 1,
    components: buttons.slice(n * 5, n * 5 + 5)
  }));

// The reminder menu under a reply; the choice saves by itself.
const remindMenu = (groupId: number, playerId: number, minutes: number | null) => ({
  type: 1,
  components: [
    {
      type: 3,
      custom_id: `${REMIND_PREFIX}${groupId}:${playerId}`,
      options: [
        { label: 'No reminder', value: '0', default: minutes === null },
        ...REMIND_MINUTES.map((m) => ({
          label: `Message me ${remindLabel(m)} before`,
          value: String(m),
          default: minutes === m
        }))
      ]
    }
  ]
});

// canDm: whether the bot can message them; null when that isn't known.
export function remindLine(minutes: number | null, canDm: boolean | null, ifAccepted?: string): string {
  if (minutes === null) return "No reminder: the bot won't message you before the run.";
  if (canDm === false) {
    return "The bot can't message you, so a reminder won't reach you. In Discord, open this server's Privacy Settings and turn on Direct Messages.";
  }
  const line = `${ifAccepted ? `If ${ifAccepted} accepts, you'll` : "You'll"} get a direct message ${remindLabel(minutes)} before`;
  return canDm ? `${line}.` : `${line}, if the bot can message you. It couldn't check just now.`;
}

export function startedMessage(input: {
  teamName: string;
  groupId: number;
  group: NewGroup;
  dungeon: string | null;
  canDm: boolean | null;
  link: string | null;
}) {
  const { group: g } = input;
  const wanted = neededLabel(g.places);
  const what = [
    run({ dungeon: input.dungeon, key_min: g.keyMin, key_max: g.keyMax }),
    ...(wanted ? [`needs ${wanted}`] : []),
    ...(g.armor ? [`${g.armor} preferred`] : [])
  ].join(', ');
  return {
    content: [
      `Your group is up for **${input.teamName}**: ${stamp(g.startsAt)}. ${what}.`,
      remindLine(g.remind, input.canDm),
      ...(input.link ? [`Accept or decline people on the [M+ groups page](<${input.link}>).`] : [])
    ].join('\n'),
    components: [remindMenu(input.groupId, g.playerId, g.remind)]
  };
}

// Discord's cap is 4,096 characters and five rows of five buttons; this many
// groups fit both.
const SHOWN = 8;

export function findMessage(
  teamName: string,
  groups: Group[],
  own: { id: number }[],
  zone: string,
  link: string | null
) {
  const page = link ? `[M+ groups page](<${link}>)` : 'M+ groups page';
  if (!groups.length) {
    return {
      content: `**${teamName}** has no M+ groups coming up. Start one with \`/mplus start\` or on the ${page}.`
    };
  }
  const mine = new Set(own.map((p) => p.id));
  // Groups with room come first, then full ones this raider is in, then the
  // rest; those shown stay in start order.
  const rank = (g: Group) => (!isFull(g) ? 0 : g.members.some((m) => mine.has(m.player_id)) ? 1 : 2);
  const first = new Set([...groups].sort((a, b) => rank(a) - rank(b)).slice(0, SHOWN));
  const shown = groups.filter((g) => first.has(g));
  const lines = shown.map((g) => {
    const wanted = neededLabel(placesOpen(g, g.members));
    const status = g.members.filter((m) => mine.has(m.player_id)).map((m) => m.status);
    const you = mine.has(g.leader_player_id)
      ? "You're leading this one"
      : status.includes('member')
        ? "You're in this one"
        : status.includes('requested')
          ? `You asked to join; ${leaderName(g)} hasn't answered yet`
          : status.includes('declined')
            ? `${leaderName(g)} declined your last request`
            : null;
    const inIt = people(g)
      .sort((a, b) => Number(b.player_id === g.leader_player_id) - Number(a.player_id === g.leader_player_id))
      .map((m) => `${m.name} (${[m.role, m.className && ARMOR_BY_CLASS[m.className]].filter(Boolean).join(', ')})`);
    return [
      `**${stamp(g.startsAt)}**: ${run(g)}`,
      [
        isFull(g) ? 'Full' : wanted ? `Needs ${wanted}` : `${people(g).length} of ${GROUP_SIZE}`,
        ...(g.armor ? [`${g.armor} preferred`] : []),
        `led by ${leaderName(g)}`
      ].join(' · '),
      `In it: ${inIt.join(', ')}`,
      ...(g.note ? [`"${g.note}"`] : []),
      ...(you ? [`*${you}*`] : [])
    ].join('\n');
  });
  if (groups.length > shown.length) lines.push(`And ${groups.length - shown.length} more on the ${page}.`);
  const open = shown.filter((g) => !isFull(g) && mayAsk(g, own).length);
  return {
    embeds: [
      {
        color: BLUE,
        title: `${teamName} M+ groups (${groups.filter((g) => !isFull(g)).length} open)`,
        description: lines.join('\n\n')
      }
    ],
    components: rows(
      open.map((g, n) =>
        button(
          `Ask to join ${labelIn(new Date(g.startsAt), zone, { weekday: 'short', timeZoneName: 'short' })}`,
          ASK_PREFIX + g.id,
          n === 0 ? 1 : 2
        )
      )
    )
  };
}

// Which character and role: a button for each, the role its spec plays in blue.
export function askMessage(g: Group, own: { id: number; name: string; role: string | null }[]) {
  return {
    content: `${stamp(g.startsAt)}: ${run(g)}, led by ${leaderName(g)}.\nWho would you bring?`,
    // Discord's five rows; the page has the rest.
    components: own.slice(0, 5).map((p) => ({
      type: 1,
      components: ROLES.map((role) =>
        button(`${p.name}: ${role}`, `${JOIN_PREFIX}${g.id}:${p.id}:${role}`, roleOfSpec(p.role) === role ? 1 : 2)
      )
    }))
  };
}

export function askedMessage(
  g: Group,
  playerId: number,
  name: string,
  role: string,
  remind: number,
  canDm: boolean | null
) {
  return {
    content: [
      `Asked to join with **${name}** as ${role}: ${stamp(g.startsAt)}, ${run(g)}. ${leaderName(g)} accepts or declines on the site.`,
      remindLine(remind, canDm, leaderName(g))
    ].join('\n'),
    components: [remindMenu(g.id, playerId, remind)]
  };
}
