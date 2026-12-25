// M+ group reminders (#1889): a direct message before the run, at the time each
// raider picked. claim_mplus_reminders() takes the ones due, each once, and
// only for members. Runs every minute with the queue's drain. One Discord did
// not answer is given back and tried again next minute, until the group
// starts; one it won't deliver is noted, so the page can tell the raider. A run
// that dies between taking one and sending it loses that one, rather than risk
// sending it over and over.
//
// No reads or Discord calls of its own, like sims-reminder.ts.
import { type DmChecks, sendDm } from '../_shared/dm.ts';
import { keyLabel } from '../_shared/mplus.ts';
import type { DiscordCall } from '../_shared/signup-sheet.ts';

export type MplusReminder = {
  groupId: number;
  playerId: number;
  discordId: string;
  // The group's address on the site, without the host.
  path: string;
  startsAt: string;
  dungeon: string | null;
  keyMin: number;
  keyMax: number | null;
  // "Ana (Tank)", the leader first.
  members: string[];
  // When this try took it.
  claimedAt: string;
};

// How many one run sends; the rest go a minute later.
const PER_RUN = 25;
// Discord is down after this many: stop and give them back before the run can
// time out holding them.
const MAX_UNANSWERED = 3;

export interface MplusReminderDb extends DmChecks {
  // The next one due, or null.
  claim(): Promise<MplusReminder | null>;
  giveBack(r: MplusReminder): Promise<void>;
  // The Discord account on a signed-in user's profile.
  discordIdOf(userId: string): Promise<string | null>;
}

const plain = (name: string) => name.replace(/[<>]/g, '');

export function reminderDm(r: MplusReminder, siteUrl: string | undefined) {
  const at = Math.floor(Date.parse(r.startsAt) / 1000);
  return {
    content: [
      `Your M+ group starts <t:${at}:R>, at <t:${at}:t>.`,
      `**${r.dungeon ?? 'Any dungeon'}**, ${keyLabel({ key_min: r.keyMin, key_max: r.keyMax })}`,
      `In the group: ${r.members.map(plain).join(', ')}`,
      ...(siteUrl ? [`[Open the group](<${siteUrl.replace(/\/$/, '')}${r.path}>)`] : [])
    ].join('\n')
  };
}

export async function sweepMplusReminders(ctx: {
  db: MplusReminderDb;
  discord: DiscordCall;
  siteUrl?: string;
}): Promise<{ sent: number; failed: number }> {
  const counts = { sent: 0, failed: 0 };
  const log = (what: string, err: unknown) => {
    counts.failed++;
    console.error(`M+ reminders: ${what}:`, err instanceof Error ? err.message : err);
  };
  // Given back once the run is over, or the next claim would take them again.
  const unanswered: MplusReminder[] = [];
  // One at a time, so each is checked against who is in the group right now.
  for (let n = 0; n < PER_RUN && unanswered.length < MAX_UNANSWERED; n++) {
    let r: MplusReminder | null;
    try {
      r = await ctx.db.claim();
    } catch (err) {
      log('not read', err);
      break;
    }
    if (!r) break;
    const result = await sendDm(ctx.discord, r.discordId, reminderDm(r, ctx.siteUrl));
    if (result === 'sent') counts.sent++;
    else log(`group ${r.groupId}, character ${r.playerId}`, result);
    if (result === 'down') unanswered.push(r);
    if (result === 'sent' || result === 'closed') {
      await ctx.db.saveDm(r.discordId, result === 'sent').catch((err) => log('check not saved', err));
    }
  }
  for (const r of unanswered) {
    await ctx.db.giveBack(r).catch((err) => log(`group ${r.groupId} not given back`, err));
  }
  return counts;
}
