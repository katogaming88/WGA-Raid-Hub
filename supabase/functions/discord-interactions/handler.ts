// discord-interactions (#998): Discord's Interactions Endpoint URL for the
// Raid Hub bot. Discord sends each slash command here as a signed POST, so
// no process has to hold a gateway connection open.
//
// - Every request's Ed25519 signature is checked against DISCORD_PUBLIC_KEY
//   before anything else; a bad or missing one is a 401 with no body and no
//   read. Discord drops an endpoint that accepts a bad signature.
// - PING answers PONG.
// - A command that does work answers "thinking" at once and does the work
//   after, under waitUntil, then edits that answer. Discord gives 3 seconds
//   for the first answer and 15 minutes for the edit.
//
// The recruiting card's and trial message's buttons (#1542) are recruit.ts's.
//
// Commands (#961): /help, /raider me, /raider schedule, /raider leave (#1985),
// /raider received (#1744), /raider sim (#1891), /boe found (#1745),
// /mplus start and /mplus find (#1889), /officer nudge-missing and /officer invite. The signup sheet's Refresh button (#960)
// and its "Set your status" dropdown and note pop-up (#983) land here too:
// Discord sends a press to the application that posted the message, and
// discord-bot-webhook posts the sheet as this bot.
//
// handle() takes its reads, its fetch, its environment and its waitUntil as
// an argument (#1006); deps.ts supplies the real ones and index.ts serves it.
import {
  type NudgeCategory,
  type WishlistSetupStatusRow,
  nudgeCandidatesFromRows,
  nudgeEmbed,
  summaryEmbed
} from './nudge.ts';
import {
  CLEAR,
  NOTE_PREFIX,
  PASSED_AFTER_MS,
  REFRESH_PREFIX,
  STATUS_PREFIX,
  type DiscordFile,
  type SheetDb,
  WANTS_NOTE,
  refreshSheet,
  startsAt
} from '../_shared/signup-sheet.ts';
import { discordRequestBody } from '../_shared/discord-text.ts';
import { type LineupDb, postLineupNow } from '../_shared/lineup-post.ts';
import {
  MISSING_COOLDOWN,
  REMIND_PREFIX,
  NOT_OPEN,
  type MissingSignups,
  missingEmbed,
  reminderEmbed,
  reminderSummary
} from './missing.ts';
import type { Picture } from '../_shared/sheet-picture.ts';
import { isoDate } from '../_shared/time.ts';
import { type Award, type HelpTeam, type Signup, counted, helpMessage, meMessage, scheduleMessage } from './raider.ts';
import { teamSimSettings } from '../_shared/sim-settings.ts';
import {
  checkReport,
  isCharacter,
  type ParsedReport,
  parseSimLink,
  readReport as readSimReport
} from '../_shared/sims.ts';
import {
  NO_SIMS_HERE,
  type SavedSim,
  type SimItem,
  simMessage,
  type SimSaved,
  simsField,
  type SimTeam,
  topUpgrades
} from './sim.ts';
import { type BoeReport, type BoeResult, BOE_UNSURE, boeMessage, nameChoices, plain, readBoeReport } from './boe.ts';
import {
  type ReceivedItem,
  type ReceivedReport,
  type ReceivedResult,
  TEAM_FIRST,
  TYPE_TO_SEARCH,
  itemChoices,
  readReport,
  receivedMessage
} from './received.ts';
import { checkDm } from '../_shared/dm.ts';
import { REMIND_DEFAULT, REMIND_MINUTES, roleOfSpec, usualPlaces } from '../_shared/mplus.ts';
import { ASK_PREFIX, type Group, isFull } from '../_shared/mplus-group.ts';
import {
  ALREADY,
  BAD_DUNGEON,
  DEFAULT_ZONE,
  FULL,
  GONE,
  JOIN_PREFIX,
  MPLUS_OFF,
  type MplusDb,
  type NewGroup,
  NOT_YOURS,
  PICK_CHARACTER,
  REMIND_PREFIX as MPLUS_REMIND_PREFIX,
  STARTED,
  UNSURE,
  askMessage,
  askedMessage,
  findMessage,
  mayAsk,
  readPlaces,
  readStart,
  remindLine,
  startedMessage,
  dayChoices,
  timeChoices
} from './mplus.ts';
import { type RecruitDb, handleRecruit } from './recruit.ts';
import {
  BAD_DAY,
  LEAVE_EDIT_PREFIX,
  LEAVE_END_PREFIX,
  LEAVE_ENDED,
  LEAVE_SAVED,
  LEAVE_SAVE_PREFIX,
  LEAVE_SET_PREFIX,
  type Leave,
  current,
  leaveMessage,
  leaveModal,
  leaveRefusal,
  readDay
} from './leave.ts';
import { VERSION } from './version.ts';

export type Team = { id: number; name: string };
// The Raid Hub person behind a Discord account, as seen from one team.
export type Member = {
  personId: number;
  authUserId: string | null;
  // On the team's roster: an unarchived team member, any rank.
  onTeam: boolean;
  // Their characters on the team, archived ones too (items received counts all).
  players: { id: number; nameRealm: string; archived: boolean }[];
};

export interface InteractionsDb {
  // The teams whose Discord server is this one, by name.
  teamsInServer(serverId: string): Promise<Team[]>;
  setupStatus(teamId: number): Promise<WishlistSetupStatusRow[]>;
  // The categories each of these users was nudged about since this time.
  nudgedSince(
    discordIds: string[],
    since: Date
  ): Promise<{ discordId: string; category: NudgeCategory | typeof MISSING_COOLDOWN }[]>;
  recordNudge(discordId: string, categories: (NudgeCategory | typeof MISSING_COOLDOWN)[]): Promise<void>;
  // The team's active roster and who has a live signup for the season open
  // for signups; null when none is open.
  missingSignups(teamId: number): Promise<MissingSignups>;
  // Whether the Raid Hub person with this Discord account holds this team
  // permission on the team, by their rank there (owners hold every one).
  hasTeamPermission(discordId: string, teamId: number, permission: string): Promise<boolean>;
  // The person with this Discord account; null when no profile has it.
  member(discordId: string, teamId: number): Promise<Member | null>;
  // Their signup for the team's season open for signups; null when none is.
  signup(member: Member, teamId: number): Promise<Signup>;
  // These characters' awards this season, and the team's saved response list.
  awards(teamId: number, playerIds: number[]): Promise<{ awards: Award[]; list: unknown }>;
  // discord_set_rsvp(): the raider's own answer for one raid night, null to
  // clear it. Answers null when saved, else the database's refusal.
  setRsvp(
    discordId: string,
    teamId: number,
    raidDate: string,
    status: string | null,
    note: string | null
  ): Promise<string | null>;
  // The team's invite code, when it has one that hasn't run out.
  inviteCode(teamId: number): Promise<string | null>;
  // The kinds of post the team has a channel for.
  posts(teamId: number): Promise<{ kind: string; channelId: string }[]>;
  // The person's leave on the team, ended or not; null when they have none (#1985).
  leave(personId: number, teamId: number): Promise<Leave | null>;
  // discord_set_leave() and discord_end_leave(): the raider's own leave.
  // Answer null when saved, else the database's refusal.
  setLeave(
    discordId: string,
    teamId: number,
    from: string,
    until: string | null,
    reason: string
  ): Promise<string | null>;
  endLeave(discordId: string, teamId: number): Promise<string | null>;
  // /raider received (#1744): the raider's wishlist items while nothing is
  // typed, else the season's items with that in their name; at most 25.
  receivedItems(discordId: string, teamId: number, search: string): Promise<ReceivedItem[]>;
  // discord_submit_self_received(): their own character's report.
  submitReceived(discordId: string, teamId: number, report: ReceivedReport): Promise<ReceivedResult>;
  // /raider sim (#1891): the team's settings with these characters' roster
  // specs, their saved sims, and item names by Wowhead id.
  simTeam(teamId: number, playerIds: number[]): Promise<SimTeam>;
  savedSims(playerIds: number[]): Promise<SavedSim[]>;
  simItems(wowIds: number[]): Promise<SimItem[]>;
  // discord_save_sims(): every difficulty in the report, for one of their own
  // characters.
  saveSims(
    discordId: string,
    teamId: number,
    playerId: number,
    specId: number,
    report: ParsedReport
  ): Promise<SimSaved>;
  // /boe found (#1745): this season's BoEs, and the raider's own characters,
  // the ones on the team first.
  boeItems(): Promise<string[]>;
  boeCharacters(discordId: string, teamId: number): Promise<string[]>;
  // discord_submit_boe_found(): a find by one of their own characters.
  submitBoe(discordId: string, teamId: number, report: BoeReport): Promise<BoeResult>;
  // The usual found post, by boe-webhook, which posts a find once.
  announceBoe(id: number): Promise<void>;
}

export type Env = { get(name: string): string | undefined };

export type Deps = {
  fetch: typeof fetch;
  env: Env;
  db: InteractionsDb;
  sheets: SheetDb;
  // The signup sheet's picture (#983); left out, sheets are text.
  drawPicture?: (picture: Picture) => Promise<Uint8Array>;
  // /officer post lineup (#1709): the lineup reads, and how its grid is drawn.
  lineups?: LineupDb;
  drawSvg?: (svg: string) => Promise<Uint8Array>;
  // The recruiting buttons (#1542): the recruit record's reads and the bot_* actions.
  recruits?: RecruitDb;
  // M+ groups (#1889).
  mplus?: MplusDb;
  waitUntil(work: Promise<unknown>): void;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
};

export const API = 'https://discord.com/api/v10';
export const COOLDOWN_MS = 24 * 60 * 60 * 1000;

// Discord's numbers.
const PING = 1;
const COMMAND = 2;
const BUTTON = 3;
const AUTOCOMPLETE = 4;
const MODAL_SUBMIT = 5;
const PONG = 1;
const MESSAGE = 4;
const DEFERRED_MESSAGE = 5;
const DEFERRED_UPDATE = 6;
const CHOICES = 8;
const MODAL = 9;
const EPHEMERAL = 1 << 6;

export const NOT_IN_SERVER = 'This command works in a server channel only.';
export const NO_TEAMS = "No team has set this Discord server on Settings › Discord, so there's nobody to check.";
export const PICK_TEAM = 'This server has more than one team. Pick one in the team box.';
// An officer command with no team picked, from someone who may use it on none (#2294).
export const NO_TEAM_ALLOWED =
  "You can't use this command for any of this server's teams. If you're an officer of one, make sure this Discord account is the one on your Raid Hub profile.";
export const UNKNOWN_TEAM = "That team isn't one of this server's teams.";
export const UNKNOWN_COMMAND = "This bot doesn't know that command yet.";
// Who may nudge: the team's Manage loot and View loot permissions, both
// officers' by default; the summary names who is missing loot setup, which
// is a View loot read. Discord's own command setting is only a default a
// server admin can open to any role, so the function checks again
// (CodeRabbit on #1743).
export const NUDGE_PERMISSIONS = ['manage_loot', 'view_loot'];
export const NOT_ALLOWED = (team: string) =>
  `Only people who manage loot for ${team} on Raid Hub can nudge its raiders. If that's you, make sure this Discord account is the one on your Raid Hub profile.`;
export const FAILED = "Couldn't finish the check. Nobody past the ones listed was nudged; try again in a minute.";
export const BROKE = 'Something went wrong reading Raid Hub. Try again in a minute.';
export const NO_PROFILE = (siteUrl?: string) =>
  `This Discord account isn't on a Raid Hub profile yet. Sign in${siteUrl ? ` at ${siteUrl}` : ''} with Discord to claim yours.`;
export const NOT_ON_TEAM = (team: string) =>
  `You're not on ${team}'s roster on Raid Hub. If you should be, ask one of its officers.`;
// /officer missing-signups (#990): whoever manages the team's signups.
export const MISSING_PERMISSION = 'manage_signups';
export const MISSING_NOT_ALLOWED = (team: string) =>
  `Only people who can manage ${team}'s signups on Raid Hub can see who hasn't signed up.`;
// Who may post the invite link: whoever can see it on the site, by the
// team's Edit roster permission (team_invite_links' read rule).
export const INVITE_PERMISSION = 'edit_roster';
export const INVITE_NOT_ALLOWED = (team: string) =>
  `Only people who can edit ${team}'s roster on Raid Hub can post its invite link.`;
export const NO_INVITE = (team: string) =>
  `${team} has no invite link right now. An officer can make one on Settings › Invite link.`;
export const INVITE_POSTED = (team: string) => `Posted ${team}'s invite link in this channel.`;
// The signup sheet's dropdown (#983): what the raider is told.
export const NOTE_MAX = 200;
export const RAID_OVER = "This raid is over, so its answers can't be changed from Discord any more.";
export const NO_RAID = 'There is no raid that night any more.';
export const NO_CHARACTER =
  "You don't have a character on this team's roster on Raid Hub. If you should, ask one of its officers.";
export const BENCH = "You're on the bench, so there's nothing to answer for a normal raid night.";
export const ATTENDING_OPTIONAL = 'Attending is only for optional raid nights.';
// An answer the team turned off after the sheet was posted (#1932).
export const ANSWER_OFF = 'Your team no longer offers that answer. Press Refresh on the sheet and pick another.';
export const NOTE_REQUIRED = 'A note is required so officers know why. Pick the answer again and add one.';
export const SAVED = (status: string, day: string) => `Saved: **${status}** for ${day}.`;
export const CLEARED = (day: string, optional: boolean) =>
  `Cleared: you're back to ${optional ? 'no answer' : 'Present'} for ${day}.`;
// /officer post lineup (#1709): whoever manages the team's raid schedule.
export const LINEUP_PERMISSION = 'edit_schedule';
export const LINEUP_NOT_ALLOWED = (team: string) =>
  `Only people who can edit ${team}'s raid schedule on Raid Hub can post its lineup.`;
export const LINEUP_NOT_SET = (team: string) =>
  `${team} has no lineup channel yet. An officer can pick one on Settings › Discord, under Weekly lineup.`;
export const LINEUP_BAD_DATE = 'Give the date as YYYY-MM-DD, for example 2026-11-05.';
export const LINEUP_NO_NIGHT = (team: string) => `${team} has no raid night coming up in the next two weeks.`;
export const LINEUP_NONE = (team: string, day: string) => `${team} has no boss lineup saved for ${day} yet.`;
export const LINEUP_NOT_IN_SERVER =
  "The lineup channel isn't in this team's Discord server any more. Pick it again on Settings › Discord.";
export const LINEUP_POSTED = (team: string, day: string) => `Posted ${team}'s lineup for ${day}.`;
// How far ahead /raider schedule looks.
export const SCHEDULE_DAYS = 14;

const CORS_HEADERS = {
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
const say = (content: string) => json({ type: MESSAGE, data: { content, flags: EPHEMERAL } });

function hexBytes(hex: string | null): Uint8Array<ArrayBuffer> | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  return new Uint8Array(hex.match(/../g)!.map((b) => parseInt(b, 16)));
}

// Ed25519 over timestamp + raw body, with WebCrypto, which Deno and the edge
// runtime both have.
export async function verifySignature(
  publicKey: string | undefined,
  signature: string | null,
  timestamp: string | null,
  body: string
): Promise<boolean> {
  const key = hexBytes(publicKey ?? null);
  const sig = hexBytes(signature);
  if (!key || !sig || !timestamp) return false;
  try {
    const imported = await crypto.subtle.importKey('raw', key, { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify('Ed25519', imported, sig, new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}

type Interaction = {
  type: number;
  application_id: string;
  token: string;
  guild_id?: string;
  member?: { user?: { id: string } };
  data?: {
    name: string;
    custom_id?: string;
    options?: Opt[];
    // A select menu's pick, and a pop-up's text boxes.
    values?: string[];
    components?: { components?: { custom_id?: string; value?: string }[] }[];
  };
  // The message a button sits on: Change dates reads the reason from it, as
  // no read may come before its pop-up (#1985).
  message?: { id: string; embeds?: { fields?: { name: string; value: string }[] }[] };
};
type Opt = { name: string; type?: number; value?: string | number; focused?: boolean; options?: Opt[] };

// The command as typed, "raider me" or "officer post lineup", and the options
// under its subcommand.
function leaf(i: Interaction): { path: string; options: Opt[] } {
  const top = i.data?.options ?? [];
  const group = top.find((o) => o.type === 2);
  const groupSub = group?.options?.find((o) => o.type === 1);
  if (group && groupSub) {
    return { path: `${i.data?.name} ${group.name} ${groupSub.name}`, options: groupSub.options ?? [] };
  }
  const sub = top.find((o) => o.type === 1);
  return sub
    ? { path: `${i.data?.name} ${sub.name}`, options: sub.options ?? [] }
    : { path: i.data?.name ?? '', options: top };
}
// A box's value as text; a number box sends a number.
const boxOf = (options: Opt[]) => (name: string) => {
  const value = options.find((o) => o.name === name)?.value;
  return value === undefined ? undefined : String(value);
};
const teamPicked = (options: Opt[]) => boxOf(options)('team');

type Run = (deps: Deps, i: Interaction, serverId: string, options: Opt[]) => Promise<void>;

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: CORS_HEADERS });
  const body = await req.text();
  const ok = await verifySignature(
    deps.env.get('DISCORD_PUBLIC_KEY'),
    req.headers.get('X-Signature-Ed25519'),
    req.headers.get('X-Signature-Timestamp'),
    body
  );
  if (!ok) return new Response(null, { status: 401, headers: CORS_HEADERS });

  const interaction = JSON.parse(body) as Interaction;
  if (interaction.type === PING) return json({ type: PONG });

  const { path, options } = leaf(interaction);
  if (interaction.type === AUTOCOMPLETE && options.some((o) => o.name === 'team' && o.focused)) {
    const typed = String(teamPicked(options) ?? '').toLowerCase();
    const teams = interaction.guild_id ? await deps.db.teamsInServer(interaction.guild_id) : [];
    const choices = teams
      .filter((t) => t.name.toLowerCase().includes(typed))
      .slice(0, 25)
      .map((t) => ({ name: t.name, value: String(t.id) }));
    return json({ type: CHOICES, data: { choices } });
  }
  const boxes = interaction.type === AUTOCOMPLETE ? BOXES[path] : undefined;
  if (boxes) {
    // A failed read shows an empty list; the raider can type again.
    const choices = await boxes(deps, interaction, options).catch((err) => {
      console.error(`discord-interactions: /${path} list failed:`, err);
      return [];
    });
    return json({ type: CHOICES, data: { choices } });
  }
  if (interaction.type === BUTTON && interaction.data?.custom_id?.startsWith(REFRESH_PREFIX)) {
    // signup-sheet-refresh:<team id>:<raid date>. The press is answered at
    // once with "the message will change"; the edit follows.
    const [teamId, raidDate] = interaction.data.custom_id.slice(REFRESH_PREFIX.length).split(':');
    deps.waitUntil(
      new Promise((r) => setTimeout(r, 0))
        .then(() =>
          refreshSheet(
            {
              db: deps.sheets,
              discord: (method, path, body, files) => discord(deps, method, path, body, files),
              draw: deps.drawPicture,
              siteUrl: deps.env.get('SITE_URL'),
              now: (deps.now ?? (() => new Date()))()
            },
            Number(teamId),
            raidDate
          )
        )
        .catch((err) => console.error('discord-interactions: signup sheet refresh failed:', err))
    );
    return json({ type: DEFERRED_UPDATE });
  }
  const customId = interaction.data?.custom_id ?? '';
  if (interaction.type === BUTTON && customId.startsWith(REMIND_PREFIX)) {
    // missing-signups-remind:<team id>. Answered with "thinking", only the
    // officer's; the DMs follow, after the permission is checked again.
    const teamId = Number(customId.slice(REMIND_PREFIX.length));
    deps.waitUntil(
      new Promise((r) => setTimeout(r, 0))
        .then(() => remind(deps, interaction, teamId))
        .catch(async (err) => {
          console.error('discord-interactions: signup reminders failed:', err);
          await finish(deps, interaction, { content: BROKE }).catch(() => null);
        })
    );
    return json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
  }
  if (interaction.type === BUTTON && customId.startsWith(STATUS_PREFIX)) {
    // signup-sheet-status:<team id>:<raid date>. An answer that wants a note
    // opens the pop-up, which has to be the first answer: no read before it.
    const [teamId, raidDate] = customId.slice(STATUS_PREFIX.length).split(':');
    const picked = interaction.data?.values?.[0] ?? '';
    if (WANTS_NOTE.has(picked)) return json(noteModal(teamId, raidDate, picked));
    if (picked !== CLEAR && picked !== 'Attending') return say(UNKNOWN_COMMAND);
    return setOwn(deps, interaction, Number(teamId), raidDate, picked === CLEAR ? null : picked, null);
  }
  if (interaction.type === MODAL_SUBMIT && customId.startsWith(NOTE_PREFIX)) {
    // signup-sheet-note:<team id>:<raid date>:<status>
    const [teamId, raidDate, status] = customId.slice(NOTE_PREFIX.length).split(':');
    if (!WANTS_NOTE.has(status)) return say(UNKNOWN_COMMAND);
    const note = String(interaction.data?.components?.[0]?.components?.[0]?.value ?? '').trim();
    return setOwn(deps, interaction, Number(teamId), raidDate, status, note || null);
  }
  // /raider leave's buttons and pop-up (#1985). A pop-up has to be the first
  // answer, so Set leave and Change dates open it with no read.
  if (interaction.type === BUTTON && customId.startsWith(LEAVE_SET_PREFIX)) {
    return json({ type: MODAL, data: leaveModal(customId.slice(LEAVE_SET_PREFIX.length)) });
  }
  if (interaction.type === BUTTON && customId.startsWith(LEAVE_EDIT_PREFIX)) {
    const [teamId, from, until] = customId.slice(LEAVE_EDIT_PREFIX.length).split(':');
    const reason = interaction.message?.embeds?.[0]?.fields?.find((f) => f.name === 'Why')?.value ?? '';
    return json({ type: MODAL, data: leaveModal(teamId, from, until, reason) });
  }
  if (interaction.type === BUTTON && customId.startsWith(LEAVE_END_PREFIX)) {
    return leaveWork(deps, interaction, Number(customId.slice(LEAVE_END_PREFIX.length)), null);
  }
  if (interaction.type === MODAL_SUBMIT && customId.startsWith(LEAVE_SAVE_PREFIX)) {
    const value = (id: string) =>
      String(
        (interaction.data?.components ?? []).flatMap((row) => row.components ?? []).find((c) => c.custom_id === id)
          ?.value ?? ''
      ).trim();
    return leaveWork(deps, interaction, Number(customId.slice(LEAVE_SAVE_PREFIX.length)), {
      from: value('from'),
      until: value('until'),
      why: value('why')
    });
  }
  // The M+ replies' buttons and reminder menu (#1889).
  const pressed = interaction.type === BUTTON ? MPLUS_PRESSES.find(([prefix]) => customId.startsWith(prefix)) : null;
  if (pressed && deps.mplus) {
    const [prefix, work] = pressed;
    return thinking(deps, interaction, `${prefix} press`, () =>
      work(deps, deps.mplus!, interaction, customId.slice(prefix.length).split(':'))
    );
  }
  if (deps.recruits) {
    // The recruiting card and trial message (#1542), and their pop-ups.
    const recruit = handleRecruit(
      {
        db: deps.recruits,
        discord: (method, path, body) => discord(deps, method, path, body),
        waitUntil: (work) => deps.waitUntil(work),
        now: deps.now ?? (() => new Date()),
        siteUrl: deps.env.get('SITE_URL')
      },
      interaction
    );
    if (recruit) return recruit;
  }
  if (interaction.type !== COMMAND) return say(UNKNOWN_COMMAND);

  const run = RUNS[path];
  if (!run) return say(UNKNOWN_COMMAND);
  const serverId = interaction.guild_id;
  if (!serverId) return say(NOT_IN_SERVER);

  // Started from a timer, so the answer below is out before any read, the
  // server's teams included; a cold supabase-js client could otherwise eat
  // Discord's 3 seconds.
  deps.waitUntil(
    new Promise((r) => setTimeout(r, 0))
      .then(() => run(deps, interaction, serverId, options))
      .catch(async (err) => {
        console.error(`discord-interactions: /${path} failed:`, err);
        await finish(deps, interaction, { content: BROKE }).catch(() => null);
      })
  );
  return json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
}

// "Thinking", which only the caller sees, then the work.
function thinking(deps: Deps, i: Interaction, what: string, work: () => Promise<unknown>): Response {
  deps.waitUntil(
    new Promise((r) => setTimeout(r, 0)).then(work).catch(async (err) => {
      console.error(`discord-interactions: ${what} failed:`, err);
      await finish(deps, i, { content: BROKE }).catch(() => null);
    })
  );
  return json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
}

// The note pop-up for an answer that wants a reason. The site asks for one
// too, so officers know why.
const noteModal = (teamId: string, raidDate: string, status: string) => ({
  type: MODAL,
  data: {
    custom_id: `${NOTE_PREFIX}${teamId}:${raidDate}:${status}`,
    title: `${status}: add a note`,
    components: [
      {
        type: 1,
        components: [
          {
            type: 4,
            custom_id: 'note',
            style: 2,
            label: 'Why? Officers see this',
            required: true,
            max_length: NOTE_MAX
          }
        ]
      }
    ]
  }
});

const dayName = (raidDate: string) =>
  new Date(raidDate + 'T00:00:00Z').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  });

// What the raider is told when the database refuses; null for an error that
// isn't a refusal.
function refusal(message: string, siteUrl?: string): string | null {
  if (message.includes('No Raid Hub profile')) return NO_PROFILE(siteUrl);
  if (message.includes('No active roster character')) return NO_CHARACTER;
  if (message.includes('Bench players')) return BENCH;
  if (message.includes('Attending is only valid')) return ATTENDING_OPTIONAL;
  if (message.includes('has turned off the')) return ANSWER_OFF;
  if (message.includes('A note is required')) return NOTE_REQUIRED;
  return null;
}

// The raider's own answer from the sheet (#983): "thinking" at once, which
// only they see; then saved for the Discord account that pressed it, told how
// it went, and the sheet brought up to date. A raid that has passed is
// refused: its sheet stays up but no longer changes.
function setOwn(
  deps: Deps,
  i: Interaction,
  teamId: number,
  raidDate: string,
  status: string | null,
  note: string | null
): Response {
  const caller = i.member?.user?.id;
  if (!caller) return say(NOT_IN_SERVER);
  deps.waitUntil(
    new Promise((r) => setTimeout(r, 0))
      .then(async () => {
        const now = (deps.now ?? (() => new Date()))();
        const night = await deps.sheets.night(teamId, raidDate);
        if (!night.exists) return finish(deps, i, { content: NO_RAID });
        const at = startsAt(raidDate, night);
        if (at && now.getTime() >= at.getTime() + PASSED_AFTER_MS) return finish(deps, i, { content: RAID_OVER });
        const refused = await deps.db.setRsvp(caller, teamId, raidDate, status, note);
        if (refused !== null) {
          const told = refusal(refused, deps.env.get('SITE_URL'));
          if (!told) console.error('discord-interactions: discord_set_rsvp failed:', refused);
          return finish(deps, i, { content: told ?? BROKE });
        }
        const day = dayName(raidDate);
        await finish(deps, i, { content: status ? SAVED(status, day) : CLEARED(day, night.isOptional) });
        // The answer is saved and the raider told so: a failed refresh is
        // only logged, or "try again" would send a second notice to the RSVP
        // channel (CodeRabbit on #1758). The 15-minute run catches the sheet up.
        await refreshSheet(
          {
            db: deps.sheets,
            discord: (method, path, body, files) => discord(deps, method, path, body, files),
            draw: deps.drawPicture,
            siteUrl: deps.env.get('SITE_URL'),
            now
          },
          teamId,
          raidDate
        ).catch((err) => console.error('discord-interactions: signup sheet refresh failed:', err));
      })
      .catch(async (err) => {
        console.error('discord-interactions: signup sheet answer failed:', err);
        await finish(deps, i, { content: BROKE }).catch(() => null);
      })
  );
  return json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
}

// The Eastern day, which is the day leave is counted by (#1860).
const easternToday = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);

// A leave button or pop-up (#1985): "thinking", which only the raider sees;
// then saved or ended for the Discord account that pressed it, and the leave
// shown again. `typed` is the pop-up's fields; null is End leave now.
function leaveWork(
  deps: Deps,
  i: Interaction,
  teamId: number,
  typed: { from: string; until: string; why: string } | null
): Response {
  const caller = i.member?.user?.id;
  if (!caller || !i.guild_id) return say(NOT_IN_SERVER);
  const serverId = i.guild_id;
  deps.waitUntil(
    new Promise((r) => setTimeout(r, 0))
      .then(async () => {
        // The team has to be one of this server's, whatever the button says.
        const team = (await deps.db.teamsInServer(serverId)).find((t) => t.id === teamId);
        if (!team) return finish(deps, i, { content: UNKNOWN_TEAM });
        // Leave is for someone with a character on the roster (#1985).
        const member = await deps.db.member(caller, team.id);
        if (!member) return finish(deps, i, { content: NO_PROFILE(deps.env.get('SITE_URL')) });
        if (!member.players.some((p) => !p.archived)) return finish(deps, i, { content: NO_CHARACTER });
        const today = easternToday((deps.now ?? (() => new Date()))());
        let refused: string | null;
        if (typed) {
          // A date it can't read: asked again, with the button to try again.
          const again = (word: string) =>
            finish(deps, i, {
              content: BAD_DAY(word),
              components: [
                {
                  type: 1,
                  components: [{ type: 2, style: 1, label: 'Set leave', custom_id: LEAVE_SET_PREFIX + team.id }]
                }
              ]
            });
          const from = readDay(typed.from, today);
          if (!from) return again(typed.from);
          const until = typed.until ? readDay(typed.until, today, from) : null;
          if (typed.until && !until) return again(typed.until);
          refused = await deps.db.setLeave(caller, team.id, from, until, typed.why);
        } else {
          refused = await deps.db.endLeave(caller, team.id);
        }
        if (refused !== null) {
          const told = leaveRefusal(refused) ?? refusal(refused, deps.env.get('SITE_URL'));
          if (!told) console.error('discord-interactions: leave failed:', refused);
          return finish(deps, i, { content: told ?? BROKE });
        }
        // Saved: from here a failed read only loses the view, never says "try
        // again", which would post to the officers twice (CodeRabbit on PR #1989).
        const said = typed ? LEAVE_SAVED : LEAVE_ENDED;
        const shown = await (async () => {
          const member = await deps.db.member(caller, team.id);
          return member ? current(await deps.db.leave(member.personId, team.id), today) : null;
        })().then(
          (leave) => leaveMessage(team.id, team.name, leave, today, said),
          (err) => {
            console.error('discord-interactions: leave saved, reading it back failed:', err);
            return { content: said };
          }
        );
        await finish(deps, i, shown);
      })
      .catch(async (err) => {
        console.error('discord-interactions: leave failed:', err);
        await finish(deps, i, { content: BROKE }).catch(() => null);
      })
  );
  return json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
}

type Answer = { ok: boolean; status: number; body: any };

// One Discord REST call as the bot, waiting out one 429.
async function discord(
  deps: Deps,
  method: string,
  path: string,
  body?: unknown,
  files?: DiscordFile[]
): Promise<Answer> {
  const call = () => {
    const request = discordRequestBody(body, files);
    return deps.fetch(API + path, {
      method,
      headers: { Authorization: 'Bot ' + (deps.env.get('DISCORD_BOT_TOKEN') ?? ''), ...request.headers },
      body: request.body
    });
  };
  let res = await call();
  if (res.status === 429) {
    const wait = Number((await res.json().catch(() => ({})))?.retry_after ?? 1) * 1000;
    await (deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(Math.min(wait, 5_000));
    res = await call();
  }
  return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
}

// Edits the "thinking" answer. The interaction token, not the bot token, is
// what lets this through, but Discord takes the header either way.
async function finish(deps: Deps, i: Interaction, data: unknown) {
  const res = await discord(deps, 'PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    ...(data as object),
    allowed_mentions: { parse: [] }
  });
  if (!res.ok) console.error('discord-interactions: Discord refused the answer:', res.status);
  return res;
}

// The team the command is for: the one picked, which has to be one of this
// server's teams whatever was typed, or the server's only team.
function pickTeam(teams: Team[], picked: string | undefined): Team | string {
  if (teams.length === 0) return NO_TEAMS;
  if (picked === undefined) return teams.length === 1 ? teams[0] : PICK_TEAM;
  return teams.find((t) => String(t.id) === picked) ?? UNKNOWN_TEAM;
}

// Whether the caller holds every one of these permissions on the team.
const holds = async (deps: Deps, caller: string, teamId: number, permissions: string[]) =>
  (await Promise.all(permissions.map((p) => deps.db.hasTeamPermission(caller, teamId, p)))).every(Boolean);

// The team an officer command is for: the one picked, or the only one of this
// server's teams where the caller may use it (#2294). Null once the refusal is
// sent, so what comes back is always a team they may use it on.
async function officerTeam(
  deps: Deps,
  i: Interaction,
  serverId: string,
  options: Opt[],
  permissions: string[],
  notAllowed: (team: string) => string
): Promise<Team | null> {
  const refuse = async (content: string) => {
    await finish(deps, i, { content });
    return null;
  };
  const caller = i.member?.user?.id;
  const teams = await deps.db.teamsInServer(serverId);
  const team = pickTeam(teams, teamPicked(options));
  if (typeof team !== 'string') {
    return caller && (await holds(deps, caller, team.id, permissions)) ? team : refuse(notAllowed(team.name));
  }
  if (team !== PICK_TEAM) return refuse(team);
  const may = caller ? await Promise.all(teams.map((t) => holds(deps, caller, t.id, permissions))) : [];
  const own = teams.filter((_, n) => may[n]);
  return own.length === 1 ? own[0] : refuse(own.length ? PICK_TEAM : NO_TEAM_ALLOWED);
}

// The team a raider's own command is for: the one picked, or the only one of
// this server's teams they are on; a server with several asks only someone on
// more than one (#1744).
async function raiderTeam(
  deps: Deps,
  caller: string | undefined,
  serverId: string,
  options: Opt[]
): Promise<Team | string> {
  const teams = await deps.db.teamsInServer(serverId);
  const team = pickTeam(teams, teamPicked(options));
  if (team !== PICK_TEAM || !caller) return team;
  const members = await Promise.all(teams.map((t) => deps.db.member(caller, t.id)));
  const own = teams.filter((_, n) => members[n]?.onTeam);
  return own.length === 1 ? own[0] : team;
}

// A raider command's team and caller: on the team's roster, by their Raid Hub
// profile. Null once the refusal is sent.
async function raiderOn(
  deps: Deps,
  i: Interaction,
  serverId: string,
  options: Opt[]
): Promise<{ team: Team; member: Member } | null> {
  const caller = i.member?.user?.id;
  const team = await raiderTeam(deps, caller, serverId, options);
  if (typeof team === 'string') {
    await finish(deps, i, { content: team });
    return null;
  }
  const member = caller ? await deps.db.member(caller, team.id) : null;
  if (!member) {
    await finish(deps, i, { content: NO_PROFILE(deps.env.get('SITE_URL')) });
    return null;
  }
  if (!member.onTeam) {
    await finish(deps, i, { content: NOT_ON_TEAM(team.name) });
    return null;
  }
  return { team, member };
}

const firstName = (nameRealm: string) => nameRealm.split('-')[0].trim();

const me: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  const { team, member } = on;
  const ids = new Set(member.players.map((p) => p.id));
  const active = member.players.filter((p) => !p.archived);
  const activeIds = active.map((p) => p.id);
  // A failed sims read says so on its own line; the rest still answers.
  const readSims = Promise.all([deps.db.simTeam(team.id, activeIds), deps.db.savedSims(activeIds)]).catch((err) => {
    console.error('discord-interactions: /raider me sims:', err);
    return null;
  });
  const [status, signup, loot, sims] = await Promise.all([
    deps.db.setupStatus(team.id),
    deps.db.signup(member, team.id),
    deps.db.awards(team.id, [...ids]),
    readSims
  ]);
  const simSettings = sims && teamSimSettings(sims[0].config);
  const main = member.players.find((p) => !p.archived);
  await finish(
    deps,
    i,
    meMessage({
      teamName: team.name,
      firstName: main ? firstName(main.nameRealm) : null,
      wishlist: status.filter((r) => ids.has(r.player_id)),
      signup,
      received: counted(loot.awards, loot.list),
      sims:
        sims === null
          ? "Couldn't read your sims just now."
          : simSettings && simsField(sims[1], active, sims[0].roster, simSettings, (deps.now ?? (() => new Date()))()),
      siteUrl: deps.env.get('SITE_URL')
    })
  );
};

const schedule: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  const { team, member } = on;
  const now = (deps.now ?? (() => new Date()))();
  // From yesterday by UTC date: an evening raid in the Americas is already
  // the next day in UTC. Nights that have started are dropped below.
  const dates = Array.from({ length: SCHEDULE_DAYS + 1 }, (_, n) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + n - 1);
    return isoDate(d);
  });
  const nights = (
    await Promise.all(dates.map(async (raidDate) => ({ raidDate, night: await deps.sheets.night(team.id, raidDate) })))
  ).filter(({ raidDate, night }) => {
    if (!night.exists) return false;
    const at = startsAt(raidDate, night);
    return at ? at > now : raidDate >= isoDate(now);
  });
  const mine = new Set(member.players.filter((p) => !p.archived).map((p) => p.id));
  const answered = await Promise.all(
    nights.map(async (n) => {
      const rsvps = await deps.sheets.rsvps(team.id, n.raidDate);
      return { ...n, status: rsvps.find((r) => mine.has(r.playerId))?.status ?? null };
    })
  );
  await finish(deps, i, scheduleMessage(team.name, answered));
};

// /raider leave (#1985): the raider's own leave, with the buttons to set,
// change or end it.
const leave: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  // A membership with no character on the roster has no leave to set (#1985).
  if (!on.member.players.some((p) => !p.archived)) {
    await finish(deps, i, { content: NO_CHARACTER });
    return;
  }
  const today = easternToday((deps.now ?? (() => new Date()))());
  const row = current(await deps.db.leave(on.member.personId, on.team.id), today);
  await finish(deps, i, leaveMessage(on.team.id, on.team.name, row, today));
};

// The item box of /raider received (#1744), as it is typed.
async function receivedChoices(deps: Deps, i: Interaction, options: Opt[]) {
  const item = options.find((o) => o.name === 'item' && o.focused);
  const caller = i.member?.user?.id;
  if (!item || !caller || !i.guild_id) return [];
  const team = await raiderTeam(deps, caller, i.guild_id, options);
  if (typeof team === 'string') return team === PICK_TEAM ? TEAM_FIRST : [];
  const typed = String(item.value ?? '').trim();
  const items = await deps.db.receivedItems(caller, team.id, typed);
  return items.length || typed ? itemChoices(items) : TYPE_TO_SEARCH;
}

const received: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  const report = readReport(boxOf(options));
  const saved = await deps.db.submitReceived(i.member!.user!.id, on.team.id, report);
  await finish(deps, i, {
    // === false: the functions compile without strict, where only a comparison narrows.
    content:
      saved.ok === false
        ? (refusal(saved.message, deps.env.get('SITE_URL')) ?? saved.message)
        : receivedMessage(on.team.name, report, saved)
  });
};

// The longest a report may take to arrive; Raidbots' are a few megabytes.
const REPORT_TIMEOUT_MS = 20_000;

const sim: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  const tell = (content: string) => finish(deps, i, { content });
  const { team, member } = on;
  const own = member.players.filter((p) => !p.archived);
  if (!own.length) return void (await tell(NO_CHARACTER));
  const simTeam = await deps.db.simTeam(
    team.id,
    own.map((p) => p.id)
  );
  const settings = teamSimSettings(simTeam.config);
  if (!settings) return void (await tell(NO_SIMS_HERE(team.name)));

  // People wrap a link in <> to stop Discord's preview.
  const link = parseSimLink((boxOf(options)('link') ?? '').replace(/^\s*<|>\s*$/g, ''));
  if ('error' in link) return void (await tell(link.error));
  const report = await readSimReport(link, (url) =>
    deps.fetch(url, { signal: AbortSignal.timeout(REPORT_TIMEOUT_MS) })
  );
  if ('error' in report) return void (await tell(report.error));

  const player = own.find((p) => isCharacter(p.nameRealm, report.character));
  if (!player) {
    const who = [report.character.name, report.character.realm].filter(Boolean).join('-');
    const mine = own.map((p) => p.nameRealm).join(' or ');
    return void (await tell(`That report is for ${who}. Paste one run on ${mine}, your character on ${team.name}.`));
  }
  const roster = simTeam.roster.get(player.id) ?? null;
  const spec = checkReport(
    report,
    { nameRealm: player.nameRealm, className: roster?.className ?? null },
    simTeam.specs,
    settings
  );
  if ('error' in spec) return void (await tell(spec.error));

  const saved = await deps.db.saveSims(i.member!.user!.id, team.id, player.id, spec.id, report);
  if (saved.ok === false) {
    return void (await tell(refusal(saved.message, deps.env.get('SITE_URL')) ?? saved.message));
  }
  const wowIds = topUpgrades(report, settings).flatMap((s) => s.top.map((r) => r.wow_item_id));
  // Saved already: without the names it still answers, by the report's own.
  const items = await deps.db.simItems([...new Set(wowIds)]).catch((err): SimItem[] => {
    console.error('discord-interactions: /raider sim item names:', err);
    return [];
  });
  await finish(
    deps,
    i,
    simMessage({
      teamName: team.name,
      character: player.nameRealm,
      roster: roster!,
      spec,
      report,
      settings,
      items,
      now: (deps.now ?? (() => new Date()))()
    })
  );
};

// The item and character boxes of /boe found (#1745), as they are typed.
async function boeChoices(deps: Deps, i: Interaction, options: Opt[]) {
  const box = options.find((o) => o.focused);
  const caller = i.member?.user?.id;
  if (!box || !caller || !i.guild_id) return [];
  const typed = String(box.value ?? '');
  if (box.name === 'item') return nameChoices(await deps.db.boeItems(), typed);
  if (box.name !== 'character') return [];
  const team = await raiderTeam(deps, caller, i.guild_id, options);
  if (typeof team === 'string') return team === PICK_TEAM ? TEAM_FIRST : [];
  return nameChoices(await deps.db.boeCharacters(caller, team.id), typed);
}

const boeFound: Run = async (deps, i, serverId, options) => {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on) return;
  const report = readBoeReport(boxOf(options));
  // An error that isn't a refusal can come after the save, so it can't say
  // "try again" either.
  const saved = await deps.db.submitBoe(i.member!.user!.id, on.team.id, report).catch((err): BoeResult => {
    console.error('discord-interactions: /boe found, saving:', err);
    return { ok: false, message: BOE_UNSURE };
  });
  if (saved.ok === false) {
    await finish(deps, i, { content: refusal(saved.message, deps.env.get('SITE_URL')) ?? saved.message });
    return;
  }
  // The find is saved: from here nothing may say "try again", which would
  // report it twice. A post that fails is only logged, as on the site.
  const told = finish(deps, i, { content: boeMessage(on.team.name, report, saved) });
  const posted = deps.db.announceBoe(saved.id);
  for (const r of await Promise.allSettled([told, posted])) {
    if (r.status === 'rejected') console.error('discord-interactions: /boe found, after saving:', r.reason);
  }
};

// The day, time, dungeon and character boxes of /mplus start (#1889).
async function mplusChoices(deps: Deps, i: Interaction, options: Opt[]) {
  const box = options.find((o) => o.focused);
  const caller = i.member?.user?.id;
  if (!box || !caller || !i.guild_id || !deps.mplus) return [];
  const typed = String(box.value ?? '');
  if (box.name === 'dungeon') {
    const names = (await deps.mplus.dungeons()).map((d) => d.name);
    return nameChoices(['Any', ...names], typed);
  }
  const team = await raiderTeam(deps, caller, i.guild_id, options);
  if (box.name === 'day' || box.name === 'time') {
    // Before a team is picked these still list, in the usual zone, which each time names.
    const zone = (typeof team === 'string' ? null : (await deps.mplus.team(team.id))?.zone) ?? DEFAULT_ZONE;
    const now = (deps.now ?? (() => new Date()))();
    return box.name === 'day'
      ? dayChoices(typed, now, zone)
      : timeChoices(typed, boxOf(options)('day') ?? '', now, zone);
  }
  if (box.name !== 'character') return [];
  if (typeof team === 'string') return team === PICK_TEAM ? TEAM_FIRST : [];
  const own = (await deps.db.member(caller, team.id))?.players.filter((p) => !p.archived) ?? [];
  return nameChoices(
    own.map((p) => p.nameRealm),
    typed
  );
}

// The team, the caller's characters on it and its M+ page; null once a refusal is sent.
async function mplusOn(deps: Deps, i: Interaction, serverId: string, options: Opt[]) {
  const on = await raiderOn(deps, i, serverId, options);
  if (!on || !deps.mplus) return null;
  const own = on.member.players.filter((p) => !p.archived);
  const setup = await deps.mplus.team(on.team.id);
  if (!own.length || !setup) {
    await finish(deps, i, { content: setup ? NO_CHARACTER : MPLUS_OFF(on.team.name) });
    return null;
  }
  const site = deps.env.get('SITE_URL')?.replace(/\/$/, '');
  return { team: on.team, own, zone: setup.zone, link: site ? site + setup.path : null, db: deps.mplus };
}

// Whether the bot can message the caller, or null when it can't tell. Asked
// after a save, so a failure here must not read as the save failing.
const canMessage = (deps: Deps, db: MplusDb, caller: string) =>
  checkDm(db, (method, path, body) => discord(deps, method, path, body), caller).catch((err) => {
    console.error('discord-interactions: direct message check:', err);
    return null;
  });

// A save that broke rather than being refused may have gone through.
const unsure = (what: string) => (err: unknown) => {
  console.error(`discord-interactions: ${what}, saving:`, err);
  return { ok: false as const, message: UNSURE };
};

const mplusStart: Run = async (deps, i, serverId, options) => {
  const on = await mplusOn(deps, i, serverId, options);
  if (!on) return;
  const box = boxOf(options);
  const tell = (content: string) => finish(deps, i, { content });

  // As picked from the list first: Ana and Ána can both be theirs. Typed without
  // the accents, it has to fit only one.
  const named = box('character')?.trim() ?? '';
  const alike = on.own.filter((p) => plain(p.nameRealm) === plain(named));
  const player = named
    ? (on.own.find((p) => p.nameRealm === named) ?? (alike.length === 1 ? alike[0] : null))
    : on.own.length === 1
      ? on.own[0]
      : null;
  if (!player) return void (await tell(named && !alike.length ? NOT_YOURS : PICK_CHARACTER));

  const startsAt = readStart(box('day') ?? '', box('time') ?? '', (deps.now ?? (() => new Date()))(), on.zone);
  if (typeof startsAt === 'string') return void (await tell(startsAt));

  const wanted = box('dungeon')?.trim().toLowerCase() ?? 'any';
  const dungeon = wanted === 'any' ? null : (await on.db.dungeons()).find((d) => d.name.toLowerCase() === wanted);
  if (dungeon === undefined) return void (await tell(BAD_DUNGEON));

  const role =
    (box('role') as NewGroup['role'] | undefined) ?? roleOfSpec((await on.db.roles([player.id])).get(player.id));
  const upTo = box('up-to') === undefined ? null : Number(box('up-to'));
  const group: NewGroup = {
    playerId: player.id,
    role,
    startsAt: startsAt.toISOString(),
    dungeonId: dungeon?.id ?? null,
    keyMin: Number(box('key')),
    keyMax: upTo === Number(box('key')) ? null : upTo,
    places: readPlaces(box('need')) ?? usualPlaces(role),
    armor: box('armor') ?? null,
    note: box('note')?.trim() || null,
    remind: REMIND_DEFAULT
  };
  const caller = i.member!.user!.id;
  const saved = await on.db.start(caller, group).catch(unsure('/mplus start'));
  if (saved.ok === false) return void (await tell(saved.message));
  await finish(
    deps,
    i,
    startedMessage({
      teamName: on.team.name,
      groupId: saved.value,
      group,
      dungeon: dungeon?.name ?? null,
      canDm: await canMessage(deps, on.db, caller),
      link: on.link
    })
  );
};

const mplusFind: Run = async (deps, i, serverId, options) => {
  const on = await mplusOn(deps, i, serverId, options);
  if (!on) return;
  await finish(deps, i, findMessage(on.team.name, await on.db.groups(on.team.id), on.own, on.zone, on.link));
};

type Press = (deps: Deps, db: MplusDb, i: Interaction, args: string[]) => Promise<unknown>;

// The group a button names and the caller's characters on its team, read
// again: the button may be hours old. Null once a refusal is sent.
async function groupFor(
  deps: Deps,
  db: MplusDb,
  i: Interaction,
  groupId: number
): Promise<{ caller: string; group: Group; own: Member['players'] } | null> {
  const refuse = async (content: string) => {
    await finish(deps, i, { content });
    return null;
  };
  const caller = i.member?.user?.id;
  if (!caller) return refuse(NOT_IN_SERVER);
  const group = await db.group(groupId);
  if (!group) return refuse(GONE);
  const own = (await deps.db.member(caller, group.teamId))?.players.filter((p) => !p.archived) ?? [];
  if (!own.length) return refuse(NO_CHARACTER);
  return { caller, group, own };
}

// Ask to join: which character, and as what.
const mplusAsk: Press = async (deps, db, i, [groupId]) => {
  const on = await groupFor(deps, db, i, Number(groupId));
  if (!on) return;
  const free = mayAsk(on.group, on.own);
  const now = (deps.now ?? (() => new Date()))();
  const no = new Date(on.group.startsAt) <= now ? STARTED : isFull(on.group) ? FULL : !free.length ? ALREADY : null;
  if (no) return finish(deps, i, { content: no });
  const roles = await db.roles(free.map((p) => p.id));
  const bring = free.map((p) => ({ id: p.id, name: firstName(p.nameRealm), role: roles.get(p.id) ?? null }));
  return finish(deps, i, askMessage(on.group, bring));
};

// The character and role picked: the same request the page sends.
const mplusJoin: Press = async (deps, db, i, [groupId, playerId, role]) => {
  const on = await groupFor(deps, db, i, Number(groupId));
  if (!on) return;
  const player = on.own.find((p) => p.id === Number(playerId));
  if (!player) return finish(deps, i, { content: NOT_YOURS });
  const saved = await db.ask(on.caller, on.group.id, player.id, role, REMIND_DEFAULT).catch(unsure('/mplus find'));
  if (saved.ok === false) return finish(deps, i, { content: saved.message });
  const canDm = await canMessage(deps, db, on.caller);
  return finish(deps, i, askedMessage(on.group, player.id, firstName(player.nameRealm), role, REMIND_DEFAULT, canDm));
};

const mplusRemind: Press = async (deps, db, i, [groupId, playerId]) => {
  const caller = i.member?.user?.id;
  const picked = Number(i.data?.values?.[0]);
  const minutes = REMIND_MINUTES.includes(picked) ? picked : null;
  if (!caller) return finish(deps, i, { content: NOT_IN_SERVER });
  const saved = await db.setReminder(caller, Number(groupId), Number(playerId), minutes);
  if (saved.ok === false) return finish(deps, i, { content: saved.message });
  return finish(deps, i, {
    content: `Saved. ${remindLine(minutes, minutes === null ? null : await canMessage(deps, db, caller))}`
  });
};

const MPLUS_PRESSES: [string, Press][] = [
  [ASK_PREFIX, mplusAsk],
  [JOIN_PREFIX, mplusJoin],
  [MPLUS_REMIND_PREFIX, mplusRemind]
];

const invite: Run = async (deps, i, serverId, options) => {
  const team = await officerTeam(deps, i, serverId, options, [INVITE_PERMISSION], INVITE_NOT_ALLOWED);
  if (!team) return;
  const code = await deps.db.inviteCode(team.id);
  const site = deps.env.get('SITE_URL')?.replace(/\/$/, '');
  if (!code || !site) {
    await finish(deps, i, { content: NO_INVITE(team.name) });
    return;
  }
  // The "thinking" answer is settled first: Discord takes the first follow-up
  // after it as an edit of it, still "only you" (CodeRabbit on #1751). The
  // next follow-up is a message of its own, which the channel sees.
  await finish(deps, i, { content: INVITE_POSTED(team.name) });
  const posted = await discord(deps, 'POST', `/webhooks/${i.application_id}/${i.token}`, {
    content: `Join **${team.name}** on Raid Hub: ${site}/join/${code}`,
    allowed_mentions: { parse: [] }
  });
  if (!posted.ok) await finish(deps, i, { content: BROKE });
};

// What /help lists, and who may use each: anyone on the team for /raider,
// the matching permissions for /officer.
const HELP_COMMANDS: {
  line: string;
  may: (perm: (p: string) => Promise<boolean>, onTeam: boolean) => Promise<boolean>;
}[] = [
  {
    line: '`/raider me` -- your wishlist, sims, season signup and items received',
    may: (_p, on) => Promise.resolve(on)
  },
  { line: '`/raider schedule` -- your next raid nights and your RSVP for each', may: (_p, on) => Promise.resolve(on) },
  { line: '`/raider leave` -- set, change or end your leave', may: (_p, on) => Promise.resolve(on) },
  { line: '`/raider sim` -- add a Raidbots or QE Live sim', may: (_p, on) => Promise.resolve(on) },
  {
    line: '`/raider received` -- mark an item you got outside a guild raid as received',
    may: (_p, on) => Promise.resolve(on)
  },
  { line: '`/boe found` -- report a BoE you found', may: (_p, on) => Promise.resolve(on) },
  { line: '`/mplus start` -- start an M+ group', may: (_p, on) => Promise.resolve(on) },
  { line: '`/mplus find` -- find an M+ group and ask to join', may: (_p, on) => Promise.resolve(on) },
  {
    line: '`/officer nudge-missing` -- DM raiders whose loot setup is missing something',
    may: async (perm) => (await Promise.all(NUDGE_PERMISSIONS.map(perm))).every(Boolean)
  },
  {
    line: "`/officer missing-signups` -- who hasn't signed up for the coming season",
    may: (perm) => perm(MISSING_PERMISSION)
  },
  { line: "`/officer invite` -- post the team's invite link", may: (perm) => perm(INVITE_PERMISSION) },
  { line: "`/officer post lineup` -- post a raid night's boss lineup now", may: (perm) => perm(LINEUP_PERMISSION) }
];

const POST_LABELS: Record<string, string> = {
  officer_requests: 'Officer requests',
  mplus_requests: 'M+ requests',
  rsvp_changes: 'RSVP changes',
  weekly_lineup: 'Weekly lineup',
  sims_reminder: 'Sims reminder',
  mplus_groups: 'M+ groups'
};

const help: Run = async (deps, i, serverId) => {
  const caller = i.member?.user?.id;
  const teams = await deps.db.teamsInServer(serverId);
  const allowed = new Set<string>();
  const shown: HelpTeam[] = [];
  for (const team of teams) {
    const member = caller ? await deps.db.member(caller, team.id) : null;
    // A team's channels only to the people on it (CodeRabbit on #1751); its
    // name to everyone in the server.
    if (!member?.onTeam) {
      shown.push({ name: team.name, posts: null });
    } else {
      const [sheets, posts] = await Promise.all([deps.sheets.teamSheets(team.id), deps.db.posts(team.id)]);
      shown.push({
        name: team.name,
        posts: [
          ...[...new Set((sheets?.sheets ?? []).map((s) => s.channelId))].map((channelId) => ({
            label: 'Raid night posts',
            channelId
          })),
          ...posts.map((p) => ({ label: POST_LABELS[p.kind] ?? p.kind, channelId: p.channelId }))
        ]
      });
    }
    if (!caller || !member) continue;
    const perm = (p: string) => deps.db.hasTeamPermission(caller, team.id, p);
    for (const c of HELP_COMMANDS) if (!allowed.has(c.line) && (await c.may(perm, member.onTeam))) allowed.add(c.line);
  }
  const commands = HELP_COMMANDS.filter((c) => allowed.has(c.line)).map((c) => c.line);
  await finish(
    deps,
    i,
    helpMessage({ teams: shown, commands: ['`/help` -- this message', ...commands], version: VERSION })
  );
};

const nudge: Run = async (deps, interaction, serverId, options) => {
  const nudged: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];
  try {
    const team = await officerTeam(deps, interaction, serverId, options, NUDGE_PERMISSIONS, NOT_ALLOWED);
    if (!team) return;
    const candidates = nudgeCandidatesFromRows(await deps.db.setupStatus(team.id));
    const since = new Date((deps.now ?? (() => new Date()))().getTime() - COOLDOWN_MS);
    const recent = await deps.db.nudgedSince(
      candidates.map((c) => c.discordId),
      since
    );
    const already = new Set(recent.map((r) => `${r.discordId}:${r.category}`));
    for (const candidate of candidates) {
      const due = candidate.categories.filter((cat) => !already.has(`${candidate.discordId}:${cat}`));
      if (due.length === 0) {
        skipped.push(candidate.nameRealm);
        continue;
      }
      const dm = await discord(deps, 'POST', '/users/@me/channels', { recipient_id: candidate.discordId });
      const sent =
        dm.ok &&
        (
          await discord(deps, 'POST', `/channels/${dm.body?.id}/messages`, {
            embeds: [nudgeEmbed(team.name, candidate, due, deps.env.get('SITE_URL'))],
            allowed_mentions: { parse: [] }
          })
        ).ok;
      if (!sent) {
        failed.push(candidate.nameRealm);
        continue;
      }
      // Only after the DM went out, so a failed one doesn't use up the day.
      await deps.db.recordNudge(candidate.discordId, due);
      nudged.push(candidate.nameRealm);
    }
    await finish(deps, interaction, { embeds: [summaryEmbed(nudged, skipped, failed)] });
  } catch (err) {
    console.error('discord-interactions: /officer nudge-missing failed:', err);
    await finish(deps, interaction, { content: FAILED, embeds: [summaryEmbed(nudged, skipped, failed)] }).catch(
      () => null
    );
  }
};

// The officer's check, run again on the button: the team's Manage signups.
async function mayManageSignups(deps: Deps, i: Interaction, team: Team): Promise<boolean> {
  const caller = i.member?.user?.id;
  if (caller && (await deps.db.hasTeamPermission(caller, team.id, MISSING_PERMISSION))) return true;
  await finish(deps, i, { content: MISSING_NOT_ALLOWED(team.name) });
  return false;
}

const missingSignups: Run = async (deps, i, serverId, options) => {
  const team = await officerTeam(deps, i, serverId, options, [MISSING_PERMISSION], MISSING_NOT_ALLOWED);
  if (!team) return;
  const open = await deps.db.missingSignups(team.id);
  if (!open) {
    await finish(deps, i, { content: NOT_OPEN(team.name) });
    return;
  }
  const button = { type: 2, style: 1, label: 'DM them a reminder', custom_id: REMIND_PREFIX + team.id };
  await finish(deps, i, {
    embeds: [missingEmbed(team.name, open, deps.env.get('SITE_URL'))],
    components: open.roster.some((r) => !r.signedUp) ? [{ type: 1, components: [button] }] : []
  });
};

// The button: DMs each raider still missing a signup, at most once a day.
async function remind(deps: Deps, i: Interaction, teamId: number): Promise<void> {
  // The team has to be one of this server's, whatever the button says.
  const team = i.guild_id ? (await deps.db.teamsInServer(i.guild_id)).find((t) => t.id === teamId) : undefined;
  if (!team) {
    await finish(deps, i, { content: UNKNOWN_TEAM });
    return;
  }
  if (!(await mayManageSignups(deps, i, team))) return;
  const open = await deps.db.missingSignups(team.id);
  if (!open) {
    await finish(deps, i, { content: NOT_OPEN(team.name) });
    return;
  }
  const reminded: string[] = [];
  const skipped: string[] = [];
  const closed: string[] = [];
  const noDiscord: string[] = [];
  try {
    // One DM per Discord account, however many of its characters are missing.
    const byPerson = new Map<string, string[]>();
    for (const r of open.roster) {
      if (r.signedUp) continue;
      if (!r.discordId) noDiscord.push(r.nameRealm);
      else byPerson.set(r.discordId, [...(byPerson.get(r.discordId) ?? []), r.nameRealm]);
    }
    const since = new Date((deps.now ?? (() => new Date()))().getTime() - COOLDOWN_MS);
    const recent = new Set(
      (await deps.db.nudgedSince([...byPerson.keys()], since))
        .filter((r) => r.category === MISSING_COOLDOWN)
        .map((r) => r.discordId)
    );
    for (const [discordId, names] of byPerson) {
      const label = names.join(', ');
      if (recent.has(discordId)) {
        skipped.push(label);
        continue;
      }
      const dm = await discord(deps, 'POST', '/users/@me/channels', { recipient_id: discordId });
      const sent =
        dm.ok &&
        (
          await discord(deps, 'POST', `/channels/${dm.body?.id}/messages`, {
            embeds: [reminderEmbed(team.name, open.seasonName, names[0], deps.env.get('SITE_URL'))],
            allowed_mentions: { parse: [] }
          })
        ).ok;
      if (!sent) {
        closed.push(label);
        continue;
      }
      // Only after the DM went out, so a failed one doesn't use up the day.
      await deps.db.recordNudge(discordId, [MISSING_COOLDOWN]);
      reminded.push(label);
    }
    await finish(deps, i, { embeds: [reminderSummary(reminded, skipped, closed, noDiscord)] });
  } catch (err) {
    console.error('discord-interactions: signup reminders failed:', err);
    await finish(deps, i, { content: FAILED, embeds: [reminderSummary(reminded, skipped, closed, noDiscord)] }).catch(
      () => null
    );
  }
}

const postLineup: Run = async (deps, i, serverId, options) => {
  const team = await officerTeam(deps, i, serverId, options, [LINEUP_PERMISSION], LINEUP_NOT_ALLOWED);
  if (!team) return;
  const now = (deps.now ?? (() => new Date()))();
  const given = boxOf(options)('date');
  let raidDate: string | null = null;
  if (given !== undefined) {
    const ms = /^\d{4}-\d{2}-\d{2}$/.test(given) ? Date.parse(given + 'T00:00:00Z') : NaN;
    if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== given) {
      await finish(deps, i, { content: LINEUP_BAD_DATE });
      return;
    }
    raidDate = given;
  } else {
    // The next raid night not yet started, looking as far as /raider schedule.
    for (let n = -1; n <= SCHEDULE_DAYS && !raidDate; n++) {
      const d = new Date(now);
      d.setUTCDate(d.getUTCDate() + n);
      const date = isoDate(d);
      const night = await deps.sheets.night(team.id, date);
      const at = night.exists ? startsAt(date, night) : null;
      if (night.exists && (at ? at > now : date >= isoDate(now))) raidDate = date;
    }
    if (!raidDate) {
      await finish(deps, i, { content: LINEUP_NO_NIGHT(team.name) });
      return;
    }
  }
  if (!deps.lineups) {
    await finish(deps, i, { content: LINEUP_NOT_SET(team.name) });
    return;
  }
  const day = dayName(raidDate);
  const result = await postLineupNow(
    {
      db: deps.lineups,
      discord: (method, path, body, files) => discord(deps, method, path, body, files),
      siteUrl: deps.env.get('SITE_URL'),
      now,
      draw: deps.drawSvg
    },
    team.id,
    raidDate
  );
  const said: Record<typeof result, string> = {
    posted: LINEUP_POSTED(team.name, day),
    'no lineup': LINEUP_NONE(team.name, day),
    'not set': LINEUP_NOT_SET(team.name),
    'not in server': LINEUP_NOT_IN_SERVER
  };
  await finish(deps, i, { content: said[result] });
};

// The commands with boxes that list choices, besides the team box.
const BOXES: Record<
  string,
  (deps: Deps, i: Interaction, options: Opt[]) => Promise<{ name: string; value: string }[]>
> = { 'raider received': receivedChoices, 'boe found': boeChoices, 'mplus start': mplusChoices };

// Each command as Discord sends it: the group, then the subcommand.
const RUNS: Record<string, Run> = {
  help,
  'raider me': me,
  'raider schedule': schedule,
  'raider leave': leave,
  'raider received': received,
  'raider sim': sim,
  'boe found': boeFound,
  'mplus start': mplusStart,
  'mplus find': mplusFind,
  'officer nudge-missing': nudge,
  'officer missing-signups': missingSignups,
  'officer invite': invite,
  'officer post lineup': postLineup
};
