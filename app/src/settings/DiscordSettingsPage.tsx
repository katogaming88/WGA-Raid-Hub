import { useId, useState } from 'react';
import { HelpLink } from '../help/HelpPanel';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { DiscordAccountNote } from '../auth/DiscordAccountNote';
import { DISCORD, useSession } from '../auth/session';
import { errorMessage } from '../lib/errors';
import { timeAgoLabel } from '../profile/profile';
import {
  DAY_ORDER,
  DAY_SHORT,
  POST_KINDS,
  activityLine,
  QUIET_ZONES,
  channelName,
  channelProblem,
  daysLabel,
  lineupWhen,
  postSummary,
  roleProblem,
  rsvpWhen,
  sheetTiming,
  simsReminderWhen,
  takenDays,
  teamsThere,
  type AfterRaid,
  type DiscordPost,
  type DiscordRead,
  type DiscordServer,
  type DiscordSettings,
  type GuildServer,
  type PostKind,
  type SignupSheet
} from './discord';
import {
  useDiscordActivity,
  useDiscordServer,
  useDiscordSettings,
  useRemoveSignupSheet,
  useSaveSignupSheet,
  useSendTestMessage,
  useSetDiscordPost,
  useSetRsvpPost,
  useSetWeeklyLineup,
  useSetDiscordServer,
  useSetQuietHours,
  useSetAfterRaid
} from './useDiscordSettings';
import { addBot } from './connectServer';
import '../characters/characters.css';
import { Icon } from '../components/Icon';
import { ChannelOptions } from './ChannelOptions';
import { SettingRow, SettingsGroup, SettingsGroups } from './SettingRows';
import './settings.css';

// Settings › Discord (#994): where the bot posts for this team and whom it
// pings, picked from lists read live from Discord. No id is ever typed.
// Each dialog saves on its own, so the page has no Save bar.
export function DiscordSettingsPage() {
  const team = useTeam();
  const settings = useDiscordSettings(team.id);
  const discord = useDiscordServer(team.id);

  return (
    <section className="page settings-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Discord settings</h1>
      </div>
      <p className="text-muted">
        What the bot posts in your Discord for this team, where, and who it pings. New to this?{' '}
        <Link to="/help/discord-setup">Set up Discord for your team</Link>. <HelpLink />
      </p>
      <DataState query={bothQueries(settings, discord)} label="your Discord settings">
        {([saved, read]) => <DiscordBody teamId={team.id} saved={saved} read={read} />}
      </DataState>
    </section>
  );
}

function DiscordBody({ teamId, saved, read }: { teamId: number; saved: DiscordSettings; read: DiscordRead }) {
  if (!saved.server_id || !read.server) {
    return <FirstServer teamId={teamId} read={read} />;
  }
  const server = read.server;
  return (
    <>
      <ServerLine teamId={teamId} server={server} read={read} />
      {server.botIn && (
        <SettingsGroups>
          <PostsGroup teamId={teamId} saved={saved} server={server} />
          <QuietHoursGroup teamId={teamId} saved={saved.quiet_hours} />
          <LatestPostsGroup teamId={teamId} server={server} />
        </SettingsGroups>
      )}
    </>
  );
}

// No server yet: connect Discord, then use the server another team in the guild
// has, or add the bot to one in Discord (#1728).
function FirstServer({ teamId, read }: { teamId: number; read: DiscordRead }) {
  if (!read.hasDiscord) {
    return (
      <SettingsGroup title="Connect Discord first">
        <div className="set-form">
          <ConnectDiscord />
        </div>
      </SettingsGroup>
    );
  }
  return (
    <SettingsGroup title="Pick your team’s server">
      <div className="set-form">
        <ServerChoices teamId={teamId} servers={read.servers} />
      </div>
    </SettingsGroup>
  );
}

function ConnectDiscord() {
  const { connect } = useSession();
  return (
    <>
      <p className="text-muted">
        Choosing your team’s server needs your Discord account. Connect it, then come back. <DiscordAccountNote />
      </p>
      <button type="button" className="button button-primary" onClick={() => void connect(DISCORD)}>
        Connect Discord
      </button>
    </>
  );
}

// The servers the guild's other teams use, one click each, and Discord's own
// picker for any other.
function ServerChoices({ teamId, servers, onDone }: { teamId: number; servers: GuildServer[]; onDone?: () => void }) {
  const { announce } = useStatus();
  const { pathname } = useLocation();
  const save = useSetDiscordServer(teamId);
  const onUse = (serverId: string) =>
    save.mutate(serverId, {
      onSuccess: () => {
        announce('success', 'Saved.');
        onDone?.();
      },
      onError: (error) => announce('error', errorMessage(error))
    });
  const add = () => addBot(teamId, pathname);
  const note =
    'Discord opens to let you pick the server, then brings you back here. You need the Manage Server permission there.';

  if (servers.length === 0) {
    return (
      <>
        <button type="button" className="button button-primary" onClick={add}>
          Add the bot to your server
        </button>
        <p className="text-muted">{note} If the bot is already there, that’s fine: pick it anyway.</p>
      </>
    );
  }
  return (
    <>
      <ul className="discord-choices">
        {servers.map((s) => (
          <li key={s.id}>
            <span>
              <strong>{s.name}</strong>
              <span className="text-muted">{teamsThere(s.teams)}</span>
            </span>
            <button
              type="button"
              className="button button-primary"
              aria-label={`Use this: ${s.name}`}
              onClick={() => onUse(s.id)}
              disabled={save.isPending}
            >
              {save.isPending && save.variables === s.id ? 'Saving…' : 'Use this'}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-muted">
        A different server?{' '}
        <button type="button" className="link-button" onClick={add}>
          Add the bot to it
        </button>
        . {note}
      </p>
    </>
  );
}

function ServerLine({ teamId, server, read }: { teamId: number; server: DiscordServer; read: DiscordRead }) {
  const [changing, setChanging] = useState(false);
  const { pathname } = useLocation();
  const others = read.servers.filter((s) => s.id !== server.id);
  return (
    <div className="discord-server">
      {server.botIn ? (
        <p>
          <strong>{server.name}</strong> <span className="discord-good">· the bot is in the server</span>
        </p>
      ) : (
        // Discord won't name a server the bot isn't in.
        <p>
          <strong className="discord-problem">The bot was removed from your team’s Discord server.</strong> Nothing
          posts until it is added back.
        </p>
      )}
      {!server.botIn && !read.hasDiscord && <ConnectDiscord />}
      {!server.botIn && read.hasDiscord && (
        <button type="button" className="button button-primary" onClick={() => addBot(teamId, pathname, server.id)}>
          Add the bot back
        </button>
      )}
      <button type="button" className="button" onClick={() => setChanging(true)}>
        Change server
      </button>
      {server.botIn && (
        <p className="text-muted discord-server-note">
          Discord lists the bot as offline. That’s normal: it posts without staying connected. Removing it from the
          server stops every post for every team there.
        </p>
      )}
      {changing && (
        <Dialog title="Change server" onClose={() => setChanging(false)}>
          <p>
            Changing the server turns off every kind of post and removes the raid night posts, since their channels
            belong to the old server.
          </p>
          {read.hasDiscord ? (
            <ServerChoices teamId={teamId} servers={others} onDone={() => setChanging(false)} />
          ) : (
            <ConnectDiscord />
          )}
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setChanging(false)}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// Everything the bot posts, in one list: each kind of post, then the raid
// night posts. Choosing one opens its dialog.
function PostsGroup({ teamId, saved, server }: { teamId: number; saved: DiscordSettings; server: DiscordServer }) {
  const [open, setOpen] = useState<PostKind | null>(null);
  const [openSheet, setOpenSheet] = useState<SignupSheet | 'new' | null>(null);
  const { sheets } = saved;
  const team = useTeam();
  const { guild } = useAddress();
  const allTaken = DAY_ORDER.every((d) => takenDays(sheets, null).has(d));
  const byKind = new Map(saved.posts.map((p) => [p.kind, p]));
  const sims = byKind.get('sims_reminder');
  const navigate = useNavigate();
  const openKind = POST_KINDS.find((k) => k.kind === open);
  return (
    <SettingsGroup title="What the bot posts">
      <ul className="discord-rows">
        {POST_KINDS.map((k) => {
          const post = byKind.get(k.kind);
          const when = !post?.channel_id
            ? null
            : k.kind === 'weekly_lineup'
              ? lineupWhen(post)
              : k.kind === 'rsvp_changes'
                ? rsvpWhen(post)
                : null;
          return (
            <PostRow
              key={k.kind}
              title={k.label}
              description={k.description}
              summary={postSummary(server, {
                channel_id: post?.channel_id ?? null,
                ping_role_id: post?.ping_role_id ?? null
              })}
              when={when}
              lastPostedAt={post?.last_posted_at ?? null}
              onOpen={() => setOpen(k.kind)}
            />
          );
        })}
        <PostRow
          title="Sims reminder"
          description="Tags raiders who need a sim. Set on the Sims settings page"
          summary={postSummary(server, { channel_id: sims?.channel_id ?? null, ping_role_id: null })}
          when={sims?.channel_id ? simsReminderWhen(sims) : null}
          lastPostedAt={sims?.last_posted_at ?? null}
          onOpen={() => void navigate(`/g/${guild.key}/t/${team.key}/officer/settings/loot/sims`)}
        />
        {sheets.map((sheet) => (
          <PostRow
            key={sheet.id}
            title="Raid night post"
            description={`${daysLabel(sheet.raid_days)}, ${sheetTiming(sheet)}`}
            summary={postSummary(server, sheet)}
            when={null}
            lastPostedAt={sheet.last_posted_at}
            onOpen={() => setOpenSheet(sheet)}
          />
        ))}
      </ul>
      <div className="set-form discord-raid-posts">
        <button type="button" className="button" onClick={() => setOpenSheet('new')} disabled={allTaken}>
          <Icon name="plus" /> Add a raid night post
        </button>
        <p className="text-muted">
          One post per raid night with everyone’s RSVP, kept up to date. Add another to give some raid days their own
          channel.
        </p>
      </div>
      <AfterRaidRow teamId={teamId} saved={saved.after_raid} />
      {openKind && (
        <PostDialog
          teamId={teamId}
          kind={openKind}
          post={byKind.get(openKind.kind) ?? null}
          server={server}
          onClose={() => setOpen(null)}
        />
      )}
      {openSheet && (
        <SheetDialog
          teamId={teamId}
          sheet={openSheet === 'new' ? null : openSheet}
          sheets={sheets}
          server={server}
          onClose={() => setOpenSheet(null)}
        />
      )}
    </SettingsGroup>
  );
}

function PostRow({
  title,
  description,
  summary,
  when,
  lastPostedAt,
  onOpen
}: {
  title: string;
  description: string;
  summary: { text: string; problem: boolean };
  when: string | null;
  lastPostedAt: string | null;
  onOpen: () => void;
}) {
  return (
    <li>
      <button type="button" className="discord-row" onClick={onOpen}>
        <span className="discord-row-main">
          <span className="discord-row-title">{title}</span>
          <span className="text-muted">{description}</span>
        </span>
        <span className="discord-row-side">
          <span className={summary.problem ? 'discord-problem' : summary.text === 'Off' ? 'text-dim' : undefined}>
            {summary.text}
          </span>
          {when && <span className="text-muted">{when}</span>}
          {lastPostedAt && <span className="text-muted">Last posted {timeAgoLabel(lastPostedAt)}</span>}
        </span>
        <Icon name="chevronRight" />
      </button>
    </li>
  );
}

function PostDialog({
  teamId,
  kind,
  post,
  server,
  onClose
}: {
  teamId: number;
  kind: (typeof POST_KINDS)[number];
  post: DiscordPost | null;
  server: DiscordServer;
  onClose: () => void;
}) {
  const { announce } = useStatus();
  const [channelId, setChannelId] = useState(post?.channel_id ?? '');
  const [roleId, setRoleId] = useState(post?.ping_role_id ?? '');
  const savePost = useSetDiscordPost(teamId);
  const saveLineup = useSetWeeklyLineup(teamId);
  const saveRsvp = useSetRsvpPost(teamId);
  const lineup = kind.kind === 'weekly_lineup';
  const rsvp = kind.kind === 'rsvp_changes';
  const save = lineup ? saveLineup : rsvp ? saveRsvp : savePost;
  const isOn = Boolean(post?.channel_id);
  // The weekly lineup's day, time and zone (#1709); Wednesday at 6 PM Eastern
  // to start, as the issue's example.
  const [weekday, setWeekday] = useState(post?.post_weekday ?? 3);
  const [time, setTime] = useState((post?.post_time ?? '18:00').slice(0, 5));
  const [zone, setZone] = useState(post?.post_timezone ?? QUIET_ZONES[0]!.id);
  // The RSVP changes' timing (#1710): as it happens, once a day, or hours
  // before each raid.
  const [rsvpMode, setRsvpMode] = useState<'now' | 'daily' | 'before_raid'>(post?.rsvp_when ?? 'now');
  const [rsvpTime, setRsvpTime] = useState((post?.rsvp_time ?? '09:00').slice(0, 5));
  const [rsvpZone, setRsvpZone] = useState(post?.rsvp_timezone ?? QUIET_ZONES[0]!.id);
  const [rsvpHours, setRsvpHours] = useState(String(post?.rsvp_hours ?? 3));
  const rsvpHoursNumber = Math.round(Number(rsvpHours));
  const rsvpOk =
    !rsvp ||
    rsvpMode === 'now' ||
    (rsvpMode === 'daily' ? Boolean(rsvpTime) : rsvpHoursNumber >= 1 && rsvpHoursNumber <= 168);
  const fieldId = useId();

  const write = (channel: string | null, role: string | null, done: string) => {
    const handlers = {
      onSuccess: () => {
        announce('success', done);
        onClose();
      },
      onError: (error: Error) => announce('error', errorMessage(error))
    };
    if (lineup) {
      saveLineup.mutate({ channelId: channel, roleId: role, weekday, time, timezone: zone }, handlers);
    } else if (rsvp) {
      saveRsvp.mutate(
        {
          channelId: channel,
          roleId: role,
          when: rsvpMode === 'now' ? null : rsvpMode,
          time: rsvpTime,
          timezone: rsvpZone,
          hours: rsvpHoursNumber
        },
        handlers
      );
    } else {
      savePost.mutate({ kind: kind.kind, channelId: channel, roleId: role }, handlers);
    }
  };

  return (
    <Dialog title={kind.label} onClose={onClose} busy={save.isPending}>
      <p className="text-muted">{kind.dialog}</p>
      <ChannelField server={server} value={channelId} onChange={setChannelId} saved={post?.channel_id ?? null} />
      {lineup && (
        <div className="discord-when">
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-day`}>
              Day
            </label>
            <select
              id={`${fieldId}-day`}
              className="select"
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
            >
              {DAY_ORDER.map((d) => (
                <option key={d} value={d}>
                  {daysLabel([d], false)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-time`}>
              Time
            </label>
            <input
              id={`${fieldId}-time`}
              className="input"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-zone`}>
              Time zone
            </label>
            <select id={`${fieldId}-zone`} className="select" value={zone} onChange={(e) => setZone(e.target.value)}>
              {QUIET_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {rsvp && (
        <fieldset className="field discord-fieldset">
          <legend className="field-label">When to post</legend>
          {(
            [
              ['now', 'As it happens'],
              ['daily', 'Once a day'],
              ['before_raid', 'Before each raid']
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="set-choice">
              <input
                type="radio"
                name={`${fieldId}-rsvp-when`}
                checked={rsvpMode === value}
                onChange={() => setRsvpMode(value)}
              />
              {label}
            </label>
          ))}
          {rsvpMode === 'daily' && (
            <div className="discord-when">
              <div className="field">
                <label className="field-label" htmlFor={`${fieldId}-rsvp-time`}>
                  Time
                </label>
                <input
                  id={`${fieldId}-rsvp-time`}
                  className="input"
                  type="time"
                  value={rsvpTime}
                  onChange={(e) => setRsvpTime(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor={`${fieldId}-rsvp-zone`}>
                  Time zone
                </label>
                <select
                  id={`${fieldId}-rsvp-zone`}
                  className="select"
                  value={rsvpZone}
                  onChange={(e) => setRsvpZone(e.target.value)}
                >
                  {QUIET_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          {rsvpMode === 'before_raid' && (
            <div className="settings-row">
              <input
                id={`${fieldId}-rsvp-hours`}
                type="number"
                className="input settings-number"
                min={1}
                max={168}
                value={rsvpHours}
                aria-invalid={rsvpOk ? undefined : true}
                onChange={(e) => setRsvpHours(e.target.value)}
              />
              <label htmlFor={`${fieldId}-rsvp-hours`}>hours before each raid</label>
            </div>
          )}
          <p className="field-hint">
            {rsvpMode === 'now'
              ? 'One post for every change.'
              : (rsvpMode === 'daily'
                  ? 'One post a day listing every change since the last one.'
                  : 'One post before each raid night listing that night’s changes.') +
                ' A change for a raid that starts sooner than the next post goes out right away. Quiet hours still hold every post.'}
          </p>
        </fieldset>
      )}
      <RoleField
        server={server}
        value={roleId}
        onChange={setRoleId}
        saved={post?.ping_role_id ?? null}
        hint="The role to ping with each post."
      />
      <TestMessage teamId={teamId} server={server} channelId={channelId} kind={kind.kind} />
      <div className="dialog-actions discord-actions">
        {isOn && (
          <button
            type="button"
            className="button discord-actions-start"
            onClick={() => write(null, null, 'Turned off.')}
            disabled={save.isPending}
          >
            Turn off
          </button>
        )}
        <button type="button" className="button" onClick={onClose} disabled={save.isPending}>
          Cancel
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => write(channelId, roleId || null, isOn ? 'Saved.' : 'Turned on.')}
          disabled={!channelId || (lineup && !time) || !rsvpOk || save.isPending}
        >
          {save.isPending ? 'Saving…' : isOn ? 'Save' : 'Turn on'}
        </button>
      </div>
    </Dialog>
  );
}

export function ChannelField({
  server,
  value,
  onChange,
  saved
}: {
  server: DiscordServer;
  value: string;
  onChange: (id: string) => void;
  saved: string | null;
}) {
  const id = useId();
  const problem = value ? channelProblem(server, value) : null;
  const gone = saved && !server.channels.some((c) => c.id === saved);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        Channel
      </label>
      <select
        id={id}
        className="select"
        value={value}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Pick a channel</option>
        {gone && <option value={saved}>A deleted channel</option>}
        <ChannelOptions channels={server.channels} />
      </select>
      {problem && (
        <p id={`${id}-problem`} className="field-hint discord-problem">
          {problem}
        </p>
      )}
    </div>
  );
}

function RoleField({
  server,
  value,
  onChange,
  saved,
  hint
}: {
  server: DiscordServer;
  value: string;
  onChange: (id: string) => void;
  saved: string | null;
  hint: string;
}) {
  const id = useId();
  const problem = value ? roleProblem(server, value) : null;
  const gone = saved && !server.roles.some((r) => r.id === saved);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        Ping
      </label>
      <select
        id={id}
        className="select"
        value={value}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">No ping</option>
        {gone && <option value={saved}>A deleted role</option>}
        {server.roles.map((r) => (
          <option key={r.id} value={r.id}>
            @{r.name}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className={problem ? 'field-hint discord-problem' : 'field-hint'}>
        {problem ?? `Optional. ${hint}`}
      </p>
    </div>
  );
}

export function TestMessage({
  teamId,
  server,
  channelId,
  kind
}: {
  teamId: number;
  server: DiscordServer;
  channelId: string;
  kind: PostKind | 'signup_sheet';
}) {
  const send = useSendTestMessage(teamId);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const usable = Boolean(channelId) && !channelProblem(server, channelId);
  const onSend = () => {
    setResult(null);
    send.mutate(
      { channelId, kind },
      {
        onSuccess: () => setResult({ ok: true, text: `Test message sent. Check ${channelName(server, channelId)}.` }),
        onError: (error) => setResult({ ok: false, text: errorMessage(error) })
      }
    );
  };
  return (
    <div className="settings-row discord-test">
      <button type="button" className="button" onClick={onSend} disabled={!usable || send.isPending}>
        {send.isPending ? 'Sending…' : 'Send test message'}
      </button>
      <span role="status" className={result?.ok ? 'discord-good' : 'discord-problem'}>
        {result?.text}
      </span>
    </div>
  );
}

function SheetDialog({
  teamId,
  sheet,
  sheets,
  server,
  onClose
}: {
  teamId: number;
  sheet: SignupSheet | null;
  sheets: SignupSheet[];
  server: DiscordServer;
  onClose: () => void;
}) {
  const { announce } = useStatus();
  const hoursId = useId();
  const keepId = useId();
  const [channelId, setChannelId] = useState(sheet?.channel_id ?? '');
  const [days, setDays] = useState<number[]>(sheet?.raid_days ?? []);
  const [byHours, setByHours] = useState(sheet?.hours_before != null);
  const [keep, setKeep] = useState(sheet?.keep_raids_posted ?? 2);
  const [hours, setHours] = useState(String(sheet?.hours_before ?? 48));
  const [roleId, setRoleId] = useState(sheet?.ping_role_id ?? '');
  const save = useSaveSignupSheet(teamId);
  const remove = useRemoveSignupSheet(teamId);
  const busy = save.isPending || remove.isPending;

  const taken = takenDays(sheets, sheet?.id ?? null);
  // "Thursday and Sunday are on #thursday-raids."
  const takenNotes = [...new Set(taken.values())].map((channel) => {
    const list = DAY_ORDER.filter((d) => taken.get(d) === channel);
    const names = daysLabel(list, false);
    return `${names} ${list.length > 1 ? 'are' : 'is'} on ${channelName(server, channel) ?? 'another raid night post'}.`;
  });
  const hoursNumber = Math.round(Number(hours));
  const hoursOk = Number.isFinite(hoursNumber) && hoursNumber >= 1 && hoursNumber <= 168;

  const done = (text: string) => ({
    onSuccess: () => {
      announce('success', text);
      onClose();
    },
    onError: (error: Error) => announce('error', errorMessage(error))
  });
  const onSave = () =>
    save.mutate(
      {
        id: sheet?.id ?? null,
        channelId,
        days,
        keep: byHours ? null : keep,
        hours: byHours ? hoursNumber : null,
        roleId: roleId || null
      },
      done('Saved.')
    );
  const toggle = (day: number) => setDays((now) => (now.includes(day) ? now.filter((d) => d !== day) : [...now, day]));

  return (
    <Dialog title="Raid night post" onClose={onClose} busy={busy}>
      <p className="text-muted">One post per raid night with everyone’s RSVP, updated as people answer.</p>
      <ChannelField server={server} value={channelId} onChange={setChannelId} saved={sheet?.channel_id ?? null} />
      <fieldset className="field discord-fieldset">
        <legend className="field-label">Raid days</legend>
        <div className="discord-days">
          {DAY_ORDER.map((d) => (
            <label key={d} className="set-choice">
              <input type="checkbox" checked={days.includes(d)} disabled={taken.has(d)} onChange={() => toggle(d)} />
              {DAY_SHORT[d]}
            </label>
          ))}
        </div>
        {takenNotes.length > 0 && (
          <p className="field-hint">{takenNotes.join(' ')} A day can be on one raid night post only.</p>
        )}
      </fieldset>
      <fieldset className="field discord-fieldset">
        <legend className="field-label">When to post</legend>
        <label className="set-choice">
          <input type="radio" name={`${hoursId}-when`} checked={!byHours} onChange={() => setByHours(false)} />
          Keep raids posted
        </label>
        <label className="set-choice">
          <input type="radio" name={`${hoursId}-when`} checked={byHours} onChange={() => setByHours(true)} />
          Hours before each raid
        </label>
        {byHours ? (
          <div className="settings-row">
            <input
              id={hoursId}
              type="number"
              className="input settings-number"
              min={1}
              max={168}
              value={hours}
              aria-invalid={hoursOk ? undefined : true}
              onChange={(e) => setHours(e.target.value)}
            />
            <label htmlFor={hoursId}>hours before each raid</label>
          </div>
        ) : (
          <div className="settings-row">
            <select
              id={keepId}
              className="select discord-keep"
              value={keep}
              onChange={(e) => setKeep(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? '1 raid' : `${n} raids`}
                </option>
              ))}
            </select>
            <label htmlFor={keepId}>posted at a time</label>
          </div>
        )}
        <p className="field-hint">
          {byHours
            ? 'Each raid is posted this many hours before it starts, up to a week (168).'
            : 'The next raids are always posted; when one passes, the next one goes up.'}
        </p>
      </fieldset>
      <RoleField
        server={server}
        value={roleId}
        onChange={setRoleId}
        saved={sheet?.ping_role_id ?? null}
        hint="The role to ping when a new raid goes up."
      />
      <TestMessage teamId={teamId} server={server} channelId={channelId} kind="signup_sheet" />
      <div className="dialog-actions discord-actions">
        {sheet && (
          <button
            type="button"
            className="button discord-actions-start"
            onClick={() => remove.mutate(sheet.id, done('Post removed.'))}
            disabled={busy}
          >
            Remove post
          </button>
        )}
        <button type="button" className="button" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={onSave}
          disabled={!channelId || days.length === 0 || (byHours && !hoursOk) || busy}
        >
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  );
}

// "HH:MM:SS" from the database, "HH:MM" for a time input.
const hhmm = (time: string | undefined, fallback: string) => (time ? time.slice(0, 5) : fallback);

// What the bot posted for the team, newest first (#1711). A failed post is
// in red with why.
function LatestPostsGroup({ teamId, server }: { teamId: number; server: DiscordServer }) {
  const activity = useDiscordActivity(teamId);
  return (
    <SettingsGroup title="Latest posts">
      <DataState query={activity} label="the bot's latest posts">
        {(data) =>
          data.total === 0 ? (
            <p className="text-muted set-note">Nothing posted yet.</p>
          ) : (
            <>
              <p className="text-muted set-note">
                {`${data.total} ${data.total === 1 ? 'post' : 'posts'} in the log. ${
                  data.last_posted_at ? `Last post: ${timeAgoLabel(data.last_posted_at)}.` : 'None has gone out yet.'
                }`}
              </p>
              <ul className="discord-activity">
                {data.rows.map((row) => {
                  const line = activityLine(row, server);
                  return (
                    <li key={row.id}>
                      <span className="text-muted">{timeAgoLabel(row.at)}</span>
                      <span>
                        {line.text}{' '}
                        {line.detail && (
                          <span className={line.failed ? 'discord-problem' : 'text-muted'}>{line.detail}</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )
        }
      </DataState>
    </SettingsGroup>
  );
}

// What the bot does with a raid's sheet once the raid has passed (#1825), and
// with the weekly lineup post once the week's raids have. Saved on picking.
function AfterRaidRow({ teamId, saved }: { teamId: number; saved: AfterRaid }) {
  const { announce } = useStatus();
  const save = useSetAfterRaid(teamId);
  const pick = (value: AfterRaid) =>
    save.mutate(value, {
      onSuccess: () => announce('success', 'Saved.'),
      onError: (error) => announce('error', errorMessage(error))
    });
  const shown = save.isPending && save.variables ? save.variables : saved;
  return (
    <SettingRow
      title="Once a raid has passed"
      hint="Four hours after it starts. The weekly lineup post does the same after the week’s last raid."
    >
      <select
        aria-label="Once a raid has passed"
        className="select"
        value={shown}
        disabled={save.isPending}
        onChange={(e) => pick(e.target.value as AfterRaid)}
      >
        <option value="finish">Keep the post and mark it finished</option>
        <option value="delete">Delete the post</option>
      </select>
      <span className="text-muted">
        {shown === 'finish'
          ? 'It loses its dropdown. The roster picture stays as a record.'
          : 'The channel only shows raids still to come.'}
      </span>
    </SettingRow>
  );
}

function QuietHoursGroup({ teamId, saved }: { teamId: number; saved: DiscordSettings['quiet_hours'] }) {
  const { announce } = useStatus();
  const [on, setOn] = useState(saved !== null);
  const [start, setStart] = useState(hhmm(saved?.start, '00:00'));
  const [end, setEnd] = useState(hhmm(saved?.end, '08:00'));
  const [zone, setZone] = useState(saved?.timezone ?? QUIET_ZONES[0]!.id);
  const save = useSetQuietHours(teamId);
  const zones = QUIET_ZONES.some((z) => z.id === zone) ? QUIET_ZONES : [...QUIET_ZONES, { id: zone, label: zone }];
  const changed =
    on !== (saved !== null) ||
    (saved !== null && (start !== hhmm(saved.start, '') || end !== hhmm(saved.end, '') || zone !== saved.timezone));

  const onSave = () =>
    save.mutate(on ? { start, end, timezone: zone } : null, {
      onSuccess: () => announce('success', on ? 'Saved.' : 'Quiet hours off.'),
      onError: (error) => announce('error', errorMessage(error))
    });

  return (
    <SettingsGroup title="Quiet hours">
      <SettingRow
        title="No posts overnight"
        hint="Anything that comes up is posted when quiet hours end."
        save={{
          changed,
          pending: save.isPending,
          disabled: on && (!start || !end || start === end),
          onSave
        }}
      >
        <label className="set-choice">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
          On
        </label>
        <span className="set-pair">
          <span className="text-muted">from</span>
          <input
            aria-label="Quiet hours start"
            type="time"
            className="input discord-time"
            value={start}
            disabled={!on}
            onChange={(e) => setStart(e.target.value)}
          />
        </span>
        <span className="set-pair">
          <span className="text-muted">to</span>
          <input
            aria-label="Quiet hours end"
            type="time"
            className="input discord-time"
            value={end}
            disabled={!on}
            onChange={(e) => setEnd(e.target.value)}
          />
        </span>
        <select
          aria-label="Time zone"
          className="select"
          value={zone}
          disabled={!on}
          onChange={(e) => setZone(e.target.value)}
        >
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.label}
            </option>
          ))}
        </select>
      </SettingRow>
    </SettingsGroup>
  );
}
