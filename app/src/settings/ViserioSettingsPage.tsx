import { useId, useState, type FormEvent } from 'react';
import { useTeam } from '../data/address';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { timeAgoLabel } from '../profile/profile';
import {
  useConnectViserio,
  useDisconnectViserio,
  useMatchViserio,
  useSetLineupSetups,
  useViserioRoster,
  useViserioSettings,
  type LineupSetups,
  type ViserioMember,
  type ViserioSettings
} from './useViserioSettings';
import { Icon } from '../components/Icon';
import { SettingRow, SettingsGroup, SettingsGroups } from './SettingRows';
import './settings.css';

type Connected = Extract<ViserioSettings, { connected: true }>;

const HOW: Record<NonNullable<ViserioMember['matched_by']>, string> = {
  character: 'Same character',
  officer: 'Picked by an officer',
  added: 'Added from here'
};

// Settings › Viserio (#1514): the team's Viserio key, and who each Member is
// in Viserio. Sending is one way: the roster here goes to Viserio, nothing
// comes back. Each dialog saves on its own, so the page has no Save bar.
export function ViserioSettingsPage() {
  const team = useTeam();
  const settings = useViserioSettings(team.id);
  return (
    <section className="page settings-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Viserio settings</h1>
      </div>
      <p className="text-muted">
        Keeps this team’s roster in Viserio the same as here. A roster change goes to Viserio within a minute. Nothing
        comes back from Viserio, so keep the roster up to date here.
      </p>
      <DataState query={settings} label="your Viserio settings">
        {(saved) =>
          saved.connected ? (
            <SettingsGroups>
              <ConnectionCard teamId={team.id} saved={saved} />
              <LineupsCard teamId={team.id} saved={saved.lineup_setups} />
              <MembersCard teamId={team.id} members={saved.members} />
            </SettingsGroups>
          ) : (
            <SettingsGroup title="Add your Viserio key">
              <div className="set-form">
                <p className="text-muted">
                  In Viserio, open your group’s settings, turn on API sharing and make a key. Paste it here. The roster
                  is sent as soon as it’s saved.
                </p>
                <KeyForm teamId={team.id} />
              </div>
            </SettingsGroup>
          )
        }
      </DataState>
    </section>
  );
}

function KeyForm({ teamId, onDone }: { teamId: number; onDone?: () => void }) {
  const id = useId();
  const { announce } = useStatus();
  const [key, setKey] = useState('');
  const connect = useConnectViserio(teamId);
  const onSave = (e: FormEvent) => {
    e.preventDefault();
    connect.mutate(key.trim(), {
      onSuccess: (answer) => {
        setKey('');
        const saved = `Saved. Connected to ${answer.groupName ?? 'Viserio'}.`;
        announce(answer.error ? 'error' : 'success', answer.error ? `${saved} ${answer.error}` : saved);
        onDone?.();
      },
      onError: (error) => announce('error', errorMessage(error))
    });
  };
  return (
    <form onSubmit={onSave}>
      <div className="field">
        <label className="field-label" htmlFor={id}>
          Viserio API key
        </label>
        <input
          id={id}
          className="input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
        <p className="field-hint">Once saved, only its last four characters show here.</p>
      </div>
      <div className="dialog-actions">
        {onDone && (
          <button type="button" className="button" onClick={onDone} disabled={connect.isPending}>
            Cancel
          </button>
        )}
        <button type="submit" className="button button-primary" disabled={!key.trim() || connect.isPending}>
          {connect.isPending ? 'Checking with Viserio…' : 'Save key'}
        </button>
      </div>
    </form>
  );
}

function ConnectionCard({ teamId, saved }: { teamId: number; saved: Connected }) {
  const [open, setOpen] = useState<'replace' | 'remove' | null>(null);
  return (
    <SettingsGroup title="Connection">
      <dl className="loot-rows">
        <div className="loot-row">
          <dt>Viserio group</dt>
          <dd>
            <strong>{saved.group_name}</strong>
          </dd>
        </div>
        <div className="loot-row">
          <dt>Key</dt>
          <dd>Ends in {saved.key_hint}</dd>
        </div>
        <div className="loot-row">
          <dt>Last sent</dt>
          <dd>{saved.last_sent_at ? timeAgoLabel(saved.last_sent_at) : 'Not yet'}</dd>
        </div>
        {saved.waiting > 0 && (
          <div className="loot-row">
            <dt>Waiting</dt>
            <dd>{saved.waiting === 1 ? '1 Member' : `${saved.waiting} Members`} to send in the next minute</dd>
          </div>
        )}
        {saved.last_error && (
          <div className="loot-row">
            <dt>Problem</dt>
            <dd className="discord-problem">
              {saved.last_error}
              {saved.last_error_at && <span className="text-muted"> ({timeAgoLabel(saved.last_error_at)})</span>}
            </dd>
          </div>
        )}
      </dl>
      <div className="set-form discord-raid-posts">
        <button type="button" className="button" onClick={() => setOpen('replace')}>
          Replace key
        </button>
        <button type="button" className="button" onClick={() => setOpen('remove')}>
          Remove key
        </button>
        <p className="text-muted">Removing the key stops sending. Viserio’s roster stays as it is.</p>
      </div>
      {open === 'replace' && (
        <Dialog title="Replace key" onClose={() => setOpen(null)}>
          <p>A key for a different Viserio group starts the matches over and sends the whole roster there.</p>
          <KeyForm teamId={teamId} onDone={() => setOpen(null)} />
        </Dialog>
      )}
      {open === 'remove' && <RemoveDialog teamId={teamId} onClose={() => setOpen(null)} />}
    </SettingsGroup>
  );
}

const SETUPS: Array<{ value: LineupSetups; name: string; hint: string }> = [
  {
    value: 'night',
    name: 'One setup per raid night',
    hint: 'Named like “Tue Dec 15 Heroic”. For teams that make a new week plan in Viserio every week.'
  },
  {
    value: 'difficulty',
    name: 'One setup per difficulty',
    hint: '“WGA Raid Hub Heroic” and “WGA Raid Hub Mythic”, overwritten by each send. For teams that keep one plan.'
  }
];

// Where Send to Viserio on Boss Lineup puts a night's lineup (#1514 part 3).
// Saves as soon as it's picked.
function LineupsCard({ teamId, saved }: { teamId: number; saved: LineupSetups }) {
  const { announce } = useStatus();
  const save = useSetLineupSetups(teamId);
  return (
    <SettingsGroup title="Lineups">
      <SettingRow
        title="Each send goes to"
        hint="Send to Viserio on Boss Lineup puts the night’s saved lineup into the newest week plan you’ve published in Viserio. Your own setups there are never changed."
      >
        <div className="set-choices">
          {SETUPS.map((c) => (
            // eslint-disable-next-line jsx-a11y/label-has-associated-control -- the text is c.name below; the rule can't see through a prop
            <label key={c.value} className="set-choice">
              <input
                type="radio"
                name="viserio-lineup-setups"
                value={c.value}
                checked={(save.isPending ? save.variables : saved) === c.value}
                disabled={save.isPending}
                onChange={() =>
                  save.mutate(c.value, {
                    onSuccess: () => announce('success', 'Saved!'),
                    onError: (error) => announce('error', errorMessage(error))
                  })
                }
              />
              <span>
                <strong>{c.name}</strong> <span className="text-muted">{c.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </SettingRow>
    </SettingsGroup>
  );
}

function RemoveDialog({ teamId, onClose }: { teamId: number; onClose: () => void }) {
  const { announce } = useStatus();
  const remove = useDisconnectViserio(teamId);
  const onRemove = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        announce('success', 'Key removed.');
        onClose();
      },
      onError: (error) => announce('error', errorMessage(error))
    });
  return (
    <Dialog title="Remove key" onClose={onClose} busy={remove.isPending}>
      <p>
        Nothing more is sent to Viserio, and the matches below are forgotten. Viserio’s roster stays as it is. You can
        add a key again any time.
      </p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose} disabled={remove.isPending}>
          Cancel
        </button>
        <button type="button" className="button button-danger" onClick={onRemove} disabled={remove.isPending}>
          {remove.isPending ? 'Removing…' : 'Remove key'}
        </button>
      </div>
    </Dialog>
  );
}

function MembersCard({ teamId, members }: { teamId: number; members: ViserioMember[] }) {
  const [open, setOpen] = useState<ViserioMember | null>(null);
  return (
    <SettingsGroup title="Members">
      <p className="text-muted set-note">
        Who each Member is in Viserio. A Member with no match is added to Viserio on the next send. Choose one to pick
        their Viserio member yourself.
      </p>
      <ul className="discord-rows">
        {members.map((m) => (
          <li key={m.team_member_id}>
            <button type="button" className="discord-row" onClick={() => setOpen(m)}>
              <span className="discord-row-main">
                <span className="discord-row-title">{m.name}</span>
              </span>
              <span className="discord-row-side">
                {m.viserio_name ? (
                  <>
                    <span>{m.viserio_name}</span>
                    {m.matched_by && <span className="text-muted">{HOW[m.matched_by]}</span>}
                  </>
                ) : (
                  <span className="text-muted">Not matched yet</span>
                )}
              </span>
              <Icon name="chevronRight" />
            </button>
          </li>
        ))}
      </ul>
      {open && <MatchDialog teamId={teamId} member={open} onClose={() => setOpen(null)} />}
    </SettingsGroup>
  );
}

// Viserio's roster is read when the dialog opens, for the pick only.
function MatchDialog({ teamId, member, onClose }: { teamId: number; member: ViserioMember; onClose: () => void }) {
  const id = useId();
  const { announce } = useStatus();
  const roster = useViserioRoster(teamId, true);
  const match = useMatchViserio(teamId);
  const [picked, setPicked] = useState(member.viserio_member_id ?? '');
  const onSave = () =>
    match.mutate(
      { teamMemberId: member.team_member_id, viserioMemberId: picked },
      {
        onSuccess: (answer) => {
          announce(answer.error ? 'error' : 'success', answer.error ? `Saved. ${answer.error}` : 'Saved and sent.');
          onClose();
        },
        onError: (error) => announce('error', errorMessage(error))
      }
    );
  return (
    <Dialog title={`${member.name} in Viserio`} onClose={onClose} busy={match.isPending}>
      <DataState query={roster} label="Viserio’s roster">
        {(list) => (
          <>
            <div className="field">
              <label className="field-label" htmlFor={id}>
                Viserio member
              </label>
              <select id={id} className="select" value={picked} onChange={(e) => setPicked(e.target.value)}>
                {!picked && <option value="">Pick one</option>}
                {list.map((v) => (
                  <option key={v.memberId} value={v.memberId}>
                    {v.characters.length > 0 ? `${v.displayName} (${v.characters.join(', ')})` : v.displayName}
                  </option>
                ))}
              </select>
              {member.matched_by === 'added' && (
                <p className="field-hint">
                  {member.name} wasn’t found in Viserio, so the Raid Hub added them. If they were already there under
                  another character, pick that person here and the extra entry is deleted from Viserio.
                </p>
              )}
              <p className="field-hint">
                If another Member is already matched to the person you pick, the Raid Hub finds that Member a new match.
              </p>
            </div>
            <div className="dialog-actions">
              <button type="button" className="button" onClick={onClose} disabled={match.isPending}>
                Cancel
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={onSave}
                disabled={!picked || picked === member.viserio_member_id || match.isPending}
              >
                {match.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </>
        )}
      </DataState>
    </Dialog>
  );
}
