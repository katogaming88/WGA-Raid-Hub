// Officer Settings: Audit log (#1358, #1103 row 1), ported from
// js/tabs/tab-audit.js. Pure rules kept apart from the page (data resolution
// and rendering) so the detail-string formatting and search are tested
// without rendering.

import { calendarDay, formatInstantDate, isoDateLong } from '../lib/dates';

export type AuditEntry = {
  id: number;
  ts: string;
  changedBy: string;
  action: string;
  target: string;
  detail: string;
};

// Known short keys that don't title-case cleanly on their own (bis -> BiS,
// not Bis; mplus -> M+, not Mplus).
const DETAIL_LABELS: Record<string, string> = { bis: 'BiS', mplus: 'M+' };

export function humanizeAuditKey(key: string): string {
  if (DETAIL_LABELS[key]) return DETAIL_LABELS[key]!;
  const spaced = key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function humanizeAuditValue(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  // A diff value that's an array (bios lists, seasonHistory, raidProgression,
  // etc.) isn't meaningful to spell out item-by-item in a one-line summary.
  if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? '' : 's'}`;
  return String(v);
}

// Flattens nested objects to just their leaf key/value pairs -- a feature
// flag diff like {features: {bench: false}} renders as "Bench: Off" rather
// than repeating the (here, uninformative) parent key name.
function humanizeAuditEntries(obj: Record<string, unknown>, out: string[]): void {
  Object.keys(obj).forEach((k) => {
    const v = obj[k];
    if (v != null && typeof v === 'object' && !Array.isArray(v)) {
      humanizeAuditEntries(v as Record<string, unknown>, out);
    } else {
      out.push(`${humanizeAuditKey(k)}: ${humanizeAuditValue(v)}`);
    }
  });
}

export function formatAuditDetail(detail: unknown): string {
  if (detail == null) return '';
  if (typeof detail === 'string') return detail;
  const out: string[] = [];
  humanizeAuditEntries(detail as Record<string, unknown>, out);
  return out.join(', ');
}

export const AUDIT_PAGE_SIZE = 50;

// One page of a filtered list, clamped so a stale page number (a search that
// just shrank the list) never slices past the end.
export function paginateAuditEntries<T>(
  entries: T[],
  page: number,
  pageSize: number = AUDIT_PAGE_SIZE
): { rows: T[]; page: number; totalPages: number } {
  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
  const clamped = Math.min(Math.max(page, 0), totalPages - 1);
  return { rows: entries.slice(clamped * pageSize, clamped * pageSize + pageSize), page: clamped, totalPages };
}

// _renderAuditLog()'s search: case-insensitive across every visible column.
export function filterAuditEntries(entries: AuditEntry[], search: string): AuditEntry[] {
  const q = search.trim().toLowerCase();
  if (!q) return entries;
  return entries.filter(
    (e) =>
      e.changedBy.toLowerCase().includes(q) ||
      e.action.toLowerCase().includes(q) ||
      auditWords(e.action, e.target).toLowerCase().includes(q) ||
      e.target.toLowerCase().includes(q) ||
      e.detail.toLowerCase().includes(q)
  );
}

// What a row reads as (#1769): the stored action in plain words, with {who}
// where the raider's name goes. One not listed is turned round by its last
// word ("Nickname Changed" is "Changed the nickname for ...").
const WORDS: Record<string, string> = {
  'Loot Imported (RCLC)': 'Imported loot for {who}',
  'Pasted Loot Cleared': 'Cleared the pasted loot',
  'Loot Marked Received': 'Marked an item received for {who}',
  'Loot Reassigned': 'Gave an item to someone else',
  'Priority Order Saved': 'Saved a loot priority order',
  'Priority Order Saved (Heroic)': 'Saved a Heroic loot priority order',
  'Priority Order Saved (Mythic)': 'Saved a Mythic loot priority order',
  'Rare Item Set': 'Changed whether an item is rare',
  'Export String Generated': 'Made the RCLootCouncil string',
  'Self-Received Auto-Approved': '{who} marked an item received',
  'Self-Received Gear Sync': 'Found a new item in {who}’s gear',
  'Self-Received Approved': 'Approved a received item for {who}',
  'Self-Received Rejected': 'Turned down a received item for {who}',
  'Self-Received Deleted': 'Deleted a received item for {who}',
  'BiS Approved': 'Approved the BiS list for {who}',
  'BiS Rejected': 'Turned down the BiS list for {who}',
  'Wishlist Edit Enabled': 'Let {who} edit their wishlist',
  'Wishlist Edit Revoked': 'Stopped {who} editing their wishlist',
  'BiS Submission Enabled': 'Let {who} send a BiS list',
  'BiS Submission Revoked': 'Stopped {who} sending a BiS list',
  'Wishlist Editing Opened': 'Turned on wishlist editing',
  'Wishlist Editing Closed': 'Turned off wishlist editing',
  'Wishlist Unlocks Cleared': 'Turned off individual wishlist unlocks',
  'Player Added': 'Added {who} to the roster',
  'Player Removed': 'Took {who} off the roster',
  'Player Renamed': 'Renamed {who}',
  'Main Swap: Old Character Removed': 'Took {who} off the roster for their new main',
  'Not Welcome Back': 'Marked {who} not welcome back',
  'Welcome Back': 'Marked {who} welcome back',
  'Joined via Invite Link': '{who} joined with the invite link',
  'Joined Open Roster': '{who} joined the team',
  'Invite Link Reset': 'Reset the invite link',
  'Invite Link Revoked': 'Removed the invite link',
  'Sim Added': 'Added a sim for {who}',
  'Sim Removed': 'Removed a sim for {who}',
  'Find My Ticket Set': 'Changed the Find my ticket channel',
  'Name Created': 'Added a Member',
  'Name Claimed': 'Claimed their Member',
  'Name Assigned': 'Connected someone to a Member',
  'Name Claim Removed': 'Disconnected someone from a Member',
  'Name Renamed': 'Renamed a Member',
  'Name Deleted': 'Deleted a Member',
  'Attendance Status Set': 'Changed an attendance mark for {who}',
  'Attendance Refreshed (WCL)': 'Read attendance from Warcraft Logs',
  'Attendance Backfilled': 'Filled in the nights before {who} joined',
  'Report Excluded': 'Left a raid night out of attendance',
  'WCL Performance Refreshed': 'Read performance from Warcraft Logs',
  'M+ Exclusion Approved': 'Excused {who} from M+',
  'M+ Exclusion Rejected': 'Turned down an M+ exclusion for {who}',
  'Set Boss Group': 'Changed a boss in the default lineup',
  'Set Raid Night Lineup': 'Changed a raid night’s lineup',
  'Set Raider Order': 'Reordered raiders in the lineup',
  'Set Boss Cap': 'Changed how many raiders a boss takes',
  'Plan Raid Night': 'Picked a raid night’s bosses',
  'Skip Raid Night Boss': 'Skipped a boss for a raid night',
  'Unskip Raid Night Boss': 'Put a skipped boss back',
  'Skip Killed Boss': 'Skipped a boss already killed this week',
  'Officer Set RSVP': 'Answered for a raider',
  'Trial Thresholds Set': 'Changed when a trial is ready to promote',
  'Roster Targets Set': 'Changed the target roster sizes',
  'WarcraftLogs Guild URL Set': 'Changed the Warcraft Logs page',
  'Recruiting Spots Changed': 'Changed who the team is looking for',
  'Discord Post Set': 'Changed a Discord post',
  'Discord Signup Sheet Saved': 'Changed a raid night post',
  'Discord Signup Sheet Removed': 'Removed a raid night post',
  'Discord After Raid Set': 'Changed what happens to posts after a raid',
  'Discord RSVP Timing Set': 'Changed when RSVP changes post',
  team_setting_updated: 'Changed a team setting',
  team_role_granted: 'Gave someone a team role'
};

const VERBS: Record<string, string> = {
  Set: 'Changed',
  Enabled: 'Turned on',
  Disabled: 'Turned off',
  Revoked: 'Took away',
  Committed: 'Saved',
  Denied: 'Turned down',
  Rejected: 'Turned down'
};
// Names and short forms keep their capitals.
const KEPT = /^(Discord|Viserio|Heroic|Mythic|[^a-z]+|[A-Z][a-z]*[A-Z].*)$/;

// The stored action in plain words, without who it was about.
function auditPattern(action: string): string {
  if (WORDS[action]) return WORDS[action]!;
  const match = /^(.+) ([A-Z][a-z]+ed|Set|Paid)$/.exec(action);
  if (!match) return action;
  const thing = match[1]!
    .split(' ')
    .map((word) => (KEPT.test(word) ? word : word.toLowerCase()))
    .join(' ');
  return `${VERBS[match[2]!] ?? match[2]} ${thing.endsWith('s') ? '' : 'the '}${thing}`;
}

export function auditWords(action: string, who = ''): string {
  const pattern = auditPattern(action);
  if (pattern.includes('{who}')) return sentence(pattern.replace('{who}', who || 'a raider'));
  return who ? `${pattern} for ${who}` : pattern;
}

const KINDS: [kind: string, test: RegExp][] = [
  ['Discord', /^Discord|Find My Ticket/],
  ['BoE sales', /^BoE/],
  ['Attendance and M+', /Attendance|Report|M\+|Performance|Manual Score/],
  ['Raid nights and lineups', /Raid Night|Raid Schedule|Boss|Raider Order|RSVP|Leave|Raid Difficulty/],
  ['Loot and wishlists', /Loot|Priority|Self-Received|BiS|Wishlist|^Sim |Export String|Item Level/],
  ['Signups and recruiting', /Signup|Recruit/],
  [
    'Roster',
    /Player|Trial Status|Bench|Rotator|Backup|Spec|Class|Role|Nickname|Join|Note|^Name|Welcome|Roster Push|Main Swap|Officer Record|Rank/
  ]
];

export const auditKind = (action: string): string => KINDS.find(([, test]) => test.test(action))?.[0] ?? 'Settings';

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Drops ids (they mean nothing to a reader), what was there before a nested
// change, and empty lists.
function withoutIds(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, v]) =>
          !/(^|_)(ids?|key|code|self|linked|count)$/.test(key) &&
          !(key === 'from' && 'to' in value) &&
          !(Array.isArray(v) && v.length === 0)
      )
      .map(([key, v]) => [
        key,
        v && typeof v === 'object' && !Array.isArray(v) ? nested(v as Record<string, unknown>) : (v ?? 'none')
      ])
  );
}

// One setting's change, {from, to}, is what it is now.
const nested = (v: Record<string, unknown>) =>
  'to' in v && (v.to === null || typeof v.to !== 'object') ? (v.to ?? 'none') : withoutIds(v);

// The small print after the words.
export function auditDetail(detail: unknown): string {
  if (detail == null || typeof detail !== 'object' || Array.isArray(detail)) return formatAuditDetail(detail);
  const d = { ...(detail as Record<string, unknown>) };
  const parts: string[] = [];
  const take = (key: string) => {
    const value = d[key];
    delete d[key];
    return value;
  };
  if (typeof d.item === 'string') {
    parts.push(`${take('item')}${d.track ? ` (${take('track')})` : ''}`);
    if (d.source) parts.push(String(take('source')));
    if (typeof d.players === 'number') parts.push(`${d.players} ${take('players') === 1 ? 'raider' : 'raiders'}`);
  }
  for (const key of ['summary', 'season', 'name', 'label'])
    if (typeof d[key] === 'string') parts.push(String(take(key)));
  if (typeof d.boss === 'string') parts.push(String(take('boss')));
  if (typeof d.plan === 'string') parts.push(sentence(String(take('plan'))));
  if (typeof d.raid_date === 'string') parts.push(isoDateLong(String(take('raid_date'))));
  if (typeof d.expires_at === 'string') parts.push(`lasts until ${formatInstantDate(String(take('expires_at')))}`);
  if (Array.isArray(d.player_ids)) {
    parts.push(`${d.player_ids.length} in${Array.isArray(d.was) ? `, was ${d.was.length}` : ''}`);
    delete d.was;
  }
  if ('to' in d && 'from' in d && [d.to, d.from].every((v) => v == null || typeof v !== 'object')) {
    const [to, from] = [take('to'), take('from')].map((v) => (v == null ? 'none' : humanizeAuditValue(v)));
    // A Discord id.
    if (!/^\d{15,}$/.test(to!)) parts.push(`now ${to}, was ${from}`);
  }
  const rest = formatAuditDetail(withoutIds(d));
  if (rest) parts.push(rest);
  return parts.join(', ');
}

// One line of the page: one entry, or a run of the same change by the same
// person in one go (an import, a lineup set boss by boss), newest first.
export type AuditLine = AuditEntry[];
const BURST_GAP_MS = 10 * 60 * 1000;
const BURST_MIN = 3;

const dayKey = (ts: string) => new Date(ts).toDateString();

export function auditLines(entries: AuditEntry[]): AuditLine[] {
  const runs: AuditLine[] = [];
  for (const entry of entries) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (
      run &&
      last &&
      last.action === entry.action &&
      last.changedBy === entry.changedBy &&
      dayKey(last.ts) === dayKey(entry.ts) &&
      Date.parse(last.ts) - Date.parse(entry.ts) <= BURST_GAP_MS
    ) {
      run.push(entry);
    } else {
      runs.push([entry]);
    }
  }
  return runs.flatMap((run) => (run.length >= BURST_MIN ? [run] : run.map((entry) => [entry])));
}

// "Saved a loot priority order, 12 times": the words for a run, about nobody
// in particular unless every entry is about the same raider.
export function burstWords(line: AuditLine): string {
  const who = line.every((e) => e.target === line[0]!.target) ? line[0]!.target : '';
  return `${auditWords(line[0]!.action, who)}, ${line.length} times`;
}

// "Today, December 15", and the year once it isn't this one.
export function auditDayLabel(ts: string, now = new Date()): string {
  const day = new Date(ts);
  const label = calendarDay(day, 'long');
  if (day.toDateString() === now.toDateString()) return `Today, ${label.split(', ')[1]}`;
  return day.getFullYear() === now.getFullYear() ? label : `${label}, ${day.getFullYear()}`;
}

export function auditDays(lines: AuditLine[]): { day: string; ts: string; lines: AuditLine[] }[] {
  const days: { day: string; ts: string; lines: AuditLine[] }[] = [];
  for (const line of lines) {
    const ts = line[0]!.ts;
    const current = days.at(-1);
    if (current?.day === dayKey(ts)) current.lines.push(line);
    else days.push({ day: dayKey(ts), ts, lines: [line] });
  }
  return days;
}
