import { Link } from 'react-router';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { refusalStatus } from '../characters/useCharacters';
import { useDiscordServer, useDiscordSettings } from '../settings/useDiscordSettings';
import { channelName, roleName, type DiscordServer } from '../settings/discord';
import { SettingRow } from '../settings/SettingRows';
import {
  CLOSE_NO_REPLY,
  DELETE_CLOSED,
  DM_REPLY,
  PING_OFFICERS,
  PING_OWNER,
  REMIND,
  TRIAL_NOTICE,
  withCurrent,
  type Choice,
  type DiscordMode,
  type Settings
} from './recruiting';
import type { Set } from './RecruitingSections';
import { useFindTicketChannel, useSetFindTicketChannel, useTicketViewers, type Viewer } from './useRecruiting';

// The Discord section of Recruiting settings (#1548): what the bot does when
// someone applies, where, who sees it, and when it nudges. The server's lists
// are read live from Discord (#994, #1541, #1814).

const MODES: { id: DiscordMode; title: string; note: string }[] = [
  {
    id: 'ticket',
    title: 'Private ticket with them and your officers',
    note: 'A channel just for them, opened with their application. It stays open through their trial.'
  },
  {
    id: 'officer_thread',
    title: 'Officer-only thread about them',
    note: "A thread in your officer channel to talk them over. They aren't in it; officers reach out to them directly."
  },
  {
    id: 'officer_post',
    title: 'Just post it in your officer channel',
    note: 'One message with their application and buttons. No new channel or thread.'
  },
  { id: 'none', title: 'Nothing in Discord', note: 'Applications only show up on Raid Hub, under Recruits.' }
];

function listOf(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function Timing({
  label,
  value,
  choices,
  unit,
  onChange
}: {
  label: string;
  value: number | null;
  choices: Choice[];
  unit: 'minutes' | 'hours';
  onChange: (v: number | null) => void;
}) {
  const all = withCurrent(choices, value, unit);
  return (
    <SettingRow title={label}>
      <select
        aria-label={label}
        className="select"
        value={value === null ? '' : String(value)}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      >
        {all.map((c) => (
          <option key={String(c.value)} value={c.value === null ? '' : String(c.value)}>
            {c.label}
          </option>
        ))}
      </select>
    </SettingRow>
  );
}

export function DiscordSection({
  teamId,
  s,
  set,
  base,
  savedMode
}: {
  teamId: number;
  s: Settings;
  set: Set;
  base: string;
  savedMode: Settings['discord_mode'];
}) {
  const server = useDiscordServer(teamId);
  const saved = useDiscordSettings(teamId);
  const viewers = useTicketViewers(teamId);
  const ticketTeam = s.discord_mode === 'ticket';
  const needsChannel =
    s.discord_mode === 'officer_thread' ||
    s.discord_mode === 'officer_post' ||
    (ticketTeam && s.officer_thread_with_ticket);
  const officerChannelId = saved.data?.posts.find((p) => p.kind === 'officer_requests')?.channel_id ?? null;
  const settingsLink = `${base}/officer/settings/discord`;

  return (
    <>
      <SettingRow title="When someone applies">
        <div className="set-choices">
          {MODES.map((m) => (
            // eslint-disable-next-line jsx-a11y/label-has-associated-control -- the text is m.title below; the rule can't see through a prop
            <label key={m.id} className="set-choice">
              <input
                type="radio"
                name="mode"
                checked={s.discord_mode === m.id}
                onChange={() => {
                  set('discord_mode', m.id);
                  if (m.id === 'ticket') set('add_to_server', true);
                }}
              />
              <span>
                <b>{m.title}</b> <span className="text-muted">{m.note}</span>
              </span>
            </label>
          ))}
        </div>
      </SettingRow>
      <SettingRow title="At the same time">
        <div className="set-choices">
          <label className="set-choice">
            <input
              type="checkbox"
              checked={s.officer_thread_with_ticket && ticketTeam}
              disabled={!ticketTeam}
              onChange={(e) => set('officer_thread_with_ticket', e.target.checked)}
            />
            <span>
              <b>Also open an officer-only thread</b>{' '}
              <span className="text-muted">
                With a private ticket, a separate place for officers to talk them over.
              </span>
            </span>
          </label>
          <label className="set-choice">
            <input
              type="checkbox"
              checked={s.add_to_server || ticketTeam}
              disabled={ticketTeam}
              onChange={(e) => set('add_to_server', e.target.checked)}
            />
            <span>
              <b>Add them to the Discord server when they apply</b>{' '}
              <span className="text-muted">Needed for a private ticket. With the other choices it's up to you.</span>
            </span>
          </label>
        </div>
      </SettingRow>

      <DataState query={server} label="your Discord server">
        {(read) => (
          <ServerPart
            teamId={teamId}
            s={s}
            set={set}
            server={read.server}
            serverId={saved.data?.server_id ?? null}
            settingsLink={settingsLink}
            ticketTeam={ticketTeam}
            savedTicket={savedMode === 'ticket'}
            needsChannel={needsChannel}
            officerChannelId={officerChannelId}
          />
        )}
      </DataState>

      <h3 className="rec-sub">Who can see tickets and officer threads</h3>
      <DataState query={viewers} label="who sees tickets">
        {(list) => <Viewers s={s} set={set} list={list} server={server.data?.server ?? null} />}
      </DataState>

      <h3 className="rec-sub">When it's their turn to reply</h3>
      <Timing
        label="DM them about a reply after"
        value={s.dm_reply_after_minutes}
        choices={DM_REPLY}
        unit="minutes"
        onChange={(v) => set('dm_reply_after_minutes', v)}
      />
      <Timing
        label="Remind them after"
        value={s.remind_after_hours}
        choices={REMIND}
        unit="hours"
        onChange={(v) => set('remind_after_hours', v)}
      />
      <Timing
        label={'Close as "No reply" after'}
        value={s.close_no_reply_after_hours}
        choices={CLOSE_NO_REPLY}
        unit="hours"
        onChange={(v) => set('close_no_reply_after_hours', v)}
      />
      <p className="text-muted rec-note">
        Private ticket only. One DM per reply, and none between 1 and 9 AM their time.
      </p>

      <h3 className="rec-sub">When it's your turn to reply</h3>
      <Timing
        label="Ping the officer channel after"
        value={s.ping_officers_after_hours}
        choices={PING_OFFICERS}
        unit="hours"
        onChange={(v) => set('ping_officers_after_hours', v)}
      />
      <Timing
        label="Then ping the Team Owner after"
        value={s.ping_owner_after_hours}
        choices={PING_OWNER}
        unit="hours"
        onChange={(v) => set('ping_owner_after_hours', v)}
      />

      <h3 className="rec-sub">Trials and closed tickets</h3>
      <Timing
        label="Heads-up before a trial ends"
        value={s.trial_end_notice_hours}
        choices={TRIAL_NOTICE}
        unit="hours"
        onChange={(v) => set('trial_end_notice_hours', v)}
      />
      <Timing
        label="Delete closed tickets after"
        value={s.delete_closed_after_hours}
        choices={DELETE_CLOSED}
        unit="hours"
        onChange={(v) => set('delete_closed_after_hours', v)}
      />
      <p className="text-muted rec-note">
        With a private ticket, it stays open for the whole trial. Extend trial adds another trial length and asks for a
        reason. Closed tickets are saved to Raid Hub before they're deleted.
      </p>
    </>
  );
}

// The parts that need the server's own lists. Reading them is for officers who
// can change the team's Discord settings; anyone else gets the database's
// refusal, said plainly, and can still change everything else on this page.
function ServerPart({
  teamId,
  s,
  set,
  server,
  serverId,
  settingsLink,
  ticketTeam,
  savedTicket,
  needsChannel,
  officerChannelId
}: {
  teamId: number;
  s: Settings;
  set: Set;
  server: DiscordServer | null;
  serverId: string | null;
  settingsLink: string;
  ticketTeam: boolean;
  savedTicket: boolean;
  needsChannel: boolean;
  officerChannelId: string | null;
}) {
  if (!server || !serverId) {
    return (
      <p className="apply-note">
        {"Pick this team's Discord server first, in "}
        <Link to={settingsLink}>Settings, Discord</Link>
        {'. Tickets and officer threads need it.'}
      </p>
    );
  }
  if (!server.botIn) {
    return (
      <p className="apply-note">
        The WGA Raid Hub bot isn't in {server.name ?? 'that server'} yet. Add it from{' '}
        <Link to={settingsLink}>Settings, Discord</Link>.
      </p>
    );
  }
  const category = server.categories.find((c) => c.id === s.ticket_category_id) ?? null;
  const channel = officerChannelId ? channelName(server, officerChannelId) : null;
  return (
    <>
      {ticketTeam && (
        <SettingRow
          title="Open tickets in"
          hint={`The category in ${server.name ?? 'your server'} that new tickets go under.`}
        >
          <select
            aria-label="Open tickets in"
            className="select"
            value={s.ticket_category_id ?? ''}
            onChange={(e) => set('ticket_category_id', e.target.value || null)}
          >
            <option value="">Pick a category</option>
            {server.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.missing.length ? ' (the bot is missing permissions here)' : ''}
              </option>
            ))}
          </select>
          {s.ticket_category_id && !category && (
            <p className="form-error set-full">That category no longer exists in the server. Pick another.</p>
          )}
          {category && category.missing.length > 0 && (
            <p className="apply-note set-full" role="status">
              The bot can't make ticket channels in {category.name} yet. In Discord, open the category's settings, then
              Permissions, add the WGA Raid Hub role, and turn on{' '}
              {listOf(category.missing.filter((m) => !m.startsWith('Manage Roles')))}
              {category.missing.some((m) => m.startsWith('Manage Roles')) &&
                `${category.missing.length > 1 ? '; and ' : ''}give the WGA Raid Hub role Manage Roles under Server Settings, Roles`}
              .
            </p>
          )}
        </SettingRow>
      )}
      {ticketTeam && <FindTicket teamId={teamId} server={server} settingsLink={settingsLink} saved={savedTicket} />}
      {needsChannel && (
        <SettingRow
          title="Officer channel"
          hint={
            <>
              Change it in <Link to={settingsLink}>Settings, Discord</Link>. Use an officer channel only this team's
              people can see: anyone with Manage Threads there sees every private thread in it, so two teams sharing one
              channel see each other's applicants.
            </>
          }
        >
          <p>{channel ?? <span className="text-muted">Not set</span>}</p>
        </SettingRow>
      )}
    </>
  );
}

// Find my ticket (#1542): one message per server, with a button that shows
// each applicant a link to their own open tickets. Posted at once, so it is its
// own control and not part of Save.
function FindTicket({
  teamId,
  server,
  settingsLink,
  saved
}: {
  teamId: number;
  server: DiscordServer;
  settingsLink: string;
  saved: boolean;
}) {
  const current = useFindTicketChannel(teamId, saved);
  const set = useSetFindTicketChannel(teamId);
  const { announce } = useStatus();
  const pick = (channelId: string | null) =>
    set.mutate(channelId, {
      onSuccess: () => announce('success', channelId ? 'Find my ticket posted.' : 'Find my ticket removed.'),
      onError: (e) => announce('error', errorMessage(e))
    });
  return (
    <SettingRow
      title="Find my ticket channel"
      hint={
        <>
          The bot posts one message with a Find my ticket button, so an applicant who loses their ticket can find it
          again. One per Discord server, shared by its teams. Pick a channel everyone can read.{' '}
          <Link to={settingsLink}>Bot permissions</Link>
        </>
      }
    >
      {saved ? (
        <DataState query={current} label="Find my ticket">
          {(value) => (
            <select
              aria-label="Find my ticket channel"
              className="select"
              value={value.channelId ?? ''}
              disabled={set.isPending}
              onChange={(e) => pick(e.target.value || null)}
            >
              <option value="">Not posted</option>
              {server.channels.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.name}
                </option>
              ))}
            </select>
          )}
        </DataState>
      ) : (
        <>
          <select aria-label="Find my ticket channel" className="select" disabled>
            <option>Not posted</option>
          </select>
          <p className="text-muted">Save settings first, then pick the channel.</p>
        </>
      )}
      {refusalStatus(set.error) === 403 && (
        <p className="form-error set-full">Only the guild that set this can change it.</p>
      )}
    </SettingRow>
  );
}

function Viewers({ s, set, list, server }: { s: Settings; set: Set; list: Viewer[]; server: DiscordServer | null }) {
  const count = (group: Viewer['viewer_group']) => list.filter((v) => v.viewer_group === group).length;
  const unlinked = list.filter((v) => !v.discord_linked);
  const roles = server?.roles ?? [];
  const addable = roles.filter((r) => !s.visible_to_role_ids.includes(r.id));
  return (
    <>
      <SettingRow
        title="From Raid Hub"
        hint="Only these people (plus the applicant, in a ticket) see them, not every officer in the guild. The bot goes by their linked Discord account and keeps it in step with the roster: promote someone and they're added to open tickets too; demote them or they leave the team and they're removed."
      >
        <div className="set-choices">
          <label className="set-choice">
            <input
              type="checkbox"
              checked={s.visible_to_team_officers}
              onChange={(e) => set('visible_to_team_officers', e.target.checked)}
            />
            The team's officers (Team Owner and Officers)
            {s.visible_to_team_officers ? `, ${count('officer')} ${count('officer') === 1 ? 'person' : 'people'}` : ''}
          </label>
          <label className="set-choice">
            <input
              type="checkbox"
              checked={s.visible_to_team_assistants}
              onChange={(e) => set('visible_to_team_assistants', e.target.checked)}
            />
            The team's assistants
            {s.visible_to_team_assistants
              ? `, ${count('assistant')} ${count('assistant') === 1 ? 'person' : 'people'}`
              : ''}
          </label>
          <label className="set-choice">
            <input
              type="checkbox"
              checked={s.visible_to_guild_admins}
              onChange={(e) => set('visible_to_guild_admins', e.target.checked)}
            />
            The guild's Owner and Admins
          </label>
        </div>
        {unlinked.length > 0 && (
          <p className="apply-note set-full" role="status">
            {unlinked.length === 1
              ? `${unlinked[0]!.display_name} hasn't`
              : `${listOf(unlinked.map((u) => u.display_name))} haven't`}{' '}
            linked Discord yet and won't be added until they do.
          </p>
        )}
      </SettingRow>
      <SettingRow
        title="Also these Discord roles"
        hint="For people who aren't officers on Raid Hub, like recruiters. Roles are read live from your Discord server."
      >
        {s.visible_to_role_ids.length > 0 && (
          <ul className="rec-chips">
            {s.visible_to_role_ids.map((id) => {
              const name = server ? roleName(server, id) : null;
              return (
                <li key={id}>
                  {name ?? 'A role that no longer exists'}{' '}
                  <button
                    type="button"
                    className="rec-link"
                    aria-label={`Remove ${name ?? 'this role'}`}
                    onClick={() =>
                      set(
                        'visible_to_role_ids',
                        s.visible_to_role_ids.filter((r) => r !== id)
                      )
                    }
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {server && (
          <select
            aria-label="Add a role"
            className="select"
            value=""
            disabled={addable.length === 0 || s.visible_to_role_ids.length >= 25}
            onChange={(e) => e.target.value && set('visible_to_role_ids', [...s.visible_to_role_ids, e.target.value])}
          >
            <option value="">+ Add a role</option>
            {addable.map((r) => (
              <option key={r.id} value={r.id}>
                @{r.name}
              </option>
            ))}
          </select>
        )}
      </SettingRow>
    </>
  );
}
