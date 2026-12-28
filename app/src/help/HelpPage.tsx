import { Fragment, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { Dialog } from '../components/Dialog';
import { SUPPORT_DISCORD_URL, SYNC_DOWNLOAD_URL } from '../config';
import {
  GUIDES,
  LOOT_FLOW,
  MENUS,
  QUESTIONS,
  SETUP,
  SETUP_ALSO,
  TOPICS,
  WEEK,
  guideById,
  isOfficerJob,
  type Bases,
  type Guide,
  type WeekJob
} from './guide';
import { VideoTours } from './VideoTours';
import './help.css';

// The Help page (#1526, redesigned by #1666): one page for everyone. The raid
// week comes first, officer jobs always shown under their own label; then the
// video tours, setting up a guild, how Loot priority works, Raid Hub Sync,
// common questions, the support Discord, and every guide by topic as the
// page's footer. A guide opens in a side panel at
// /help/<guide>, so it can be linked. Every link on the page opens a guide;
// only a guide's own "Take me there" goes off to the page (Kat, 2026-10-15).
// Guide pictures are taken at twice the pixels and given only as a 2x
// srcset, so every screen shows them at their real size (a plain src would
// count as 1x and show them double on a normal screen).
export function HelpPage() {
  const base = useOutletContext<Bases>();
  const { guideId } = useParams();
  const navigate = useNavigate();
  const open = guideId ? GUIDES.find((g) => g.id === guideId) : undefined;
  // Full view shows the guide as the page itself, so the sidebar stays usable
  // (a panel locks everything behind it). Leaving the guide resets it.
  const [full, setFull] = useState(false);
  // A link to /help#raid-hub-sync lands on its section (#2116); the page
  // renders after the address changes, so the browser's own jump comes too early.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  if (!open && full) setFull(false);
  if (guideId && !open) return <Navigate to="/help" replace />;

  if (open && full) {
    return (
      <section className="page help-guide-page" aria-labelledby="page-title">
        <Link to="/help" className="help-back">
          All help
        </Link>
        <h1 id="page-title">{open.title}</h1>
        <GuideBody guide={open} base={base} full onToggle={() => setFull(false)} />
      </section>
    );
  }

  return (
    <section className="page help-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Help</h1>
        <p className="text-muted page-subtitle">How things work here, what to click, and where to ask.</p>
      </div>

      <section className="help-week" aria-labelledby="help-week">
        <div className="help-week-head">
          <h2 id="help-week" className="help-heading">
            Your raid week
          </h2>
          <p className="text-muted">What to do here, in the order it comes up.</p>
        </div>
        <div className="help-week-parts">
          {WEEK.map((part, i) => {
            const officerJobs = part.jobs.filter(isOfficerJob);
            return (
              <div key={part.title} className="help-week-part">
                <h3>
                  <span aria-hidden="true">0{i + 1}</span>
                  {part.title}
                </h3>
                <JobList jobs={part.jobs.filter((job) => !isOfficerJob(job))} />
                {officerJobs.length > 0 && (
                  <>
                    <h4>Officers</h4>
                    <JobList jobs={officerJobs} />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <VideoTours />

      <section className="help-discord" id="discord-commands" aria-labelledby="help-discord">
        <h2 id="help-discord" className="help-heading">
          Discord commands
        </h2>
        <p className="text-muted">Do the everyday things from your guild’s Discord, without opening the site.</p>
        {[false, true].map((officers) => (
          <Fragment key={String(officers)}>
            {officers && <h3>Officers</h3>}
            <ul className="help-links">
              {GUIDES.filter((g) => g.topic === 'discord' && !!g.officers === officers).map((g) => (
                <li key={g.id}>
                  <GuideLink id={g.id} />
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </section>

      <section className="help-setup-part" aria-labelledby="help-setup">
        <h2 id="help-setup" className="help-heading">
          Bringing your guild here
        </h2>
        <p className="text-muted">
          For whoever runs the guild: from nothing to your first raid night. Joining a guild that’s already here? Just
          do step 1.
        </p>
        <ol className="help-setup">
          {SETUP.map((step) => (
            <li key={step.title}>
              <b>{step.title}</b>
              <span className="text-muted">{step.text}</span>
              <span className="help-links">
                <GuideLink id={step.guide} />
              </span>
            </li>
          ))}
        </ol>
        <p className="text-muted help-also">
          Also for officers:{' '}
          {SETUP_ALSO.map((id, i) => (
            <Fragment key={id}>
              {i > 0 && ' · '}
              <GuideLink id={id} />
            </Fragment>
          ))}
        </p>
      </section>

      <section className="help-loot" id="loot-priority" aria-labelledby="help-loot">
        <h2 id="help-loot" className="help-heading">
          How Loot priority works
        </h2>
        <p className="text-muted">
          Loot priority is our own way of deciding who gets a drop first: not a standard WoW system or a copy of another
          tool, but built around how We Go Again raids.
        </p>
        <p className="text-muted">
          For each item, the Hub puts the raiders who want it in order. The order mostly comes from raid performance and
          attendance, and each team can change the mix. For tier pieces, it also counts how many tier pieces each raider
          already wears. Officers can edit any order by hand. On raid night the order shows in the in-game loot window,
          so the loot master can see who is next.
        </p>
        <p className="text-muted">For teams that use the Loot priority system.</p>
        <ol className="help-flow">
          {LOOT_FLOW.map((stop) => (
            <li key={stop.who}>
              <span className="help-flow-who">{stop.who}</span>
              <b>{stop.title}</b>
              <span className="text-muted">{stop.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="help-sync" id="raid-hub-sync" aria-labelledby="help-sync">
        <h2 id="help-sync" className="help-heading">
          Raid Hub Sync
        </h2>
        <p className="text-muted">
          For officers. Sync is a small Windows app that carries data between the game and Raid Hub. The game can’t
          reach the internet, so Sync does it: it puts your team’s loot priority into the game, and after you log out it
          sends back what the in-game addon saved and RCLootCouncil’s loot history. One officer per team is enough.
        </p>
        <a className="button" href={SYNC_DOWNLOAD_URL}>
          Download Sync
        </a>
        <ol className="help-sync-steps">
          <li>
            Run the file you downloaded. Sync installs for your Windows user and opens, and it is in the Start menu.
          </li>
          <li>
            Windows may say “Windows protected your PC”. That’s expected, because Sync isn’t signed yet. Click{' '}
            <b>More info</b>, then <b>Run anyway</b>. Some PCs then say the app isn’t Microsoft-verified: click{' '}
            <b>Install anyway</b>.
          </li>
          <li>
            On Overview, choose <b>Link to Raid Hub</b>. The site opens in your browser: press <b>Approve</b>.
          </li>
          <li>On Teams, tick the teams you sync for. Then on Game accounts, tick the accounts to sync.</li>
        </ol>
      </section>

      <section className="help-questions-part" aria-labelledby="help-questions">
        <h2 id="help-questions" className="help-heading">
          Common questions
        </h2>
        <div className="help-questions">
          {QUESTIONS.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p className="text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="help-support" aria-labelledby="help-support">
        <h2 id="help-support" className="help-heading">
          Still stuck, or something looks wrong?
        </h2>
        <p className="text-muted">
          Ask in the support Discord. It reaches the people who run the Hub, and others may have hit the same thing.
        </p>
        <a className="button" href={SUPPORT_DISCORD_URL} target="_blank" rel="noopener noreferrer">
          Join the support Discord<span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </section>

      <section className="help-index" aria-labelledby="help-index">
        <h2 id="help-index" className="help-heading">
          All {GUIDES.length} guides
        </h2>
        <div className="help-topics">
          {TOPICS.map((topic) => (
            <div key={topic.id}>
              <h3>{topic.title}</h3>
              <ul className="help-links">
                {GUIDES.filter((g) => g.topic === topic.id).map((g) => (
                  <li key={g.id}>
                    <GuideLink id={g.id} />
                    {g.officers && <span className="help-for-officers">Officers</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {open && (
        <Dialog title={open.title} onClose={() => void navigate('/help')} side>
          <GuideBody guide={open} base={base} full={false} onToggle={() => setFull(true)} />
        </Dialog>
      )}
    </section>
  );
}

function GuideLink({ id }: { id: string }) {
  return <Link to={`/help/${id}`}>{guideById(id).title}</Link>;
}

function JobList({ jobs }: { jobs: WeekJob[] }) {
  return (
    <ul className="help-links">
      {jobs.map((job) => (
        <li key={job}>
          <GuideLink id={job} />
        </li>
      ))}
    </ul>
  );
}

export function GuideBody({
  guide,
  base,
  full,
  onToggle
}: {
  guide: Guide;
  base: Bases;
  full: boolean;
  onToggle: () => void;
}) {
  const topic = TOPICS.find((t) => t.id === guide.topic)!;
  const inTopic = GUIDES.filter((g) => g.topic === guide.topic);
  const next = inTopic[inTopic.indexOf(guide) + 1];
  return (
    <div className="help-guide">
      <div className="help-panel-bar">
        <p className="help-eyebrow">
          {topic.title}
          {guide.officers && ' · for officers'}
        </p>
        <button type="button" className="button help-full" aria-pressed={full} onClick={onToggle}>
          {full ? 'Side view' : 'Full view'}
        </button>
      </div>
      <div className="help-quick">
        <span className="help-eyebrow">Quick answer</span>
        <p>{guide.quick}</p>
      </div>
      {guide.place && (
        <Link className="button button-primary help-go" to={guide.place.to(base)}>
          Take me there: {guide.place.label}
        </Link>
      )}
      {guide.menu && (
        <img
          className="help-picture help-menu-picture"
          srcSet={`/help-shots/menu-${guide.menu}.png 2x`}
          alt={`Step 1: ${MENUS[guide.menu]}.`}
        />
      )}
      {guide.picture &&
        (full ? (
          <img className="help-picture" srcSet={`/help-shots/${guide.id}.png 2x`} alt={guide.picture} />
        ) : (
          // In the side panel the picture opens full view, to see it bigger.
          <button type="button" className="help-picture-button" onClick={onToggle}>
            <span className="visually-hidden">Open full view: </span>
            <img className="help-picture" srcSet={`/help-shots/${guide.id}.png 2x`} alt={guide.picture} />
          </button>
        ))}
      {guide.popup && (
        <img className="help-picture" srcSet={`/help-shots/${guide.id}-popup.png 2x`} alt={guide.popup} />
      )}
      <ol className="help-steps">
        {guide.steps.map((step, i) => (
          <li key={step}>
            <span className={guide.marked?.includes(i + 1) ? 'help-step-n is-marked' : 'help-step-n'}>{i + 1}</span>
            <span>
              {step}
              {guide.shots
                ?.filter((shot) => shot.step === i + 1)
                .map((shot) => (
                  // Opens full size in a new tab, where a phone can zoom in.
                  <a key={shot.file} href={`/help-shots/${shot.file}.png`} target="_blank" rel="noreferrer">
                    <img className="help-picture" src={`/help-shots/${shot.file}.png`} alt={shot.alt} />
                  </a>
                ))}
            </span>
          </li>
        ))}
      </ol>
      <p className="help-next">
        {next ? <Link to={`/help/${next.id}`}>Next guide: {next.title}</Link> : <Link to="/help">All help</Link>}
      </p>
    </div>
  );
}
