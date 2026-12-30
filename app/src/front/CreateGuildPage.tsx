import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { useAccess } from '../auth/access';
import { DiscordAccountNote } from '../auth/DiscordAccountNote';
import { BATTLENET, DISCORD, useSession } from '../auth/session';
import { SUPPORT_DISCORD_URL } from '../config';
import { SettingRow, SettingsGroup } from '../settings/SettingRows';
import { useCreateGuild, useGuildCreationOpen, useSetGuildCreationOpen, type NewGuild } from './useGuildCreation';
import '../settings/settings.css';
import './front.css';

const REGIONS = [
  ['us', 'Americas (US)'],
  ['eu', 'Europe (EU)'],
  ['kr', 'Korea (KR)'],
  ['tw', 'Taiwan (TW)']
] as const;

// Create your guild and its first team (#1226). Open to a site admin always,
// and to everyone signed in once a site admin flips the switch below.
export function CreateGuildPage() {
  const open = useGuildCreationOpen();
  return (
    <div className="front-page">
      <h1>Create your guild</h1>
      <DataState query={open} label="guild creation">
        {(isOpen) => <Gate isOpen={isOpen} />}
      </DataState>
    </div>
  );
}

function Gate({ isOpen }: { isOpen: boolean }) {
  const { user, signIn, connect } = useSession();
  if (!user) {
    return (
      <section className="front-next">
        {isOpen ? (
          <>
            <p>Sign in with Battle.net to create your guild and its first team.</p>
            <button type="button" className="button button-primary" onClick={() => void signIn(BATTLENET)}>
              Sign in with Battle.net
            </button>
          </>
        ) : (
          <Closed />
        )}
      </section>
    );
  }
  return <SignedInGate isOpen={isOpen} hasDiscord={user.hasDiscord} connectDiscord={() => connect(DISCORD)} />;
}

function SignedInGate({
  isOpen,
  hasDiscord,
  connectDiscord
}: {
  isOpen: boolean;
  hasDiscord: boolean;
  connectDiscord: () => Promise<void>;
}) {
  const access = useAccess();
  return (
    <DataState query={access} label="your account">
      {(a) => (
        <>
          {a.siteAdmin && <SwitchCard isOpen={isOpen} />}
          {!isOpen ? (
            // A site admin sees only the switch: turning it on shows the form.
            a.siteAdmin ? null : (
              <section className="front-next">
                <Closed />
              </section>
            )
          ) : !hasDiscord ? (
            <section className="front-next">
              <p>
                Connect your Discord too: you become your team’s leader, and team roles come from Discord.{' '}
                <DiscordAccountNote />
              </p>
              <button type="button" className="button" onClick={() => void connectDiscord()}>
                Connect Discord
              </button>
            </section>
          ) : (
            <CreateForm />
          )}
        </>
      )}
    </DataState>
  );
}

function Closed() {
  return (
    <>
      <p>
        New guilds are set up by hand for now. Ask on the{' '}
        <a href={SUPPORT_DISCORD_URL} target="_blank" rel="noopener noreferrer">
          support Discord<span className="visually-hidden"> (opens in a new tab)</span>
        </a>{' '}
        and we’ll get yours started.
      </p>
    </>
  );
}

// Only a site admin sees this. The switch governs everyone, site admins
// included, so a guild is never created by accident. Second guilds are not
// fully supported yet (the Multi-guild milestone), so it says so before anyone
// opens creation.
function SwitchCard({ isOpen }: { isOpen: boolean }) {
  const { announce } = useStatus();
  const set = useSetGuildCreationOpen();
  return (
    <SettingsGroup title={`Guild creation is ${isOpen ? 'open' : 'closed'}`}>
      <div className="front-next front-switch">
        <p className="text-muted">
          To create a guild, open this, create it, then close it again. Officer bio cards and BoE sales are still shared
          by every guild, so leave it closed until they are each guild's own.
        </p>
        {set.isError && (
          <p className="form-error" role="alert">
            That did not save: {set.error.message}
          </p>
        )}
        <button
          type="button"
          className="button"
          disabled={set.isPending}
          onClick={() =>
            set.mutate(
              { open: !isOpen },
              {
                onSuccess: () => announce('success', isOpen ? 'Guild creation is closed.' : 'Guild creation is open.')
              }
            )
          }
        >
          {isOpen ? 'Close guild creation' : 'Open guild creation'}
        </button>
      </div>
    </SettingsGroup>
  );
}

const NEXT = [
  ['Your guild and first team are made', 'You’re the team’s leader.'],
  ['Guild settings opens', 'Add more teams, and choose who helps run the guild.'],
  ['Invite your raiders', 'One link to post in your Discord. Nobody needs approving.']
] as const;

const EMPTY: NewGuild = { name: '', region: 'us', realm: '', teamName: '' };

function CreateForm() {
  const create = useCreateGuild();
  const [fields, setFields] = useState<NewGuild>(EMPTY);
  const navigate = useNavigate();
  const { announce } = useStatus();
  const set = (key: keyof NewGuild, value: string) => setFields((f) => ({ ...f, [key]: value }));
  const ready = fields.name.trim() && fields.realm.trim();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    create.mutate(
      { ...fields, name: fields.name.trim(), realm: fields.realm.trim(), teamName: fields.teamName.trim() },
      {
        // Setting up is the next job, so land on Guild settings (#1708).
        onSuccess: ({ guildKey, teamKey }) => {
          announce('success', 'Your guild is ready. Next, invite your raiders.', {
            label: 'Make an invite link',
            onSelect: () => navigate(`/g/${guildKey}/t/${teamKey}/officer/settings#invite-link`)
          });
          navigate(`/g/${guildKey}/settings`);
        }
      }
    );
  };

  return (
    <div className="front-create">
      <form className="front-form" onSubmit={onSubmit} noValidate>
        <SettingsGroup title="Your guild">
          <SettingRow title="Guild name">
            <input
              aria-label="Guild name"
              className="input set-wide"
              value={fields.name}
              onChange={(e) => set('name', e.target.value)}
            />
          </SettingRow>
          <SettingRow title="Region">
            <select
              aria-label="Region"
              className="select set-wide"
              value={fields.region}
              onChange={(e) => set('region', e.target.value)}
            >
              {REGIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow title="Home realm">
            <input
              aria-label="Home realm"
              className="input set-wide"
              value={fields.realm}
              onChange={(e) => set('realm', e.target.value)}
            />
          </SettingRow>
        </SettingsGroup>
        <SettingsGroup title="Your first team">
          <SettingRow
            title="Team name (optional)"
            hint="Only one team? Leave it blank and the team is named after your guild."
          >
            <input
              aria-label="Team name (optional)"
              className="input set-wide"
              value={fields.teamName}
              onChange={(e) => set('teamName', e.target.value)}
            />
          </SettingRow>
        </SettingsGroup>
        {create.isError && (
          <p className="form-error" role="alert">
            Could not create the guild: {create.error.message}
          </p>
        )}
        <button type="submit" className="button button-primary" disabled={!ready || create.isPending}>
          {create.isPending ? 'Creating…' : 'Create guild'}
        </button>
      </form>
      <SettingsGroup title="What happens next">
        <ol className="front-after">
          {NEXT.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong>
              <span className="text-muted">{text}</span>
            </li>
          ))}
        </ol>
      </SettingsGroup>
    </div>
  );
}
