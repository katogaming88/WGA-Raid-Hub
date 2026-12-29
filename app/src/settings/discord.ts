// Settings › Discord (#994): what each row and dialog says, worked out from the
// team's saved settings (team_discord_settings()) and what the discord-settings
// function read from Discord. No I/O here.

export type PostKind =
  'officer_requests' | 'mplus_requests' | 'rsvp_changes' | 'weekly_lineup' | 'sims_reminder' | 'mplus_groups';

export type DiscordPost = {
  kind: PostKind;
  channel_id: string | null;
  ping_role_id: string | null;
  last_posted_at: string | null;
  // The weekly lineup's day (0 is Sunday), time and zone (#1709).
  post_weekday?: number | null;
  // The sims reminder's days (#1891); its time and zone are the two below.
  post_weekdays?: number[] | null;
  post_time?: string | null;
  post_timezone?: string | null;
  // RSVP changes only (#1710): null posts each change as it happens.
  rsvp_when?: 'daily' | 'before_raid' | null;
  rsvp_time?: string | null;
  rsvp_timezone?: string | null;
  rsvp_hours?: number | null;
};

export type SignupSheet = {
  id: number;
  channel_id: string;
  raid_days: number[];
  keep_raids_posted: number | null;
  hours_before: number | null;
  ping_role_id: string | null;
  last_posted_at: string | null;
};

export type QuietHours = { start: string; end: string; timezone: string };

// What the bot does with a raid's posts once it has passed (#1825).
export type AfterRaid = 'finish' | 'delete';

export type DiscordSettings = {
  server_id: string | null;
  after_raid: AfterRaid;
  quiet_hours: QuietHours | null;
  posts: DiscordPost[];
  sheets: SignupSheet[];
};

export type ServerChannel = { id: string; name: string; category: string | null; missing: string[] };
export type ServerRole = { id: string; name: string };
// A category tickets can be made in, with what the bot still lacks there (#1814).
export type ServerCategory = { id: string; name: string; missing: string[] };
export type DiscordServer = {
  id: string;
  name: string | null;
  botIn: boolean;
  channels: ServerChannel[];
  categories: ServerCategory[];
  roles: ServerRole[];
};
export type GuildServer = { id: string; name: string; teams: string[] };
export type DiscordRead = {
  hasDiscord: boolean;
  // The servers the guild's other teams use, and which teams (#1728).
  servers: GuildServer[];
  server: DiscordServer | null;
};

// The kinds with a dialog on Settings › Discord. The sims reminder is set on
// Settings › Loot › Sims and only listed there.
export const POST_KINDS: { kind: PostKind; label: string; description: string; dialog: string }[] = [
  {
    kind: 'officer_requests',
    label: 'Officer requests',
    description: 'Applications, season signups and received-item requests',
    dialog: 'A post when someone applies, signs up for the season or asks to mark an item received.'
  },
  {
    kind: 'mplus_requests',
    label: 'M+ requests',
    description: 'Someone in full Mythic, max-upgraded gear asks to stop M+ for the season',
    dialog:
      'A post when a raider whose gear is all Mythic and fully upgraded asks not to need M+ for the rest of the season.'
  },
  {
    kind: 'mplus_groups',
    label: 'M+ groups',
    description: 'Someone starts an M+ group, with a button to ask to join',
    dialog:
      'A card when someone starts an M+ group on the site or in Discord: when, the keys, who is in it and who they still need, with a button to ask to join. The bot keeps it up to date.'
  },
  {
    kind: 'rsvp_changes',
    label: 'RSVP changes',
    description: 'Someone marks themselves late, tentative or out',
    dialog:
      'A post when someone marks themselves late, tentative or out. Answers for optional nights don’t post. Choose below whether each change posts as it happens or in a batch.'
  },
  {
    kind: 'weekly_lineup',
    label: 'Weekly lineup',
    description: 'The boss lineup for the coming raid week, once a week',
    dialog:
      'Once a week, at the day and time below, the boss lineup for the raid nights of the coming week. It updates when an officer changes the lineup, pinging nobody. A week with no lineup posts nothing.'
  }
];

// "Wednesdays at 6:00 PM Eastern time", for the weekly lineup's row.
export function lineupWhen(post: Pick<DiscordPost, 'post_weekday' | 'post_time' | 'post_timezone'>): string | null {
  if (post.post_weekday == null || !post.post_time) return null;
  return daysAt([post.post_weekday], post.post_time, post.post_timezone);
}

// "Mondays and Tuesdays at 6:00 PM Eastern time", for the sims reminder's row.
export function simsReminderWhen(
  post: Pick<DiscordPost, 'post_weekdays' | 'post_time' | 'post_timezone'>
): string | null {
  if (!post.post_weekdays?.length || !post.post_time) return null;
  return daysAt(post.post_weekdays, post.post_time, post.post_timezone);
}

function daysAt(days: number[], time: string, timezone: string | null | undefined): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const clock = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const zone = QUIET_ZONES.find((z) => z.id === timezone)?.label ?? timezone ?? '';
  return `${daysLabel(days)} at ${clock} ${zone}`.trim();
}

// "Once a day at 9:00 AM Eastern time", "3 hours before each raid", or null
// when each change posts as it happens, for the RSVP changes row.
export function rsvpWhen(
  post: Pick<DiscordPost, 'rsvp_when' | 'rsvp_time' | 'rsvp_timezone' | 'rsvp_hours'>
): string | null {
  if (post.rsvp_when === 'before_raid' && post.rsvp_hours) {
    return `${post.rsvp_hours === 1 ? '1 hour' : `${post.rsvp_hours} hours`} before each raid`;
  }
  if (post.rsvp_when === 'daily' && post.rsvp_time) {
    const [h = 0, m = 0] = post.rsvp_time.split(':').map(Number);
    const clock = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    const zone = QUIET_ZONES.find((z) => z.id === post.rsvp_timezone)?.label ?? post.rsvp_timezone ?? '';
    return `Once a day at ${clock} ${zone}`.trim();
  }
  return null;
}

// Days as the database keeps them (0 is Sunday), listed Monday first.
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "Tuesdays", "Thursdays and Sundays", "Mondays, Wednesdays and Fridays";
// "Thursday and Sunday" when not plural.
export function daysLabel(days: number[], plural = true): string {
  const names = DAY_ORDER.filter((d) => days.includes(d)).map((d) => DAY_NAMES[d] + (plural ? 's' : ''));
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export function sheetTiming(sheet: Pick<SignupSheet, 'keep_raids_posted' | 'hours_before'>): string {
  if (sheet.keep_raids_posted != null) {
    return sheet.keep_raids_posted === 1
      ? '1 raid posted at a time'
      : `${sheet.keep_raids_posted} raids posted at a time`;
  }
  return `${sheet.hours_before} hours before each raid`;
}

type HasChannels = Pick<DiscordServer, 'channels'>;

const channelOf = (server: HasChannels, id: string) => server.channels.find((c) => c.id === id);

// The channel's name as Discord has it now, or null when it is gone.
export function channelName(server: HasChannels, id: string): string | null {
  const channel = channelOf(server, id);
  return channel ? `#${channel.name}` : null;
}

export function roleName(server: DiscordServer, id: string): string | null {
  const role = server.roles.find((r) => r.id === id);
  return role ? `@${role.name}` : null;
}

// What is wrong with a picked channel, in words an officer can act on in
// Discord, or null when the bot can post there.
export function channelProblem(server: HasChannels, id: string): string | null {
  const channel = channelOf(server, id);
  if (!channel) return 'This channel no longer exists in the server. Pick another.';
  if (channel.missing.length === 0) return null;
  return `The bot can't post here. In Discord, choose Edit Channel, then Permissions, and add the WGA Raid Hub role with ${listOf(channel.missing)} on.`;
}

export function roleProblem(server: DiscordServer, id: string): string | null {
  return server.roles.some((r) => r.id === id) ? null : 'This role no longer exists in the server. Pick another.';
}

// "Phoenix and Immolation post here", under a server another team uses.
export function teamsThere(teams: string[]): string {
  if (teams.length === 0) return 'Another team in your guild posts here';
  return `${listOf(teams)} ${teams.length === 1 ? 'posts' : 'post'} here`;
}

function listOf(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// A row's right-hand summary: where it posts and whom it pings, or Off, or
// the one problem to fix first.
export function postSummary(
  server: DiscordServer,
  post: { channel_id: string | null; ping_role_id: string | null }
): { text: string; problem: boolean } {
  if (!post.channel_id) return { text: 'Off', problem: false };
  const channel = channelName(server, post.channel_id);
  if (!channel) return { text: 'Its channel no longer exists', problem: true };
  if (channelProblem(server, post.channel_id)) return { text: `The bot can't post in ${channel}`, problem: true };
  if (!post.ping_role_id) return { text: channel, problem: false };
  const role = roleName(server, post.ping_role_id);
  if (!role) return { text: `${channel}, its ping role no longer exists`, problem: true };
  return { text: `${channel}, pings ${role}`, problem: false };
}

// Which days are on another sheet than this one, and that sheet's channel.
export function takenDays(sheets: SignupSheet[], ownId: number | null): Map<number, string> {
  const taken = new Map<number, string>();
  for (const sheet of sheets) {
    if (sheet.id === ownId) continue;
    for (const day of sheet.raid_days) taken.set(day, sheet.channel_id);
  }
  return taken;
}

// The team's raid time zones, Eastern first: the ones the schedule offers.
export const QUIET_ZONES: { id: string; label: string }[] = [
  { id: 'America/New_York', label: 'Eastern time' },
  { id: 'America/Chicago', label: 'Central time' },
  { id: 'America/Denver', label: 'Mountain time' },
  { id: 'America/Los_Angeles', label: 'Pacific time' }
];

// Activity (#1711): what the bot posted for the team, from team_discord_activity().
export type ActivityRow = {
  id: number;
  kind: Exclude<PostKind, 'weekly_lineup' | 'sims_reminder'>;
  action:
    | 'signup'
    | 'addCharacter'
    | 'selfreceived'
    | 'bis'
    | 'mplus'
    | 'rsvp'
    | 'mainswap'
    | 'leave'
    | 'signupsClosed'
    | 'mplusGroup';
  status: 'queued' | 'posted' | 'skipped' | 'failed';
  attempts: number;
  at: string;
  error: string | null;
  channel_id: string | null;
};

export type Activity = { total: number; last_posted_at: string | null; rows: ActivityRow[] };

const ACTION_LABELS: Record<ActivityRow['action'], string> = {
  signup: 'Season signup',
  addCharacter: 'Character added',
  selfreceived: 'Received-item report',
  bis: 'BiS link',
  mplus: 'M+ request',
  rsvp: 'RSVP change',
  mainswap: 'Main change request',
  leave: 'Leave notice',
  signupsClosed: 'Signups closed',
  mplusGroup: 'New M+ group'
};

// "RSVP change, #phoenix-attendance", and what went wrong in words an officer
// can act on: a failed row says why, one still trying says so.
export function activityLine(
  row: ActivityRow,
  server: DiscordServer
): { text: string; detail: string | null; failed: boolean } {
  const channel = row.channel_id ? channelName(server, row.channel_id) : null;
  const text = channel ? `${ACTION_LABELS[row.action]}, ${channel}` : ACTION_LABELS[row.action];
  if (row.status === 'failed') {
    return { text, detail: `failed: ${row.error ?? 'unknown reason'}`, failed: true };
  }
  if (row.status === 'queued' && row.error) {
    return { text, detail: `trying again: ${row.error}`, failed: false };
  }
  if (row.status === 'queued') return { text, detail: 'waiting to post', failed: false };
  if (row.status === 'skipped') return { text, detail: `not posted: ${row.error ?? 'skipped'}`, failed: false };
  return { text, detail: null, failed: false };
}
