import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SUPPORT_DISCORD_URL } from '../config';
import './legal.css';

// Terms, Privacy and Cookies (#1527): static text, readable without signing in.
// Every claim here is about what the site does. A change that stores, sends or
// embeds something new changes these pages in the same PR, and the date.
const UPDATED = 'December 17, 2026';
const PRIVACY_EMAIL = 'privacy@wgaraidhub.com';

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="page legal-page" aria-labelledby="page-title">
      <h1 id="page-title">{title}</h1>
      <p className="text-muted">Last updated {UPDATED}</p>
      {children}
    </section>
  );
}

const Email = () => <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>;

const Discord = () => (
  <a href={SUPPORT_DISCORD_URL} target="_blank" rel="noopener noreferrer">
    support Discord<span className="visually-hidden"> (opens in a new tab)</span>
  </a>
);

export function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        WGA Raid Hub is a raid management site for World of Warcraft guilds, operated by Kat. By signing in or using it
        you agree to these terms.
      </p>

      <h2>Who can use it</h2>
      <p>
        You must be at least 13, or older where the law where you live sets a higher age for agreeing to how your data
        is used (up to 16 in parts of Europe).
      </p>

      <h2>Your account</h2>
      <p>
        You sign in with Battle.net or Discord, and their own terms apply to those accounts. Keep yours secure: what is
        done while signed in as you counts as done by you.
      </p>

      <h2>Using the site</h2>
      <ul>
        <li>Don&rsquo;t break the law, or harass or impersonate anyone.</li>
        <li>Don&rsquo;t try to get at data or tools you have not been given access to.</li>
        <li>Don&rsquo;t disrupt the site or load it with automated requests.</li>
      </ul>

      <h2>What you put on the site</h2>
      <p>
        What you write or upload stays yours. You let the site store it and show it to the people it is meant for, so
        the site can work. Don&rsquo;t post anything you have no right to share. Anything that breaks these terms can be
        removed.
      </p>

      <h2>Guilds and teams</h2>
      <p>
        A guild&rsquo;s officers run their own teams: who is on them, what is recorded and who gets loot. Take a
        disagreement about those to your officers.
      </p>

      <h2>No guarantees</h2>
      <p>
        The site is provided as it is. It can be wrong, slow or unavailable, and data can be lost. As far as the law
        allows, Kat is not liable for loss that comes from using it. Nothing here limits rights the law gives you that
        cannot be given up.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop at any time, and ask for your data to be deleted as the <Link to="/privacy">Privacy Policy</Link>{' '}
        describes. Access can be removed from anyone who breaks these terms.
      </p>

      <h2>Changes</h2>
      <p>If these terms change, the date above changes. A large change is also announced in News.</p>

      <h2>Blizzard and Discord</h2>
      <p>
        World of Warcraft and Battle.net are trademarks of Blizzard Entertainment, Inc. This site is not affiliated with
        or endorsed by Blizzard or Discord.
      </p>

      <h2>Contact</h2>
      <p>
        Ask in the <Discord /> or email <Email />.
      </p>
    </LegalPage>
  );
}

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This is what WGA Raid Hub, operated by Kat, keeps about you and why. It is not sold, and there is no advertising
        or visitor tracking.
      </p>

      <h2>What the site keeps</h2>
      <ul>
        <li>
          <strong>From Battle.net:</strong> your account id, BattleTag and the characters on your account.
        </li>
        <li>
          <strong>From Discord:</strong> your account id, name, picture and email address. They are used to sign you in,
          match your team roles and send notifications. The email address is not shown to other people and the site does
          not send you mail.
        </li>
        <li>
          <strong>Team records:</strong> roster, attendance, leave, loot received, wishlists, sims, signups and RSVPs,
          applications to a team, Mythic+ requests, Bind on Equip finds and sales, officer actions, and pictures or text
          you add yourself.
        </li>
        <li>
          <strong>Public game data about your characters:</strong> gear, progress and performance from Blizzard,
          Warcraft Logs and Raider.IO.
        </li>
        <li>
          <strong>From a guild&rsquo;s Discord server:</strong> the list of roles and channels, so officers can choose
          them, and the messages the Raid Hub bot posts. The bot does not read members&rsquo; messages.
        </li>
        <li>
          <strong>Error reports:</strong> when something breaks, a report with your account id, so it can be followed
          up.
        </li>
      </ul>

      <h2>Who sees it</h2>
      <p>
        Your team and guild see team records, and officers see more than raiders do. Some things are public, such as a
        guild&rsquo;s apply pages and raid progress. The site&rsquo;s Staff can look at a guild&rsquo;s data to help it
        or to fix a problem.
      </p>

      <h2>Services that handle it</h2>
      <ul>
        <li>
          <strong>Supabase</strong> holds the database and sign-in.
        </li>
        <li>
          <strong>Cloudflare</strong> serves the site, stores backups and forwards email sent to the privacy address.
        </li>
        <li>
          <strong>Sentry</strong> receives error reports.
        </li>
        <li>
          <strong>Discord, Blizzard, Warcraft Logs and Raider.IO</strong> are asked for the data above, and Discord
          carries the bot&rsquo;s messages.
        </li>
        <li>
          <strong>Wowhead</strong> (item tooltips and icons), <strong>Twitch</strong> and <strong>YouTube</strong>{' '}
          (players) load in your browser, so they see your IP address and apply their own privacy policies.
        </li>
        <li>
          <strong>Raidbots, Questionably Epic and Raider.IO</strong> are contacted by your browser when you add a sim or
          use a page that reads them.
        </li>
        <li>
          <strong>Viserio</strong> receives a team&rsquo;s roster and lineups if that team connects it.
        </li>
      </ul>
      <p>Several of these are in the United States, so your data may be handled outside your country.</p>

      <h2>How long it is kept</h2>
      <p>
        For as long as your guild uses the site, or until you ask for it to be deleted. Backups are deleted after one
        year.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask for a copy of your data, to have it corrected, or to have it deleted: ask in the <Discord /> or
        email <Email />. When you are deleted, your team&rsquo;s past loot and attendance rows stay, with your name
        taken off. Depending on where you live you may also be able to complain to your data protection authority.
      </p>

      <h2>Age</h2>
      <p>
        The site is not for anyone under 13, or under the higher age for agreeing to data use where you live. If you
        think a child has signed in, email <Email />.
      </p>
    </LegalPage>
  );
}

export function CookiesPage() {
  return (
    <LegalPage title="Cookies">
      <p>
        WGA Raid Hub sets no tracking or advertising cookies of its own. What it keeps in your browser is needed to run
        the site or remembers a choice you made.
      </p>

      <h2>Kept in your browser</h2>
      <ul>
        <li>Your sign-in, so you stay signed in.</li>
        <li>Light or dark theme.</li>
        <li>The last guild and team you visited.</li>
        <li>Whether the streams box and other panels are closed, and the last news you saw.</li>
        <li>
          Where you were in a sign-in, application or server connection, so it can carry on after you come back. These
          are cleared when you close the tab.
        </li>
      </ul>
      <p>Clearing your browser&rsquo;s site data removes all of it and signs you out.</p>

      <h2>Other companies&rsquo; content</h2>
      <p>
        Wowhead&rsquo;s item tooltips load on every page. A Twitch player loads when the streams box is open and someone
        is live, and some News posts and Help pages can show a YouTube video. Those companies may set their own cookies
        or storage, under their own policies.
      </p>

      <h2>Questions</h2>
      <p>
        See the <Link to="/privacy">Privacy Policy</Link>, or email <Email />.
      </p>
    </LegalPage>
  );
}
