// /raider received (#1744): Mark Received from Discord. The item box lists
// the raider's wishlist items before they type, then searches the season's.
// Which items those are, and whether a report counts at once, is the
// database's (discord_received_items(), discord_submit_self_received()).

// One item the raider can report. A stand-in (M+, Crafted, Catalyst) is on the
// wishlist once per slot, so its slot is part of what was picked.
export type ReceivedItem = { itemName: string; shownName: string; slot: string; placeholder: boolean };
export type ReceivedReport = {
  item: string;
  slot: string | null;
  track: string;
  mythTop: boolean;
  source: string;
  note: string | null;
};
export type ReceivedResult =
  | { ok: true; item: string; slot: string; autoApproved: boolean }
  // A refusal worded for people.
  | { ok: false; message: string };

// REPORT_SOURCES in app/src/profile/ProfileForms.tsx: the app's tree isn't
// deployed with the functions.
export const RECEIVED_SOURCES = [
  'Great Vault',
  'M+',
  'Crafted',
  'Catalyst',
  'Bonus Roll',
  'Weekly quest',
  'Pug raid',
  'Other'
];
const MYTH_TOP = 'Myth 9/6';
export const RECEIVED_TRACKS = [
  { name: 'Mythic 9/6', value: MYTH_TOP },
  { name: 'Mythic', value: 'Myth' },
  { name: 'Heroic', value: 'Hero' },
  { name: 'Champion (Normal)', value: 'Champion' }
];
export const RECEIVED_NOTE_MAX = 200;

// Shown in the item box when there is nothing to list yet. Discord has no way
// to show a hint there but as a choice; picked, it is refused as no item.
const hint = (name: string) => [{ name, value: '?' }];
export const TYPE_TO_SEARCH = hint("Type to search this season's items");
export const TEAM_FIRST = hint('Pick your team in the team box first');

export const itemChoices = (items: ReceivedItem[]) =>
  items.map((i) => ({
    name: `${i.shownName} (${i.slot})`.slice(0, 100),
    value: i.placeholder ? `${i.itemName}|${i.slot}` : i.itemName
  }));

export function readReport(value: (name: string) => string | undefined): ReceivedReport {
  const [item, slot] = (value('item') ?? '').split('|');
  const track = value('track') ?? '';
  return {
    item,
    slot: slot ?? null,
    track: track === MYTH_TOP ? 'Myth' : track,
    mythTop: track === MYTH_TOP,
    source: value('from') ?? '',
    note: value('note')?.trim() || null
  };
}

export function receivedMessage(teamName: string, report: ReceivedReport, saved: ReceivedResult & { ok: true }) {
  const track = RECEIVED_TRACKS.find((t) => t.value === (report.mythTop ? MYTH_TOP : report.track))?.name;
  const what = `**${saved.item}** (${saved.slot}, ${track}) from ${report.source}`;
  return saved.autoApproved
    ? `Marked received on ${teamName}: ${what}. It counts now, and it's on your profile.`
    : `Saved for ${teamName}'s officers to review: ${what}. It counts once they approve it, and then it's on your profile.`;
}
