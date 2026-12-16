import { useState, type FormEvent } from 'react';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { useTeam } from '../data/address';
import { useHashTarget } from '../lib/useHashTarget';
import { formatInstantDate, localTimeZoneNote } from '../lib/dates';
import { useInviteLink, useResetInviteLink, useRevokeInviteLink, type InviteLink } from './useInviteLink';
import { SettingRow } from '../settings/SettingRows';
import './invite-link.css';

// The officer invite-link panel (#1264 step 2): copy the team's link, set how
// long it lasts, or reset it. The /join/<code> page it points to is a later
// PR -- resetting works today even though nothing resolves the link yet.

// No "no expiry" option (Kat, 2026-09-22): every link has to run out eventually.
const DURATIONS = [
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 }
] as const;

function joinUrl(code: string): string {
  return `${window.location.origin}/join/${code}`;
}

function expiryLabel(expiresAt: string | null): string {
  if (!expiresAt) return 'No expiry';
  const date = new Date(expiresAt);
  const formatted = formatInstantDate(date);
  if (date.getTime() >= Date.now()) return `Expires ${formatted}`;
  return `Expired ${formatted}. Removed on ${formatInstantDate(removalDate(date))} unless you reset it`;
}

// #2050: the daily job (09:30 UTC, remove-expired-invite-links) removes a link
// on its first run after the link is 14 days past its expiry.
export function removalDate(expiresAt: Date): Date {
  const due = new Date(expiresAt.getTime() + 14 * 24 * 60 * 60 * 1000);
  const run = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate(), 9, 30));
  if (run.getTime() <= due.getTime()) run.setUTCDate(run.getUTCDate() + 1);
  return run;
}

// A row of Settings > General (#1735, #1769), for whoever can edit the roster.
export function InviteLinkRow() {
  const team = useTeam();
  const link = useInviteLink(team.id);
  const ref = useHashTarget<HTMLDivElement>('invite-link');

  return (
    <SettingRow
      id="invite-link"
      rowRef={ref}
      title="Invite link"
      hint={`Anyone who opens it joins ${team.name}, no approval needed. Resetting it stops the old one working right away.`}
    >
      <DataState query={link} label="the invite link">
        {(current) => <InviteLinkControls teamId={team.id} teamName={team.name} current={current} />}
      </DataState>
    </SettingRow>
  );
}

function InviteLinkControls({
  teamId,
  teamName,
  current
}: {
  teamId: number;
  teamName: string;
  current: InviteLink | null;
}) {
  const { announce } = useStatus();
  const [days, setDays] = useState<number>(30);
  const [copied, setCopied] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const reset = useResetInviteLink(teamId);
  const revoke = useRevokeInviteLink(teamId);

  const onCopy = async () => {
    if (!current) return;
    await navigator.clipboard.writeText(joinUrl(current.code));
    setCopied(true);
    announce('success', 'Copied the invite link.');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    reset.mutate(
      { expiresAt },
      {
        onSuccess: () => {
          setCopied(false);
          announce('success', current ? 'Invite link reset. The old one no longer works.' : 'Invite link generated.');
        }
      }
    );
  };

  return (
    <div className="set-choices invite-link">
      {current ? (
        <>
          <div className="invite-link-row">
            <input
              aria-label="Current link"
              className="input set-wide"
              type="text"
              readOnly
              value={joinUrl(current.code)}
            />
            <button type="button" className="button" onClick={onCopy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-muted">
            {expiryLabel(current.expiresAt)}. {localTimeZoneNote()}
          </p>
        </>
      ) : (
        <p className="text-muted">{teamName} has no invite link yet.</p>
      )}
      {confirmRemove && current && (
        <Dialog title="Remove the invite link?" onClose={() => setConfirmRemove(false)} busy={revoke.isPending}>
          <p className="text-muted">
            Nobody will be able to join {teamName} from this link once it's removed. You can generate a new one any
            time.
          </p>
          {revoke.isError && (
            <p className="form-error" role="alert">
              That did not save: {revoke.error.message}
            </p>
          )}
          <div className="dialog-actions">
            <span className="grow" />
            <button
              type="button"
              className="button"
              onClick={() => setConfirmRemove(false)}
              disabled={revoke.isPending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button invite-link-remove-confirm"
              disabled={revoke.isPending}
              onClick={() =>
                revoke.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmRemove(false);
                    setCopied(false);
                    announce('success', 'Invite link removed.');
                  }
                })
              }
            >
              {revoke.isPending ? 'Removing…' : 'Remove link'}
            </button>
          </div>
        </Dialog>
      )}

      <form onSubmit={onSubmit} noValidate className="invite-link-row">
        <label className="set-pair">
          <span className="text-muted">
            {current ? 'Reset with a new link that lasts' : 'Generate a link that lasts'}
          </span>
          <select className="select" value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            {DURATIONS.map((d) => (
              <option key={d.label} value={d.days}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={current ? 'button' : 'button button-primary'} disabled={reset.isPending}>
          {reset.isPending ? 'Saving…' : current ? 'Reset link' : 'Generate link'}
        </button>
        {current && (
          <button type="button" className="link-button" onClick={() => setConfirmRemove(true)}>
            Remove link
          </button>
        )}
      </form>
      {reset.isError && (
        <p className="form-error" role="alert">
          That did not save: {reset.error.message}
        </p>
      )}
    </div>
  );
}
