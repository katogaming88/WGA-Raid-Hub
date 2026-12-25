// M+ group reminders (#1889): a direct message before the run, at the time each
// raider picked. claim_mplus_reminders() takes the ones due, each once, and
// only for members. Runs every minute with the queue's drain. One Discord did
// not answer is given back and tried again next minute, until the group
// starts; one it won't deliver is noted, so the page can tell the raider.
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
};

export interface MplusReminderDb extends DmChecks {
  claim(): Promise<MplusReminder[]>;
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
  let due: MplusReminder[] = [];
  try {
    due = await ctx.db.claim();
  } catch (err) {
    counts.failed++;
    console.error('M+ reminders: not read:', err instanceof Error ? err.message : err);
  }
  for (const r of due) {
    try {
      const result = await sendDm(ctx.discord, r.discordId, reminderDm(r, ctx.siteUrl));
      if (result === 'down') await ctx.db.giveBack(r);
      if (result === 'sent' || result === 'closed') await ctx.db.saveDm(r.discordId, result === 'sent');
      if (result === 'sent') counts.sent++;
      else {
        counts.failed++;
        console.error(`M+ reminders: group ${r.groupId}, character ${r.playerId}: ${result}`);
      }
    } catch (err) {
      counts.failed++;
      console.error(`M+ reminders: group ${r.groupId}:`, err instanceof Error ? err.message : err);
    }
  }
  return counts;
}
