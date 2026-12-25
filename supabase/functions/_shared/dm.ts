// One direct message from the bot, and whether it got through (#1889).
import type { DiscordCall } from './signup-sheet.ts';

// closed: Discord won't let the bot message them (they don't take messages
// from server members, blocked the bot or share no server with it). down: no
// answer or a rate limit, worth another try. refused: anything else.
export type DmResult = 'sent' | 'closed' | 'down' | 'refused';

export async function sendDm(discord: DiscordCall, discordId: string, message: object): Promise<DmResult> {
  const result = (status: number): DmResult =>
    status === 200 ? 'sent' : status === 403 ? 'closed' : status === 429 || status >= 500 ? 'down' : 'refused';
  try {
    const dm = await discord('POST', '/users/@me/channels', { recipient_id: discordId });
    if (dm.status !== 200) return result(dm.status);
    const sent = await discord('POST', `/channels/${dm.body?.id}/messages`, {
      ...message,
      allowed_mentions: { parse: [] }
    });
    return result(sent.status);
  } catch (err) {
    console.error('direct message: no answer from Discord:', err instanceof Error ? err.message : err);
    return 'down';
  }
}

// Whether the bot's last message to an account got through; null is never tried.
export interface DmChecks {
  canDm(discordId: string): Promise<boolean | null>;
  saveDm(discordId: string, canDm: boolean): Promise<void>;
}

const HELLO = {
  content: 'Your M+ group reminders will come here, as direct messages like this one.'
};

// Can the bot message them? Discord has no way to ask, so someone never
// messaged, or last seen closed, gets one short message; it goes out once.
// Null when Discord did not answer.
export async function checkDm(db: DmChecks, discord: DiscordCall, discordId: string): Promise<boolean | null> {
  if (await db.canDm(discordId)) return true;
  const result = await sendDm(discord, discordId, HELLO);
  if (result === 'down' || result === 'refused') return null;
  await db.saveDm(discordId, result === 'sent');
  return result === 'sent';
}
