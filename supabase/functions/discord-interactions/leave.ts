// /raider leave (#1985): the raider's own leave from Discord, the same rules as
// the site (#1860). Kat picked the pop-up and buttons: the command shows the
// leave with Set leave, or Change dates and End leave now; Set leave and
// Change dates open a pop-up. No I/O here: handler.ts reads and writes.

export type Leave = { startsOn: string; endsOn: string | null; reason: string };

export const LEAVE_SET_PREFIX = 'raider-leave-set:';
export const LEAVE_EDIT_PREFIX = 'raider-leave-edit:';
export const LEAVE_END_PREFIX = 'raider-leave-end:';
export const LEAVE_SAVE_PREFIX = 'raider-leave-save:';
export const REASON_MAX = 500;
const ORANGE = 0xd9a441;

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december'
];

const iso = (y: number, m: number, d: number): string | null => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date.toISOString().slice(0, 10)
    : null;
};

// A date as a raider would type it: 2026-12-03, 12/3, 12/3/2026, Dec 3,
// December 3, Dec 3 2026. With no year, the one that puts it nearest today:
// in December, "Jan 5" is next January. An end date passes its start as
// onOrAfter and takes the first match from there. Null when it can't be read.
export function readDay(typed: string, today: string, onOrAfter?: string): string | null {
  const t = typed.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ');
  if (!t) return null;
  let y: number | null = null;
  let m: number;
  let d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (match) return iso(+match[1], +match[2], +match[3]);
  match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t);
  if (match) {
    m = +match[1];
    d = +match[2];
    if (match[3]) y = match[3].length === 2 ? 2000 + +match[3] : +match[3];
  } else {
    match = /^([a-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(t);
    if (!match) return null;
    // "Dec", "Sept", "December": the start of a month's name, three letters or more.
    const word = match[1];
    m = word.length >= 3 ? MONTHS.findIndex((name) => name.startsWith(word)) + 1 : 0;
    if (m === 0) return null;
    d = +match[2];
    if (match[3]) y = +match[3];
  }
  if (y !== null) return iso(y, m, d);
  const thisYear = +today.slice(0, 4);
  const candidates = [thisYear - 1, thisYear, thisYear + 1]
    .map((year) => iso(year, m, d))
    .filter((v): v is string => v !== null);
  if (candidates.length === 0) return null;
  // An end date: the first one on or after the start, so "Dec 3" to "Jul 1"
  // is next July (fresh review, PR #1989).
  if (onOrAfter) return candidates.find((c) => c >= onOrAfter) ?? candidates[candidates.length - 1];
  const at = Date.parse(today + 'T00:00:00Z');
  return candidates.reduce((best, c) =>
    Math.abs(Date.parse(c + 'T00:00:00Z') - at) < Math.abs(Date.parse(best + 'T00:00:00Z') - at) ? c : best
  );
}

// "Dec 3", the way the site shows a date.
export const shortDay = (iso: string): string =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// Running or coming leave; ended leave reads as none.
export const current = (leave: Leave | null, today: string): Leave | null =>
  leave && (leave.endsOn === null || leave.endsOn >= today) ? leave : null;

const button = (label: string, customId: string, style: number) => ({
  type: 2,
  style,
  label,
  custom_id: customId
});

// What /raider leave answers, and what a save or an end answers after.
export function leaveMessage(teamId: number, teamName: string, leave: Leave | null, today: string, said?: string) {
  if (!leave) {
    return {
      content:
        (said ? said + '\n\n' : '') +
        `You're not on leave with **${teamName}**. Away for a while? Set your leave and those raid nights fill in on their own. Officers are told.`,
      embeds: [],
      components: [{ type: 1, components: [button('Set leave', LEAVE_SET_PREFIX + teamId, 1)] }]
    };
  }
  const started = leave.startsOn <= today;
  const away = leave.endsOn
    ? `${shortDay(leave.startsOn)} to ${shortDay(leave.endsOn)}`
    : `From ${shortDay(leave.startsOn)}, no end date yet`;
  return {
    content: said ?? '',
    embeds: [
      {
        color: ORANGE,
        title: `${started ? 'On Extended Leave' : 'Extended Leave'} with ${teamName}`,
        fields: [
          { name: 'Away', value: away },
          { name: 'Why', value: leave.reason }
        ],
        footer: {
          text: 'Raid nights in that range fill in as Extended Leave. Back early? End it and the next night counts as normal.'
        }
      }
    ],
    components: [
      {
        type: 1,
        components: [
          button('Change dates', `${LEAVE_EDIT_PREFIX}${teamId}:${leave.startsOn}:${leave.endsOn ?? ''}`, 2),
          button(started ? 'End leave now' : 'Cancel leave', LEAVE_END_PREFIX + teamId, 4)
        ]
      }
    ]
  };
}

const field = (customId: string, label: string, opts: Record<string, unknown>) => ({
  type: 1,
  components: [{ type: 4, custom_id: customId, label, ...opts }]
});

// The pop-up. Discord shows no hint under a field, so the examples are the
// placeholders. Change dates fills in the dates (as 2026-12-03, so the year
// stays what it was: CodeRabbit on PR #1989) and the reason it had. No
// read may come before a pop-up, so it names no team.
export function leaveModal(teamId: string, from = '', until = '', reason = '') {
  return {
    custom_id: LEAVE_SAVE_PREFIX + teamId,
    title: 'Set leave',
    components: [
      field('from', 'From', {
        style: 1,
        required: true,
        max_length: 20,
        placeholder: 'Like Dec 3, 12/3 or 2026-12-03',
        ...(from ? { value: from } : {})
      }),
      field('until', "Until (leave empty if you don't know yet)", {
        style: 1,
        required: false,
        max_length: 20,
        placeholder: 'Like Dec 20',
        ...(until ? { value: until } : {})
      }),
      field('why', 'Why you are away', {
        style: 2,
        required: true,
        max_length: REASON_MAX,
        placeholder: 'For example: military deployment, surgery, a new baby, moving',
        ...(reason ? { value: reason } : {})
      })
    ]
  };
}

export const BAD_DAY = (typed: string) => `Couldn't read "${typed}" as a date. Try Dec 3, 12/3 or 2026-12-03.`;
export const LEAVE_SAVED = 'Saved. Officers are told.';
export const LEAVE_ENDED = 'Your leave is ended; the next raid night counts as normal.';

// What the raider is told when the database refuses their leave: its own
// words, which are written for them. Null for an error that isn't a refusal.
export function leaveRefusal(message: string): string | null {
  const plain = [
    'Leave you set yourself',
    'The leave ends before it starts',
    'Say why you are away',
    'Say when the leave starts',
    'The reason is at most',
    'There is no leave to end',
    "You are not on this team's roster"
  ];
  return plain.some((p) => message.includes(p)) ? message : null;
}
