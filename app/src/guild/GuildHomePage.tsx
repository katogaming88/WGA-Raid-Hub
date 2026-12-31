import { useMemo } from 'react';
import { Link } from 'react-router';
import { PageArt } from '../components/PageArt';
import { DataState } from '../components/DataState';
import { SiteLink } from '../components/SiteLink';
import { usePermissionTeams, useAccess, type Access } from '../auth/access';
import { useAddress, useGuildDetails } from '../data/address';
import { useGuildStreamers } from '../streams/StreamWidget';
import { embedParent, embedSrc } from '../streams/streams';
import { classColor } from '../roster/roster';
import { SettingsGroup } from '../settings/SettingRows';
import { livePosts, newsShortDate, postDate } from '../news/news';
import { useNews, useNow } from '../news/useNews';
import {
  attentionRows,
  guildIntro,
  guildLinks,
  guildLive,
  officers,
  teamCards,
  type GuildStream,
  type Officer,
  type TeamCard,
  type TeamInput
} from './guild';
import { useAttention, useGuildOfficers, useTeamCardData } from './useGuildHome';
import '../settings/settings.css';
import './guild.css';

// Guild home (#1102): the teams first, then who is live, with the officers'
// waiting work, the latest news and the guild officers beside them (Kat,
// 2026-09-17, option B). Checked against the current site's guild.html in
// tests/browser-app/guild.test.js.
export function GuildHomePage() {
  const { guild, teams } = useAddress();
  const details = useGuildDetails(guild.id);
  const listed = teams.filter((t) => !t.archived);
  const realm = details.data?.realm ?? null;
  const links = details.data ? guildLinks({ name: guild.name, ...details.data }) : null;

  return (
    <section className="page guild-page" aria-labelledby="page-title">
      <PageArt />
      <div className="page-header">
        <div className="guild-title">
          <h1 id="page-title">{guild.name}</h1>
          {links && (
            <ul className="guild-links" aria-label="Guild links">
              <li>
                <SiteLink site="raiderIo" href={links.raiderIo} />
              </li>
              <li>
                <SiteLink site="armory" href={links.armory} />
              </li>
            </ul>
          )}
        </div>
        <p className="text-muted page-subtitle">{guildIntro(listed.length, realm)}</p>
      </div>

      <div className="guild-grid">
        <div className="guild-main">
          <Teams teams={listed} />
          <LiveNow teams={listed} />
        </div>
        <aside className="guild-side" aria-label="Guild updates">
          <Attention teams={listed} />
          <News />
          <Officers />
        </aside>
      </div>
    </section>
  );
}

// The teams the reader has a current character on.
const myTeams = (access: Access | undefined) =>
  new Set((access?.teams ?? []).filter((t) => t.characters.length > 0).map((t) => t.teamId));

function Teams({ teams }: { teams: TeamInput[] }) {
  const ids = useMemo(() => teams.map((t) => t.id), [teams]);
  const today = useMemo(() => new Date(), []);
  const data = useTeamCardData(ids, today);
  const access = useAccess();

  return (
    <DataState query={data} label="the teams">
      {(rows) => (
        <SettingsGroup title="Teams">
          <table className="guild-teams">
            <thead>
              <tr>
                <th scope="col">Team</th>
                <th scope="col">Raid nights</th>
                <th scope="col">Progress</th>
                <th scope="col">Raiders</th>
                <td />
              </tr>
            </thead>
            <tbody>
              {teamCards(teams, rows, myTeams(access.data), today).map((card) => (
                <TeamRow key={card.id} card={card} />
              ))}
            </tbody>
          </table>
        </SettingsGroup>
      )}
    </DataState>
  );
}

function TeamRow({ card }: { card: TeamCard }) {
  const { guild } = useAddress();
  const base = `/g/${guild.key}/t/${card.key}`;
  const { progress } = card;

  return (
    <tr className="guild-team">
      <th scope="row">
        <span className="guild-team-head">
          <span className="guild-team-name">{card.name}</span>
          {card.logs && <SiteLink site="warcraftLogs" href={card.logs} />}
          {card.viserio && <SiteLink site="viserio" href={card.viserio} />}
        </span>
        {(card.mine || card.signup) && (
          <span className="guild-tags">
            {card.mine && <span className="guild-tag-mine">Your team</span>}
            {card.signup && <span className="guild-tag-signups">Signups open</span>}
          </span>
        )}
      </th>
      <td className="guild-team-schedule">
        {card.schedule}
        {card.next && <span className="text-muted">Next raid {card.next}</span>}
      </td>
      <td className="guild-team-progress">
        {progress ? (
          <>
            {/* The line under the pips says the same in words. */}
            <ol className="guild-pips" aria-hidden="true">
              {progress.pips.map((pip, i) => (
                <li key={i} className={`guild-pip guild-pip-${pip.kill}`} data-tip={pip.name} />
              ))}
            </ol>
            {progress.text}
          </>
        ) : (
          <span className="text-dim">–</span>
        )}
      </td>
      <td className="guild-team-raiders num">
        {card.raiders}
        {/* Said on a phone, where the heading above the number is gone. */}
        <span> {card.raiders === 1 ? 'raider' : 'raiders'}</span>
      </td>
      <td className="guild-team-actions">
        {card.signup && (
          <Link className="button button-primary" to={`${base}/signup`}>
            Sign up
          </Link>
        )}
        <Link className="button" to={base}>
          Open<span className="visually-hidden"> {card.name}</span>
        </Link>
      </td>
    </tr>
  );
}

// Live streams: only who is live now, each in a full player. Nobody live, or a
// failed read, and the section is left out; the Streams page lists everyone.
function LiveNow({ teams }: { teams: TeamInput[] }) {
  const { guild } = useAddress();
  const ids = useMemo(() => teams.map((t) => t.id), [teams]);
  const streamers = useGuildStreamers(ids);
  if (!streamers.isSuccess) return null;
  const live = guildLive(streamers.data, new Map(teams.map((t) => [t.id, t.name])));
  if (!live.length) return null;

  return (
    <SettingsGroup title="Live now" note={<Link to={`/g/${guild.key}/streams`}>All streams</Link>}>
      <ul className="guild-live-list">
        {live.map((stream) => (
          <LiveCard key={stream.id} stream={stream} />
        ))}
      </ul>
    </SettingsGroup>
  );
}

function LiveCard({ stream }: { stream: GuildStream }) {
  return (
    <li>
      <div className="guild-live-embed">
        <iframe
          src={embedSrc(stream.channel, embedParent())}
          title={`${stream.name}’s stream on Twitch`}
          allowFullScreen
          loading="lazy"
        />
      </div>
      <div className="guild-live-body">
        <div>
          <a
            className="stream-name"
            href={`https://twitch.tv/${encodeURIComponent(stream.channel)}`}
            target="_blank"
            rel="noopener"
          >
            {stream.name}
          </a>
          <p className="text-muted guild-live-team">{[stream.team, stream.note].filter(Boolean).join(' · ')}</p>
        </div>
        <span className="stream-live">
          <span className="live-dot" aria-hidden="true" />
          Live
        </span>
      </div>
    </li>
  );
}

// The officers' waiting work, for the teams they staff. A guild officer can
// open other teams' officer pages but cannot read these tables for them, so
// only teams the reader staffs (or every team, for a site admin) count.
function Attention({ teams }: { teams: TeamInput[] }) {
  const { guild } = useAddress();
  const access = useAccess();
  const loot = usePermissionTeams('manage_loot');
  const signups = usePermissionTeams('manage_signups');
  const roster = usePermissionTeams('edit_roster');
  const staffed = useMemo(
    () =>
      teams.filter(
        (t) =>
          access.data?.siteAdmin === true ||
          (loot.data?.has(t.id) ?? false) ||
          (signups.data?.has(t.id) ?? false) ||
          (roster.data?.has(t.id) ?? false)
      ),
    [teams, access.data, loot.data, signups.data, roster.data]
  );
  const ids = useMemo(() => staffed.map((t) => t.id), [staffed]);
  const counts = useAttention(ids);
  if (!staffed.length) return null;

  const href = (kind: string, key: string) =>
    kind === 'reviews'
      ? `/g/${guild.key}/t/${key}/officer/reviews`
      : kind === 'signups'
        ? `/g/${guild.key}/t/${key}/roster`
        : kind === 'invite'
          ? `/g/${guild.key}/t/${key}/officer/settings#invite-link`
          : `/g/${guild.key}/boe`;

  return (
    <SettingsGroup title="Needs your attention" note="Officers only">
      <DataState query={counts} label="what is waiting">
        {(rows) => {
          const waiting = attentionRows(rows, staffed);
          if (!waiting.length) return <p className="text-muted guild-empty">Nothing is waiting on you.</p>;
          return (
            <ul className="guild-attention-list">
              {waiting.map((row) => (
                <li key={row.kind}>
                  <Link className="guild-attention-item" to={href(row.kind, row.teams[0]!.key)}>
                    <span className="guild-attention-label">{row.label}</span>
                    <span className="guild-attention-count num">{row.total}</span>
                    <span className="text-muted guild-attention-teams">
                      {row.teams.map((t) => (staffed.length > 1 ? `${t.name} ${t.count}` : t.name)).join(' · ')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          );
        }}
      </DataState>
    </SettingsGroup>
  );
}

function News() {
  const news = useNews();
  const now = useNow();
  return (
    <SettingsGroup title="Latest news" note={<Link to="/news">All news</Link>}>
      <DataState query={news} label="the news">
        {(all) => {
          // The three newest that are out, each a link to its own page (#1230).
          const posts = livePosts(all, now).slice(0, 3);
          if (!posts.length) return <p className="text-muted guild-empty">No news yet.</p>;
          return (
            <ul className="guild-news">
              {posts.map((post) => (
                <li key={post.id}>
                  <Link className="guild-news-title" to={`/news/${post.slug}`}>
                    {post.title}
                  </Link>
                  <time className="text-dim guild-news-date" dateTime={postDate(post)}>
                    {newsShortDate(postDate(post))}
                  </time>
                </li>
              ))}
            </ul>
          );
        }}
      </DataState>
    </SettingsGroup>
  );
}

// Nothing to say is better than an empty heading, so no officers (or a failed
// read) leaves the section out, as today.
function Officers() {
  const { guild } = useAddress();
  const bios = useGuildOfficers(guild.id);
  if (!bios.isSuccess) return null;
  const list = officers(bios.data);
  if (!list.length) return null;
  return (
    <SettingsGroup title="Guild officers">
      <ul className="guild-officers">
        {list.map((officer, i) => (
          <OfficerRow key={`${i}-${officer.name}`} officer={officer} />
        ))}
      </ul>
    </SettingsGroup>
  );
}

function OfficerRow({ officer }: { officer: Officer }) {
  return (
    <li className="guild-officer">
      {officer.photo ? (
        <img className="guild-officer-photo" src={officer.photo} alt="" width={36} height={36} />
      ) : (
        <span className="guild-officer-photo guild-officer-initials" aria-hidden="true">
          {officer.initials}
        </span>
      )}
      <span className="guild-officer-text">
        <span
          className="guild-officer-name"
          style={officer.classKey ? { color: classColor(officer.classKey) } : undefined}
        >
          {officer.name}
        </span>
        {officer.title && <span className="text-muted guild-officer-title">{officer.title}</span>}
      </span>
    </li>
  );
}
