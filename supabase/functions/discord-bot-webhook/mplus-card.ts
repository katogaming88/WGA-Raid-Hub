// An M+ group's card in the team's M+ groups channel (#2304). The queue posts
// it once, with the ping; the drain's sweep then edits it whenever the database
// marks it due (who is in the group changed) and once more at the start, and
// removes it when the group is deleted. Each edit is drawn from the group as it
// is now. A card someone deleted in Discord is left alone, never posted again.
//
// No reads or Discord calls of its own, like mplus-reminders.ts.
import { type Group, ASK_PREFIX, BLUE, brings, isFull, leaderName, people, run } from '../_shared/mplus-group.ts';
import { GROUP_SIZE, neededLabel, placesOpen } from '../_shared/mplus.ts';
import type { DiscordCall } from '../_shared/signup-sheet.ts';
import { type Message, mentions } from './posts.ts';

const GRAY = 0x6b7280;

export type DueCard = {
  groupId: number;
  channelId: string;
  messageId: string;
  // As read, so a change made while the card is being edited is noticed.
  refreshAt: string;
};

export interface MplusCardDb {
  group(groupId: number): Promise<Group | null>;
  // A card just posted, due at once: the group may have changed as it went out.
  save(groupId: number, channelId: string, messageId: string, now: Date): Promise<void>;
  due(now: Date, limit: number): Promise<DueCard[]>;
  // Up to date until `next`; due again now if anything marked it meanwhile.
  settle(card: DueCard, next: string | null): Promise<void>;
  forget(groupId: number): Promise<void>;
}

const plain = (name: string) => name.replace(/[<>]/g, '');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function groupCard(g: Group, roleId: string | null, now: Date, siteUrl: string | undefined): Message {
  const at = Math.floor(Date.parse(g.startsAt) / 1000);
  const started = Date.parse(g.startsAt) <= now.getTime();
  const open = !started && !isFull(g);
  const wanted = neededLabel(placesOpen(g, g.members));
  const needs = [...(wanted ? [capital(wanted)] : []), ...(g.armor ? [`${g.armor} preferred`] : [])];
  const buttons = [
    ...(open ? [{ type: 2, style: 1, label: 'Ask to join', custom_id: ASK_PREFIX + g.id }] : []),
    ...(siteUrl ? [{ type: 2, style: 5, label: 'Open on Raid Hub', url: siteUrl.replace(/\/$/, '') + g.path }] : [])
  ];
  return {
    ...(roleId ? { content: `<@&${roleId}> ${plain(leaderName(g))} started an M+ group.` } : {}),
    embeds: [
      {
        color: open ? BLUE : GRAY,
        title: run(g),
        description: [
          ...(started ? ['**This run has started.**'] : isFull(g) ? ['**This group is full.**'] : []),
          `<t:${at}:F> (<t:${at}:R>)`,
          ...(g.note ? [`"${g.note}"`] : [])
        ].join('\n'),
        fields: [
          {
            name: `In the group (${people(g).length} of ${GROUP_SIZE})`,
            value:
              people(g)
                .map((m) => `${plain(m.name)} (${brings(m)})${m.player_id === g.leader_player_id ? ', leader' : ''}`)
                .join('\n') || 'Nobody'
          },
          ...(open && needs.length ? [{ name: 'Still needs', value: needs.join('\n') }] : [])
        ]
      }
    ],
    components: buttons.length ? [{ type: 1, components: buttons }] : [],
    allowed_mentions: mentions(roleId)
  };
}

const PER_RUN = 25;
// Discord is down after this many: the rest stay due for the next minute.
const MAX_UNANSWERED = 3;

export async function sweepMplusCards(ctx: {
  db: MplusCardDb;
  discord: DiscordCall;
  siteUrl?: string;
  now: Date;
}): Promise<{ updated: number; failed: number }> {
  const counts = { updated: 0, failed: 0 };
  const log = (what: string, err: unknown) => {
    counts.failed++;
    console.error(`M+ cards: ${what}:`, err instanceof Error ? err.message : err);
  };
  let cards: DueCard[];
  try {
    cards = await ctx.db.due(ctx.now, PER_RUN);
  } catch (err) {
    log('not read', err);
    return counts;
  }
  for (const card of cards) {
    if (counts.failed >= MAX_UNANSWERED) break;
    try {
      const group = await ctx.db.group(card.groupId);
      const message = `/channels/${card.channelId}/messages/${card.messageId}`;
      const { status } = group
        ? await ctx.discord('PATCH', message, groupCard(group, null, ctx.now, ctx.siteUrl))
        : await ctx.discord('DELETE', message);
      // The bot's token refused, rate limited or Discord down: still due next minute.
      if (status === 401 || status === 429 || status >= 500) {
        log(`group ${card.groupId}`, `Discord answered ${status}`);
        continue;
      }
      // Deleted in Discord, or a channel the bot can't use any more.
      if (!group || status === 403 || status === 404) {
        await ctx.db.forget(card.groupId);
      } else {
        // Refused for good (400): asking again would get the same answer.
        if (status !== 200) log(`group ${card.groupId}`, `Discord answered ${status}`);
        await ctx.db.settle(card, Date.parse(group.startsAt) > ctx.now.getTime() ? group.startsAt : null);
      }
      if (status < 300) counts.updated++;
    } catch (err) {
      log(`group ${card.groupId}`, err);
    }
  }
  return counts;
}
