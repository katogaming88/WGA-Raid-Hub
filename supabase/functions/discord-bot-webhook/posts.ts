// What discord-bot-webhook posts (#959), one builder per action, carried over
// from the bot process's routes (bot/src/index.ts) field for field. No I/O
// here: handler.ts decides who may ask and where it goes.
//
// Every message names whom it may ping. `parse: []` turns off Discord's
// reading of mentions in the text, so an "@everyone" typed into a note or a
// character name is text; the team's ping role, when it has one, is the only
// mention allowed. The bot holds Mention Everyone (Kat, 2026-10-29), so this
// is the only guard, and a test fails on any builder that leaves it out.
import { EMBED_FIELD_VALUE_MAX, truncate } from '../_shared/discord-text.ts';
import { keyLabel, neededLabel } from '../_shared/mplus.ts';

export type Payload = Record<string, unknown>;
export type Field = { name: string; value: string; inline?: boolean };
export type Embed = { color: number; title: string; description?: string; fields?: Field[]; footer?: { text: string } };
export type Message = {
  content?: string;
  embeds: Embed[];
  allowed_mentions: { parse: never[]; roles: string[]; users: never[] };
  // 4 leaves out the preview of a link.
  flags?: number;
};

// The setting each channel post reads on Settings › Discord (#994, #1712).
export type Kind = 'officer_requests' | 'mplus_requests' | 'rsvp_changes' | 'mplus_groups';

// The channel posts the queue carries (#962): discord_post_queue.action's
// list, each with a builder below.
export const QUEUED_ACTIONS = [
  'signup',
  'addCharacter',
  'selfreceived',
  'bis',
  'mplus',
  'rsvp',
  'mainswap',
  'leave',
  'signupsClosed',
  'mplusGroup'
];

// Who may ask for each action (#959):
//   cron     a scheduled job, by the optional-rsvp-reminders secret: its DM,
//            the post queue's drain (#962) and the signup sheets' run (#960);
//   signedIn a signed-in caller (the pages behind it need a sign-in).
// The channel check is for the team's own Discord admins (`officer`).
//
// The channel posts are no longer asked for here: the write behind each one
// queues it (#962), and the drain builds it from the queued row.
export type Gate = 'cron' | 'signedIn';

export type Action = {
  gate: Gate;
  // Only someone who may change the team's Discord settings.
  officer?: boolean;
};

export const ACTIONS: Record<string, Action> = {
  optionalReminder: { gate: 'cron' },
  drain: { gate: 'cron' },
  signupSheets: { gate: 'cron' },
  // An RSVP changed on the site: bring that night's posted sheet up to date.
  signupSheetSync: { gate: 'signedIn' },
  // A team changed which RSVP answers it offers (#1932): every posted sheet that is not finished.
  signupSheetsRefresh: { gate: 'signedIn' },
  // Whether the bot can DM the caller, asked as they turn on a reminder (#1889).
  checkDm: { gate: 'signedIn' },
  verifyChannel: { gate: 'signedIn', officer: true }
};

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const field = (name: string, value: unknown, fallback: string, inline?: boolean): Field => ({
  name,
  value: truncate(text(value) || fallback, EMBED_FIELD_VALUE_MAX),
  ...(inline ? { inline } : {})
});
// A date as "Dec 3", the way the site shows it.
const day = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const when = (submittedAt: string): string => `<t:${Math.floor(new Date(submittedAt).getTime() / 1000)}:f>`;

export function mentions(roleId: string | null): Message['allowed_mentions'] {
  return { parse: [], roles: roleId ? [roleId] : [], users: [] };
}

// The ping line in front of the embed, or no content at all.
function withPing(roleId: string | null, line: string, embed: Embed): Message {
  return {
    ...(roleId ? { content: truncate(`<@&${roleId}> ${line}`, 2000) } : {}),
    embeds: [embed],
    allowed_mentions: mentions(roleId)
  };
}

// Where a cleared RSVP leaves the raider (#1922), as the Calendar shows it: an
// optional night has no default answer, and the bench sits apart on a normal night.
export const backTo = (p: Payload): string =>
  p.optional === true ? 'back to no answer' : p.bench === true ? 'back to Bench' : 'back to Present';

export class MissingFields extends Error {}
const need = (...values: string[]) => {
  if (values.some((v) => !v)) throw new MissingFields();
};

// One signup in the list: what the single-signup notice showed, as lines. The
// caps keep 20 of them inside Discord's 6,000 characters an embed. Each typed
// value has its own cap so none pushes the others out, and notes come last so a
// long one is what gets cut.
function signupField(s: Payload, submittedAt: string): Field {
  const charName = text(s.charName);
  need(charName, text(s.className), text(s.mainSpec));
  const realm = text(s.realm);
  const backups = [s.backupTank === true && 'Tank', s.backupHealer === true && 'Heal'].filter(Boolean).join(', ');
  const lines = [
    `${text(s.className)} — ${text(s.mainSpec)} (${text(s.role) || 'N/A'})`,
    `Off Specs: ${truncate(text(s.offSpecs), 40) || '*(none)*'}`,
    ...(backups ? [`Backup: ${backups}`] : []),
    `Discord: ${truncate(text(s.discord), 32) || '*(not provided)*'}`,
    `Main Swap: ${s.mainSwap === true ? `Yes, from ${truncate(text(s.swapFromNameRealm), 30) || 'unknown character'}` : 'No'}`,
    `Submitted: ${when(text(s.submittedAt) || submittedAt)}`,
    `Notes: ${text(s.notes) || '*(none)*'}`
  ];
  return {
    name: truncate(realm ? `${charName}-${realm}` : charName, 40),
    value: truncate(lines.join('\n'), 250)
  };
}

// Why a signup was left for an officer when signups closed (#1613):
// signup_promotion_plan()'s reasons.
const WAITING_REASONS: Record<string, string> = {
  several_characters: 'has more than one character on the roster',
  character_taken: 'another signup uses the same character'
};

// A list as one field, a line each, with its count in the name. A list too
// long for Discord ends with how many are left off.
function listField(name: string, lines: string[]): Field[] {
  if (!lines.length) return [];
  let shown = lines.length;
  const value = () =>
    [...lines.slice(0, shown), ...(shown < lines.length ? [`and ${lines.length - shown} more`] : [])].join('\n');
  while (shown > 0 && value().length > EMBED_FIELD_VALUE_MAX) shown--;
  return [{ name: `${name} (${lines.length})`, value: value() }];
}

// A channel post, from a queued row's action and payload and the time it was
// queued, pinging roleId. siteUrl is for the posts that link to a page.
export function buildPost(
  action: string,
  p: Payload,
  roleId: string | null,
  submittedAt: string,
  siteUrl?: string
): Message {
  switch (action) {
    case 'signup': {
      // One notice a day listing the new signups (#1655). A row queued before
      // that carries one signup as its payload.
      const signups = Array.isArray(p.signups) ? (p.signups as Payload[]) : [p];
      if (!signups.length) throw new MissingFields();
      const count = signups.length === 1 ? 'New raid signup received!' : `${signups.length} new raid signups received!`;
      return withPing(roleId, count, {
        color: 0x3498db,
        title: signups.length === 1 ? 'New Raid Signup' : 'New Raid Signups',
        fields: signups.map((s) => signupField(s, submittedAt)),
        footer: { text: 'Raid Signup System' }
      });
    }
    case 'addCharacter': {
      const member = text(p.member);
      const nameRealm = text(p.nameRealm);
      need(member, nameRealm);
      // No ping: officers asked to hear of adds, not to be woken by them.
      return {
        embeds: [
          {
            color: 0x2ecc71,
            title: 'Character Added to Roster',
            description: truncate(
              `${member} added ${nameRealm} to the roster. If that is wrong, use Remove claim, Remove or Archive Member.`,
              4096
            ),
            fields: [
              field('Member', member, '', true),
              field('Character', nameRealm, '', true),
              field('Class / Spec', p.classSpec, 'N/A', true),
              { name: 'Added At', value: when(text(p.submittedAt) || submittedAt) }
            ],
            footer: { text: 'Roster' }
          }
        ],
        allowed_mentions: mentions(null)
      };
    }
    case 'selfreceived':
      need(text(p.player), text(p.item));
      return withPing(roleId, 'New self-received request received!', {
        color: 0xe67e22,
        title: 'New Self-Received Request',
        fields: [
          field('Player', p.player, ''),
          field('Item', p.item, ''),
          field('Slot', p.slot, 'N/A', true),
          field('Source', p.source, 'N/A', true),
          { name: 'Submitted At', value: when(submittedAt) },
          field('Notes', p.notes, '*(none)*')
        ],
        footer: { text: 'Self-Received Request System' }
      });
    case 'bis': {
      need(text(p.nameRealm), text(p.bisLink));
      const sameLink = p.sameLink === true;
      return withPing(
        roleId,
        sameLink ? 'BiS Source items changed (same link) -- please recheck!' : 'New BiS Source submission received!',
        {
          color: 0x1abc9c,
          title: sameLink ? 'BiS Source Flagged -- Items Changed' : 'New BiS Source Submission',
          fields: [
            field('Player', p.nameRealm, ''),
            { name: 'Submitted At', value: when(submittedAt) },
            field('BiS Source', p.bisLink, ''),
            field('Notes', p.notes, '*(none)*')
          ],
          footer: { text: 'BiS Source System' }
        }
      );
    }
    case 'mplus': {
      const player = text(p.nameRealm || p.characterName);
      const profile = text(p.raiderioUrl || p.mplusLink);
      // submit_mplus_exclusion() takes a request with no link, and the pages
      // always send one; a request without still reaches the officers.
      need(player);
      return withPing(roleId, 'New M+ exclusion request received!', {
        color: 0x9b59b6,
        title: 'New M+ Exclusion Request',
        fields: [
          field('Player', player, ''),
          { name: 'Submitted At', value: when(submittedAt) },
          field('Raider.io / Profile', profile, '*(none)*'),
          ...(text(p.raidLink) ? [field('Raid Droptimizer', p.raidLink, '')] : []),
          field('Notes', p.notes, '*(none)*')
        ],
        footer: { text: 'M+ Exclusion Request System' }
      });
    }
    case 'mainswap': {
      const from = text(p.fromNameRealm);
      const to = text(p.toNameRealm);
      need(from, to);
      return withPing(roleId, 'New main swap request received!', {
        color: 0x5865f2,
        title: 'New Main Swap Request',
        fields: [
          field('Raider', from, ''),
          field('Swapping To', text(p.spec) ? `${to}, ${text(p.spec)}` : to, ''),
          { name: 'Submitted At', value: when(submittedAt) },
          field('Notes', p.notes, '*(none)*')
        ],
        footer: { text: 'Approve or decline it on the Roster page' }
      });
    }
    case 'leave': {
      // #1860: leave set, changed or ended, by the raider or an officer.
      const player = text(p.nameRealm);
      const event = text(p.event);
      const from = text(p.startsOn);
      need(player, from, event);
      const until = text(p.endsOn);
      const range = until ? `${day(from)} to ${day(until)}` : `From ${day(from)}, no end date yet`;
      const who = p.byOfficer === true ? 'An officer' : player;
      const line =
        event === 'ended'
          ? `${who} ended ${p.byOfficer === true ? `${player}'s` : 'their'} Extended Leave.`
          : `${who} ${event === 'changed' ? 'changed' : 'set'} Extended Leave${p.byOfficer === true ? ` for ${player}` : ''}.`;
      return withPing(roleId, line, {
        color: 0xd9a441,
        title: event === 'ended' ? 'Leave Ended' : event === 'changed' ? 'Leave Changed' : 'Leave Set',
        // The ping line only shows with a ping role; this says it either way.
        description: line,
        fields: [
          field('Raider', player, ''),
          ...(event === 'ended' ? [] : [field('Away', range, '')]),
          field('Why', p.reason, '*(none)*'),
          { name: 'Submitted At', value: when(submittedAt) }
        ],
        footer: { text: 'Raid nights in range fill in as Extended Leave' }
      });
    }
    case 'mplusGroup': {
      // #1889: one line, not a card. Times show in each reader's own zone.
      const leader = text(p.leader).replace(/[<>]/g, '');
      const at = Math.floor(Date.parse(text(p.startsAt)) / 1000);
      need(leader, Number.isFinite(at) ? 'ok' : '');
      const n = (v: unknown) => (typeof v === 'number' ? v : 0);
      const keys = keyLabel({ key_min: n(p.keyMin), key_max: n(p.keyMax) || null });
      const wanted = neededLabel({ tank: n(p.tank), healer: n(p.healer), dps: n(p.dps) });
      const what = [text(p.dungeon), keys].filter(Boolean).join(', ');
      const link = siteUrl
        ? ` [${wanted ? 'Ask to join' : 'See the group'}](<${siteUrl.replace(/\/$/, '')}${text(p.path)}>)`
        : '';
      return {
        content: `${roleId ? `<@&${roleId}> ` : ''}**${leader}** started an M+ group for <t:${at}:F> (${what})${wanted ? ` and needs ${wanted}` : ''}.${link}`,
        embeds: [],
        allowed_mentions: mentions(roleId),
        flags: 4
      };
    }
    case 'signupsClosed': {
      // #1613: signups still open when the season started closed by themselves.
      const season = text(p.season);
      need(season);
      const list = <T>(v: unknown): T[] => (Array.isArray(v) ? v : []);
      const waiting = list<Payload>(p.waiting);
      const fields = [
        ...listField(
          'Needs an officer',
          waiting.map((w) => `${text(w.name)}: ${WAITING_REASONS[text(w.reason)] ?? 'could not be added'}`)
        ),
        ...listField('Joined the roster', list<string>(p.joined)),
        ...listField(
          'Changed character',
          list<Payload>(p.swapped).map((s) => `${text(s.from)} → ${text(s.to)}`)
        ),
        ...listField('Archived, did not sign up', list<string>(p.archived))
      ];
      // Pings only when someone has to act: this posts around midnight.
      return withPing(
        waiting.length ? roleId : null,
        waiting.length === 1 ? 'A signup needs an officer.' : `${waiting.length} signups need an officer.`,
        {
          color: 0x3498db,
          title: truncate(`${season} Signups Closed`, 256),
          description: fields.length
            ? 'The season started, so signups closed by themselves.'
            : 'The season started, so signups closed by themselves. Nobody joined or left the roster.',
          fields,
          footer: { text: 'Every change is in the Audit Log' }
        }
      );
    }
    case 'rsvp': {
      const charName = text(p.charName);
      const raidDate = text(p.raidDate);
      const status = text(p.status);
      need(charName, raidDate, status);
      // #2056, #1922: an officer's change names them; a clear says what it took away.
      const setBy = text(p.setBy);
      const cleared = p.cleared === true;
      const line = cleared
        ? `${setBy ? `${setBy} cleared ${charName}'s` : `${charName} cleared their`} ${status} for ${raidDate} (${backTo(p)})`
        : !setBy
          ? `${charName} marked themselves ${status} for ${raidDate}`
          : `${setBy} set ${charName} to ${status} for ${raidDate}`;
      return withPing(roleId, line, {
        color: 0xe0c23d,
        title: 'Raid RSVP Update',
        // The ping line only shows with a ping role; this names the officer, or says what was cleared, either way.
        ...(setBy || cleared ? { description: line } : {}),
        fields: [
          field('Player', charName, ''),
          field('Raid Date', raidDate, ''),
          field('Status', cleared ? `Cleared (was ${status})` : status, ''),
          field('Note', p.note, '*(none)*')
        ],
        footer: { text: 'Raid Calendar' }
      });
    }
  }
  throw new Error('No post for ' + action);
}

// The optional raid night reminder, sent as a DM (#895).
export function buildReminder(p: Payload): Message {
  const checkpoint = text(p.checkpoint);
  const raidDate = text(p.raidDate);
  need(text(p.discordId), checkpoint, raidDate);
  const startTime = text(p.startTime);
  const timezone = text(p.timezone);
  return {
    embeds: [
      {
        color: 0xe0c23d,
        title: 'Raid RSVP Needed',
        description: `This is an optional raid night in ${checkpoint === '24h' ? '24 hours' : '2 hours'} (${raidDate}${startTime ? ', ' + startTime : ''}${timezone ? ' ' + timezone : ''}). You haven't set a status yet -- please RSVP on the calendar.`
      }
    ],
    allowed_mentions: mentions(null)
  };
}
