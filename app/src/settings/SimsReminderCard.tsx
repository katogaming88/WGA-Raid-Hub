import { useId, useState } from 'react';
import { Link } from 'react-router';
import { usePageCan } from '../auth/access';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { errorMessage } from '../lib/errors';
import { timeAgoLabel } from '../profile/profile';
import { DAY_ORDER, DAY_SHORT, QUIET_ZONES, type DiscordPost, type DiscordServer } from './discord';
import { ChannelField, TestMessage } from './DiscordSettingsPage';
import { SettingRow, SettingsGroup } from './SettingRows';
import { useDiscordServer, useDiscordSettings, useSetSimsReminder } from './useDiscordSettings';

// Settings > Loot > Sims, Discord reminder (#1891; mockup decided with Kat
// 2026-10-18): the channel, days and time the bot tags raiders who need a sim.
// It saves apart from the sim settings above it: whoever may change the team's
// Discord settings sets it, the team leader or not.
export function SimsReminderCard() {
  const { can } = usePageCan();
  return (
    <SettingsGroup title="Discord reminder">
      {can('manageDiscord') ? (
        <ReminderSettings />
      ) : (
        <p className="text-muted set-note">Only someone who can change the team’s Discord settings can set this.</p>
      )}
    </SettingsGroup>
  );
}

function ReminderSettings() {
  const team = useTeam();
  const { guild } = useAddress();
  const settings = useDiscordSettings(team.id);
  const discord = useDiscordServer(team.id);
  return (
    <DataState query={bothQueries(settings, discord)} label="your Discord settings">
      {([saved, read]) => {
        if (!saved.server_id || !read.server?.botIn) {
          return (
            <p className="text-muted set-note">
              The bot isn’t in your team’s Discord server yet. Add it on{' '}
              <Link to={`/g/${guild.key}/t/${team.key}/officer/settings/discord`}>Discord settings</Link> first.
            </p>
          );
        }
        const post = saved.posts.find((p) => p.kind === 'sims_reminder') ?? null;
        return <ReminderForm key={JSON.stringify(post)} teamId={team.id} post={post} server={read.server} />;
      }}
    </DataState>
  );
}

function ReminderForm({ teamId, post, server }: { teamId: number; post: DiscordPost | null; server: DiscordServer }) {
  const id = useId();
  const { announce } = useStatus();
  const save = useSetSimsReminder(teamId);
  const saved = {
    on: Boolean(post?.channel_id),
    channelId: post?.channel_id ?? '',
    days: post?.post_weekdays ?? [],
    time: (post?.post_time ?? '18:00').slice(0, 5),
    zone: post?.post_timezone ?? QUIET_ZONES[0]!.id
  };
  const [s, setS] = useState(saved);
  const set = (patch: Partial<typeof saved>) => setS((old) => ({ ...old, ...patch }));
  const days = DAY_ORDER.filter((d) => s.days.includes(d));
  const shape = (x: typeof saved) => (x.on ? JSON.stringify([x.channelId, [...x.days].sort(), x.time, x.zone]) : 'off');
  const dirty = shape(s) !== shape(saved);
  const missing = !s.on
    ? null
    : !s.channelId
      ? 'Pick a channel.'
      : !days.length
        ? 'Pick at least one day.'
        : !s.time
          ? 'Pick a time.'
          : null;

  const onSave = () =>
    save.mutate(
      { channelId: s.on ? s.channelId : null, days, time: s.time, timezone: s.zone },
      {
        onSuccess: () => announce('success', s.on ? 'Saved!' : 'Turned off.'),
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <>
      <SettingRow
        title="Post who needs a sim"
        hint="Tags raiders with no sim or an out-of-date one, by the settings above. Nothing posts when nobody needs one."
      >
        <label className="set-choice">
          <input type="checkbox" checked={s.on} onChange={(e) => set({ on: e.target.checked })} />
          Post a reminder in Discord
        </label>
        {post?.last_posted_at && <p className="text-muted">Last posted {timeAgoLabel(post.last_posted_at)}</p>}
      </SettingRow>
      {s.on && (
        <>
          <SettingRow title="Where" hint="Pick a channel your raiders can see, or the tags won’t reach them.">
            <ChannelField
              server={server}
              value={s.channelId}
              onChange={(channelId) => set({ channelId })}
              saved={post?.channel_id ?? null}
            />
            <TestMessage teamId={teamId} server={server} channelId={s.channelId} kind="sims_reminder" />
          </SettingRow>
          <SettingRow
            title="When"
            hint="Once on each day picked. Turned on or changed after today’s time, it starts with the next day. Quiet hours hold it until they end."
          >
            <fieldset className="field discord-fieldset">
              <legend className="field-label">Days</legend>
              <div className="discord-days">
                {DAY_ORDER.map((d) => (
                  <label key={d} className="set-choice">
                    <input
                      type="checkbox"
                      checked={s.days.includes(d)}
                      onChange={(e) => set({ days: e.target.checked ? [...s.days, d] : s.days.filter((x) => x !== d) })}
                    />
                    {DAY_SHORT[d]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="discord-when">
              <div className="field">
                <label className="field-label" htmlFor={`${id}-time`}>
                  Time
                </label>
                <input
                  id={`${id}-time`}
                  className="input"
                  type="time"
                  value={s.time}
                  onChange={(e) => set({ time: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor={`${id}-zone`}>
                  Time zone
                </label>
                <select
                  id={`${id}-zone`}
                  className="select"
                  value={s.zone}
                  onChange={(e) => set({ zone: e.target.value })}
                >
                  {QUIET_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </SettingRow>
        </>
      )}
      <div className="settings-row set-note">
        <button
          type="button"
          className="button button-primary"
          disabled={!dirty || missing !== null || save.isPending}
          onClick={onSave}
        >
          {save.isPending ? 'Saving…' : 'Save reminder'}
        </button>
        <span className="text-muted">{dirty && missing}</span>
      </div>
    </>
  );
}
