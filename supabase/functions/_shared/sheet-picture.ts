// The raid night post's roster drawn as a picture (#983): each raider who is
// in, their name in its class colour with the spec under it and the spec
// icon before it, grouped Tanks, Healers, Melee and Ranged under a heading
// with the count, in columns by role (#1969). A Late raider stays in with
// "Late" after the name. Anyone out stays in the embed's text list.
//
// Pure: the SVG is built here and turned into a PNG by sheet-picture-draw.ts,
// so tests/edge checks the layout without a renderer.
import type { Night, RosterRow, Rsvp } from './signup-sheet.ts';

export type PictureRaider = { name: string; className: string; spec: string; late: boolean };
export type PictureGroup = { label: string; raiders: PictureRaider[] };
export type Picture = { groups: PictureGroup[] };

const GROUPS: Array<[string, string]> = [
  ['Tank', 'Tanks'],
  ['Heal', 'Healers'],
  ['Melee', 'Melee'],
  ['Ranged', 'Ranged']
];

// The app's class colours (app/src/styles/tokens.css, --class-*).
export const CLASS_COLORS: Record<string, string> = {
  'Death Knight': '#e55870',
  'Demon Hunter': '#bd64da',
  Druid: '#ff7c0a',
  Evoker: '#359984',
  Hunter: '#aad372',
  Mage: '#3fc7eb',
  Monk: '#00ff98',
  Paladin: '#f48cba',
  Priest: '#ffffff',
  Rogue: '#fff468',
  Shaman: '#0c87ff',
  Warlock: '#8788ee',
  Warrior: '#c69b6d'
};

// The app's icon file for a spec: app/public/spec-icons/<class>-<spec>.jpg.
export const specIconKey = (className: string, spec: string) =>
  `${className}-${spec}`.toLowerCase().replace(/\s+/g, '-');

const displayName = (p: RosterRow) => p.nickname || p.nameRealm.split('-')[0].trim();

// Who the picture shows, by the sheet's own rules: in unless answered (none on
// an optional night), Attending counts as in, Late stays in and is marked,
// the bench and anyone with no role are left to the text (Unassigned there).
// Anyone with a role is drawn, a missing class or spec only costing the icon
// and colour, so the picture never drops someone the columns would list
// (CodeRabbit on #1760).
export function pictureOf(roster: RosterRow[], rsvps: Rsvp[], night: Night): Picture {
  const answers = new Map(rsvps.map((r) => [r.playerId, r.status]));
  const groups = GROUPS.map(([role, label]) => ({ role, label, raiders: [] as PictureRaider[] }));
  for (const p of roster) {
    if (p.isBench) continue;
    const status = answers.get(p.id) ?? (night.isOptional ? 'No Response' : 'Present');
    if (status !== 'Present' && status !== 'Attending' && status !== 'Late') continue;
    const group = groups.find((g) => g.role === p.role);
    if (!group) continue;
    group.raiders.push({
      name: displayName(p),
      className: p.className ?? '',
      spec: p.spec ?? '',
      late: status === 'Late'
    });
  }
  return {
    groups: groups
      .filter((g) => g.raiders.length)
      .map(({ label, raiders }) => ({ label, raiders: raiders.sort((a, b) => a.name.localeCompare(b.name)) }))
  };
}

export const pictureCount = (picture: Picture) => picture.groups.reduce((n, g) => n + g.raiders.length, 0);

// "Tanks 2 · Healers 4 · Melee 8 · Ranged 9", for the post's text; the
// picture leaves it out and keeps each group's own count (#1969).
export const countsLine = (picture: Picture) => picture.groups.map((g) => `${g.label} ${g.raiders.length}`).join(' · ');

// The picture's alt text: everyone it shows, by role, with the spec and class
// it draws and a Late one marked (CodeRabbit on #1760). Discord takes up to
// 1024 characters, about 25 raiders' worth.
const altOf = (r: PictureRaider) =>
  [r.name, [r.spec, r.className].filter(Boolean).join(' ')].filter(Boolean).join(', ') + (r.late ? ' (Late)' : '');

export function pictureAltText(picture: Picture): string {
  const text = picture.groups.map((g) => `${g.label}: ${g.raiders.map(altOf).join('; ')}.`).join(' ');
  return text.length > 1024 ? text.slice(0, 1023) + '…' : text;
}

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A name too long for its column is cut with an ellipsis (no text measuring
// in the renderer; 11 characters fit beside a Late at this size).
const fit = (s: string, max = 11) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

// Columns by role, one raider a line (#1969, look C picked by Kat on
// 2026-12-04): Tanks over Healers, then Melee, then Ranged, side by side.
// Discord shows the picture about 400 px wide in the post and shrinks a tall
// one further, so the picture stays short and wide, and its text is drawn
// big enough to read at 40%: a name 30 px here is 12 there.
export const WIDTH = 1000;
const PAD = 24;
const COLUMN = (WIDTH - PAD * 2) / 3;
const LINE = 65;
const HEADING = 55;
const GAP = 20;
const COLUMNS = [['Tanks', 'Healers'], ['Melee'], ['Ranged']];

// The picture as SVG. `icons` holds each spec icon as a data: URL, by
// specIconKey(); a missing one leaves its space empty.
export function pictureSvg(picture: Picture, icons: Map<string, string>): string {
  const parts: string[] = [];
  let bottom = 0;
  COLUMNS.forEach((labels, c) => {
    const x = PAD + c * COLUMN;
    let y = PAD;
    for (const group of picture.groups.filter((g) => labels.includes(g.label))) {
      parts.push(
        `<text x="${x}" y="${y + 30}" font-size="30" font-weight="700" fill="#e8eaf0">${escape(group.label)}` +
          `<tspan dx="12" font-size="25" font-weight="400" fill="#9aa3b5">${group.raiders.length}</tspan></text>`,
        `<rect x="${x}" y="${y + 42}" width="${COLUMN - 24}" height="1" fill="#2a3040"/>`
      );
      y += HEADING;
      for (const r of group.raiders) {
        const icon = icons.get(specIconKey(r.className, r.spec));
        if (icon) parts.push(`<image href="${icon}" x="${x}" y="${y + 8}" width="50" height="50"/>`);
        parts.push(
          `<text x="${x + 62}" y="${y + 32}" font-size="30" font-weight="700" fill="${CLASS_COLORS[r.className] ?? '#e8eaf0'}">${escape(fit(r.name))}` +
            (r.late ? `<tspan dx="10" font-size="25" fill="#f5b14c">Late</tspan>` : '') +
            `</text>`,
          `<text x="${x + 62}" y="${y + 59}" font-size="22" fill="#9aa3b5">${escape(r.spec)}</text>`
        );
        y += LINE;
      }
      y += GAP;
    }
    bottom = Math.max(bottom, y - GAP);
  });
  const height = bottom + PAD;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="Onest">` +
    `<rect width="${WIDTH}" height="${height}" fill="#11141b"/>` +
    parts.join('') +
    `</svg>`
  );
}

// What the picture shows, as a short key: the posted file is named after it,
// so a run can tell an unchanged sheet from a changed one without drawing.
export async function pictureKey(picture: Picture, text: unknown): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify({ picture, text }));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...hash.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
