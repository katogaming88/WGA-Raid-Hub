import { useId, useState } from 'react';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { ChannelOptions } from '../settings/ChannelOptions';
import { channelName, channelProblem } from '../settings/discord';
import { SettingRow } from '../settings/SettingRows';
import {
  useGuildDiscord,
  useSetGuildDiscordPost,
  useTestGuildPost,
  type BoePostKind,
  type GuildDiscord
} from './useGuildSettings';

const POSTS: { kind: BoePostKind; title: string; hint: string }[] = [
  { kind: 'boe_found', title: 'Finds', hint: 'Posts each find a raider reports. Pings nobody.' },
  { kind: 'boe_sold', title: 'Sales', hint: 'Posts each sale and pings the finder to collect their gold.' }
];

// The Discord channels the bot posts the guild's BoE finds and sales in
// (#1087), picked from the servers the guild's teams already use.
export function BoeChannels({ guildId }: { guildId: number }) {
  const discord = useGuildDiscord(guildId);
  return (
    <DataState query={discord} label="your Discord channels">
      {(read) =>
        read.servers.length === 0 && read.posts.length === 0 ? (
          <p className="text-muted set-note">
            To post finds and sales in Discord, first pick a server on one of your teams’ Settings, under Discord.
          </p>
        ) : (
          POSTS.map((post) => <ChannelRow key={post.kind} guildId={guildId} post={post} read={read} />)
        )
      }
    </DataState>
  );
}

function ChannelRow({ guildId, post, read }: { guildId: number; post: (typeof POSTS)[number]; read: GuildDiscord }) {
  const { kind, title, hint } = post;
  const problemId = useId();
  const { announce } = useStatus();
  const save = useSetGuildDiscordPost(guildId);
  const test = useTestGuildPost(guildId);
  const saved = read.posts.find((p) => p.kind === kind)?.channel_id ?? '';
  // What is picked but not saved; null while it matches what is saved.
  const [draft, setDraft] = useState<string | null>(null);
  const channelId = draft ?? saved;
  const all = { channels: read.servers.flatMap((s) => s.channels) };
  const server = read.servers.find((s) => s.channels.some((c) => c.id === channelId));
  // Its channel was deleted, or no team uses its server any more.
  const gone = channelId !== '' && !server;
  const problem = gone
    ? 'The bot can’t post in this channel any more. Pick another, or turn this off.'
    : channelId
      ? channelProblem(all, channelId)
      : null;
  const several = read.servers.length > 1;

  const onSave = () =>
    save.mutate(
      { kind, channel: server ? { serverId: server.id, channelId } : null },
      {
        onSuccess: () => {
          setDraft(null);
          announce('success', channelId ? `${title} post in ${channelName(all, channelId)}.` : `${title} are off.`);
        },
        onError: (error) => announce('error', errorMessage(error))
      }
    );
  const onTest = () =>
    test.mutate(
      { kind, channelId },
      {
        onSuccess: () => announce('success', `Test message sent. Check ${channelName(all, channelId)}.`),
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <SettingRow
      title={title}
      hint={hint}
      save={{ changed: channelId !== saved, pending: save.isPending, disabled: problem !== null, onSave }}
    >
      <select
        className="select"
        aria-label={`${title} channel`}
        value={channelId}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? problemId : undefined}
        disabled={save.isPending}
        onChange={(e) => setDraft(e.target.value)}
      >
        <option value="">Off: don’t post</option>
        {saved && !all.channels.some((c) => c.id === saved) && <option value={saved}>A channel that’s gone</option>}
        {read.servers.map((s) => (
          <ChannelOptions key={s.id} channels={s.channels} server={several ? s.name : undefined} />
        ))}
      </select>
      <button
        type="button"
        className="button"
        onClick={onTest}
        disabled={!channelId || problem !== null || test.isPending}
      >
        {test.isPending ? 'Sending…' : 'Send a test'}
        <span className="visually-hidden"> to the {title} channel</span>
      </button>
      {problem && (
        <p id={problemId} className="discord-problem set-full boe-channel-problem">
          {problem}
        </p>
      )}
    </SettingRow>
  );
}
