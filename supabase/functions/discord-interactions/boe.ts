// /boe found (#1745): a BoE find reported from Discord, the same as the
// site's form. Which items and characters it takes is the database's
// (boe_season_items(), discord_boe_characters(), discord_submit_boe_found()).

export type BoeReport = {
  item: string;
  track: string;
  rank: string;
  character: string | null;
  note: string | null;
  donate: boolean;
};
export type BoeResult =
  | { ok: true; id: number; item: string; finder: string }
  // A refusal worded for people.
  | { ok: false; message: string };

// TRACKS and RANKS in app/src/boe/boe.ts: the app's tree isn't deployed with
// the functions.
export const BOE_TRACKS = ['Champion', 'Hero', 'Myth'];
export const BOE_RANKS = ['1/6', '2/6', '3/6', '4/6', '5/6', '6/6'];
export const BOE_NOTE_MAX = 500;
export const BOE_UNSURE =
  'Something went wrong, and the find may or may not have been saved. Check the BoE page before you report it again.';

// Accents and capitals don't matter: "katorri" finds Katorrí.
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

// The names with what is typed in them; 25 is the most Discord shows.
export const nameChoices = (names: string[], typed: string) =>
  names
    .filter((n) => plain(n).includes(plain(typed)))
    .slice(0, 25)
    .map((n) => ({ name: n, value: n }));

export const readBoeReport = (value: (name: string) => string | undefined): BoeReport => ({
  item: value('item') ?? '',
  track: value('track') ?? '',
  rank: value('rank') ?? '',
  character: value('character')?.trim() || null,
  note: value('note')?.trim() || null,
  donate: value('donate') === 'yes'
});

export function boeMessage(teamName: string, report: BoeReport, saved: BoeResult & { ok: true }) {
  const what = `**${saved.item}** (${report.track} ${report.rank}), found by ${saved.finder}`;
  const cut = report.donate ? 'Your cut goes to the guild when it sells.' : 'You get your cut when it sells.';
  return `Reported for ${teamName}: ${what}. It's on the BoE page now. ${cut}`;
}
