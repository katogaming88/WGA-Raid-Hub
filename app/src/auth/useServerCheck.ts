import { useStatus } from '../components/Status';
import { useSupabaseMutation } from '../data/query';
import { reportError } from '../lib/errors';

export type CheckGuild = { guildKey: string } | { inviteCode: string };
type Answer = { inServer: boolean | null; guildName: string | null };

// After connecting Discord (#2358): warns when that account isn't in the
// guild's Discord, since it may be an old alt. Never blocks, and says nothing
// when the bot can't tell or the check fails.
export function useServerCheck(account: string | null) {
  const { announce } = useStatus();
  return useSupabaseMutation<Answer | null, CheckGuild>(
    async (client, guild) => {
      const { data, error } = await client.functions.invoke('discord-settings', {
        body: { action: 'my_membership', ...guild }
      });
      // Reported here, not thrown: a thrown one would show as a failed save.
      if (error) reportError(error, { where: 'discord-server-check' });
      return { data: error ? null : (data as Answer), error: null };
    },
    {
      key: ['discord-server-check'],
      refreshes: [],
      onSuccess: (answer) => {
        if (answer?.inServer !== false) return;
        announce(
          'warning',
          `${account ?? 'That Discord account'} isn’t in ${answer.guildName ?? 'the guild'}’s Discord. If you meant to connect a different account, ask in the support Discord to have it changed. If you haven’t joined the server yet, you can ignore this.`
        );
      }
    }
  );
}
