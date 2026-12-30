import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { DataState } from '../components/DataState';
import { useAccess } from '../auth/access';
import { SwitchDialog } from '../auth/ConnectPrompt';
import { DiscordAccountNote } from '../auth/DiscordAccountNote';
import { BATTLENET, DISCORD, useSession } from '../auth/session';
import { useStatus } from '../components/Status';
import { CharacterIcon } from '../characters/CharacterIcon';
import { pickerRows, type AccountCharacter, type CharactersAnswer } from '../characters/characters';
import { errorMessage } from '../lib/errors';
import { refusalStatus, useBattlenetCharacters } from '../characters/useCharacters';
import { defaultGuildPath } from '../config';
import { CLAIM_WARNING, ClaimDialog } from '../roster/ClaimDialog';
import type { NameRow } from '../roster/names';
import { OwnNameForm } from '../roster/OwnNameForm';
import { classColor } from '../roster/roster';
import { useNames } from '../roster/useNames';
import { useInviteTarget, useJoinTeam, type InviteTarget } from './useJoin';
import '../characters/characters.css';
import './join.css';

// /join/<code> (#1264): the page an invite link opens. Team and guild name,
// Battle.net sign-in, joining, which Member is you (#1355), character pick, then onto the roster -- the
// link is the approval. A site page, so it sits in the frame of the guild last
// visited. Same character pick as Sign Up (#1162).
export function JoinPage({ code }: { code: string }) {
  const target = useInviteTarget(code);
  return (
    <DataState query={target} label="this invite link">
      {(t) => (t ? <Join code={code} target={t} /> : <DeadLink />)}
    </DataState>
  );
}

function DeadLink() {
  return (
    <section className="join-page">
      <h1>This link doesn’t work</h1>
      <p className="text-muted">It was reset or has expired. Ask an officer of the team for a fresh invite link.</p>
    </section>
  );
}

type Step = {
  // Its name in the list, and its heading once it is the one to do.
  title: string;
  ask: string;
  done: boolean;
  // What they answered, beside a finished step.
  answer?: string | null | undefined;
  body: ReactNode;
};

// The steps down the page (#1769): finished ones shrink to a line with the
// answer, the first unfinished one opens where it stands, the rest wait.
function Join({ code, target }: { code: string; target: InviteTarget }) {
  const { user, signIn, connect } = useSession();
  const access = useAccess();
  const [skippedMember, setSkippedMember] = useState(false);
  const [adding, setAdding] = useState(false);
  const ready = !!user && user.hasBattlenet && user.hasDiscord;
  const membership = ready ? access.data?.teams.find((t) => t.teamId === target.teamId) : undefined;
  // The names are for the team's own members (#1699), so not before they join.
  const names = useNames(target.teamId, !!membership);
  const bare = (names.data ?? []).filter((n) => n.team_member_id === null);
  const member = membership && names.data?.find((n) => n.team_member_id === membership.teamMemberId);
  const onRoster = !!membership && membership.characters.length > 0;
  const loading = ready && (access.isPending || (!!membership && names.isPending));
  const error = ready ? (access.error ?? names.error) : null;

  const steps: Step[] = [
    {
      title: 'Battle.net',
      ask: user ? 'Connect Battle.net' : 'Sign in with Battle.net',
      done: !!user?.hasBattlenet,
      answer: user?.battleTag,
      body: user ? (
        <>
          <p className="text-muted">Connect Battle.net so you can pick your character.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => void connect(BATTLENET, 'signup-character')}
          >
            Connect Battle.net
          </button>
        </>
      ) : (
        <button type="button" className="button button-primary" onClick={() => void signIn(BATTLENET)}>
          Sign in with Battle.net
        </button>
      )
    },
    {
      // Team membership is keyed on the Discord id, so it has to be on the account.
      title: 'Discord',
      ask: 'Connect your Discord',
      done: !!user?.hasDiscord,
      answer: user?.discordAccount,
      body: (
        <>
          <p className="text-muted">
            Your team roles and raid notifications come from it. <DiscordAccountNote />
          </p>
          <DiscordStep onConnect={() => void connect(DISCORD)} />
        </>
      )
    },
    {
      title: `Join ${target.teamName}`,
      ask: `Join ${target.teamName}`,
      done: !!membership,
      body: <JoinStep code={code} target={target} />
    },
    {
      title: 'Your name',
      ask: bare.length > 0 && !adding ? 'Is your name on this list?' : 'What should the team call you?',
      done: !!member || skippedMember,
      answer: member ? member.label : 'Skipped for now',
      body: (
        <MemberStep
          target={target}
          bare={bare}
          adding={adding}
          setAdding={setAdding}
          onSkip={() => setSkippedMember(true)}
        />
      )
    },
    {
      title: 'Your character',
      ask: 'Pick the character you’ll raid on',
      done: onRoster,
      answer: membership?.characters[0]?.nameRealm,
      body: <Picker code={code} target={target} />
    }
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <section className="join-page">
      <h1>
        Join {target.teamName} ({target.guildName})
      </h1>
      <p className="text-muted">
        You’ve been invited to join {target.teamName}, a raid team in {target.guildName}. No officer needs to approve
        you: you’re on the team as soon as you finish.
      </p>
      {error ? (
        <p className="form-error" role="alert">
          Could not load the team: {error.message}
        </p>
      ) : loading ? (
        <p className="text-muted" role="status">
          Loading…
        </p>
      ) : (
        <>
          <ol className="join-steps">
            {steps.map((step, i) => (
              <li key={step.title} aria-current={i === current ? 'step' : undefined} data-done={step.done || undefined}>
                <span className="join-mark" aria-hidden="true">
                  {step.done ? '✓' : i + 1}
                </span>
                {i === current ? <h2>{step.ask}</h2> : <span className="join-title">{step.title}</span>}
                {step.done && (
                  <span className="join-answer text-muted">
                    <span className="visually-hidden">Done. </span>
                    {step.answer}
                  </span>
                )}
                {i === current && <div className="join-body">{step.body}</div>}
              </li>
            ))}
          </ol>
          {current === -1 && <OnRoster target={target} />}
        </>
      )}
    </section>
  );
}

function OnRoster({ target }: { target: InviteTarget }) {
  return (
    <div className="join-done">
      <h2>You’re on the roster</h2>
      <p>Welcome to {target.teamName}.</p>
      <Link className="button button-primary" to={`${defaultGuildPath()}/t/${target.teamSlug}`}>
        Go to {target.teamName}
      </Link>
    </div>
  );
}

// Someone who already uses the site with Discord can't connect it here: that
// Discord is on their real account. They switch to it instead. A refused
// connect opens the same switch from the app frame.
function DiscordStep({ onConnect }: { onConnect: () => void }) {
  const { switchToDiscord } = useSession();
  const { announce } = useStatus();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const onSwitch = () => {
    setBusy(true);
    switchToDiscord().catch((error: unknown) => {
      setBusy(false);
      announce('error', `Could not switch to your Discord account: ${errorMessage(error)}`);
    });
  };
  return (
    <>
      <div className="connect-actions">
        <button type="button" className="button" onClick={onConnect}>
          Connect Discord
        </button>
        <button type="button" className="link-button" onClick={() => setOpen(true)}>
          Already use WGA Raid Hub with Discord?
        </button>
      </div>
      {open && <SwitchDialog busy={busy} onClose={() => setOpen(false)} onSwitch={onSwitch} />}
    </>
  );
}

// Joining comes before the name and the character (#1355, Kat 2026-10-26):
// claiming a Member needs the membership.
function JoinStep({ code, target }: { code: string; target: InviteTarget }) {
  const join = useJoinTeam(code);
  return (
    <>
      {join.isError && (
        <p className="form-error" role="alert">
          Could not join: {join.error.message}
        </p>
      )}
      <button
        type="button"
        className="button button-primary"
        disabled={join.isPending}
        onClick={() => join.mutate({ blizzardId: null })}
      >
        {join.isPending ? 'Joining…' : `Join ${target.teamName}`}
      </button>
    </>
  );
}

// Which Member is you: one an officer already made (Claim), or your own. With
// names to choose from it asks that first (#2347), and "My name isn't on the
// list" is one of the answers.
function MemberStep({
  target,
  bare,
  adding,
  setAdding,
  onSkip
}: {
  target: InviteTarget;
  bare: NameRow[];
  adding: boolean;
  setAdding: (adding: boolean) => void;
  onSkip: () => void;
}) {
  const [claiming, setClaiming] = useState<NameRow | null>(null);
  return (
    <>
      {bare.length > 0 && !adding ? (
        <>
          <p>{CLAIM_WARNING}</p>
          <ul className="join-members" aria-label="Members an officer already added">
            {bare.map((n) => (
              <li key={n.id}>
                <span>{n.label}</span>
                <button type="button" className="button" onClick={() => setClaiming(n)}>
                  That’s me
                </button>
              </li>
            ))}
          </ul>
          <div className="join-not-listed">
            <strong>My name isn’t on the list</strong>
            <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
              Add myself
            </button>
          </div>
        </>
      ) : (
        <div>
          <h3 className="join-head">Add yourself to the roster</h3>
          <OwnNameForm teamId={target.teamId} card={false} label="Your name" focusOnOpen={adding} />
        </div>
      )}
      <div className="connect-actions">
        <button type="button" className="button" onClick={onSkip}>
          Skip for now
        </button>
        {bare.length > 0 && adding && (
          <button type="button" className="button" onClick={() => setAdding(false)}>
            Back to the list
          </button>
        )}
      </div>
      {claiming && (
        <ClaimDialog
          teamId={target.teamId}
          nameId={claiming.id}
          label={claiming.label}
          onClose={() => setClaiming(null)}
        />
      )}
    </>
  );
}

function Picker({ code, target }: { code: string; target: InviteTarget }) {
  const { battlenetToken, refreshBattlenet } = useSession();
  const list = useBattlenetCharacters();
  // Its own mutation, so reading the list again after a refused save does not
  // leave the Join button reading "Joining…" while nothing is being joined.
  const confirm = useBattlenetCharacters();
  const join = useJoinTeam(code);
  const [answer, setAnswer] = useState<CharactersAnswer | null>(null);
  const [picked, setPicked] = useState<AccountCharacter | null>(null);
  const started = useRef<string | null>(null);
  const { mutate: read } = list;
  const load = useCallback((token: string) => read({ token, allLevels: true }, { onSuccess: setAnswer }), [read]);

  // Saving the pick is what proves it: the function saves only characters
  // Blizzard just confirmed on this account, and the join then resolves the
  // roster name from that record (#1319). Everything already saved goes back
  // with it, since the save replaces the whole set.
  const onJoin = () => {
    if (!picked || !battlenetToken || !answer) return;
    const saved = answer.characters.filter((c) => c.saved).map((c) => c.blizzard_id);
    const save = saved.includes(picked.blizzard_id) ? saved : [...saved, picked.blizzard_id];
    confirm.mutate(
      { token: battlenetToken, save, allLevels: true },
      {
        onSuccess: (result) => {
          setAnswer(result);
          join.mutate({ blizzardId: picked.blizzard_id });
        }
      }
    );
  };

  useEffect(() => {
    if (!battlenetToken || started.current === battlenetToken) return;
    started.current = battlenetToken;
    load(battlenetToken);
  }, [battlenetToken, load]);

  if (join.isSuccess) {
    return join.data === 'joined' ? (
      <OnRoster target={target} />
    ) : (
      <>
        <h3>You’ve joined {target.teamName}</h3>
        <p>The roster is full right now, so an officer has been flagged. You’ll be added as soon as there’s room.</p>
      </>
    );
  }
  if (!battlenetToken) {
    return (
      <>
        <p className="text-muted">
          Battle.net needs to confirm it’s you before your characters can be read. You’ll pick the one you’ll raid on;
          you can add the rest from your profile later.
        </p>
        <button type="button" className="button" onClick={() => void refreshBattlenet('signup-character')}>
          Choose your character from Battle.net
        </button>
      </>
    );
  }
  if (list.isError && !answer) {
    return (
      <p className="form-error" role="alert">
        Could not read your characters from Battle.net: {list.error.message}
      </p>
    );
  }
  if (!answer) {
    return (
      <p className="text-muted" role="status">
        Reading your characters from Battle.net…
      </p>
    );
  }

  const rows = pickerRows(answer, new Map());
  return (
    <>
      <p className="text-muted">You can add the rest from your profile later.</p>
      {rows.length > 6 && (
        <p className="text-muted">{rows.length} characters on this account. Scroll the list to see them all.</p>
      )}
      {rows.length === 0 ? (
        <p className="text-muted">No characters found on this Battle.net account.</p>
      ) : (
        <div className="join-characters" role="radiogroup" aria-label="Your characters">
          {rows.map(({ character: c, kind }) => (
            <label key={c.blizzard_id}>
              <input
                type="radio"
                name="join-character"
                checked={picked?.blizzard_id === c.blizzard_id}
                disabled={kind === 'claimed'}
                onChange={() => setPicked(c)}
              />
              <CharacterIcon className={c.class_name} spec={c.spec_name} />
              <span className="character-text">
                <span className="character-name" style={{ color: classColor(c.class_name ?? '') }}>
                  {c.name}
                </span>
                <span className="character-sub">
                  {[c.spec_name ?? `Level ${c.level}`, c.class_name].filter(Boolean).join(' ')} · {c.realm}
                  {kind === 'claimed' && ' · Claimed by another player'}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}
      {join.isError && (
        <p className="form-error" role="alert">
          Could not join: {join.error.message}
        </p>
      )}
      {confirm.isError && (
        <>
          <p className="form-error" role="alert">
            Battle.net could not confirm that character: {confirm.error.message}
          </p>
          {refusalStatus(confirm.error) === 401 && (
            <button type="button" className="button" onClick={() => void refreshBattlenet('signup-character')}>
              Sign in with Battle.net again
            </button>
          )}
        </>
      )}
      <button
        type="button"
        className="button button-primary"
        disabled={!picked || join.isPending || confirm.isPending}
        onClick={onJoin}
      >
        {join.isPending || confirm.isPending ? 'Joining…' : 'Join the roster'}
      </button>
    </>
  );
}
