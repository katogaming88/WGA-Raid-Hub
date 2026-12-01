import { useId, useState, type FormEvent } from 'react';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { easternToday, isoDateShort } from '../lib/dates';
import { current, useEndLeave, useMemberLeave, useSetLeave, type Leave } from './useLeave';
import './leave.css';

// The Leave part of the profile's Attendance card (#1860). The raider sets,
// changes or ends their own; someone who manages the team's attendance does
// the same for anyone. No approval: it starts when it is saved, and the
// officer channel is told.
export function LeaveSection({
  teamMemberId,
  name,
  own,
  canManage
}: {
  teamMemberId: number;
  name: string;
  own: boolean;
  canManage: boolean;
}) {
  const leave = useMemberLeave(teamMemberId);
  const canChange = own || canManage;
  return (
    <div className="leave-section">
      <h3 className="side-subtitle">Leave</h3>
      <DataState query={leave} label="leave">
        {(row) => <LeaveBody leave={current(row, easternToday())} {...{ teamMemberId, name, own, canChange }} />}
      </DataState>
    </div>
  );
}

function LeaveBody({
  leave,
  teamMemberId,
  name,
  own,
  canChange
}: {
  leave: Leave | null;
  teamMemberId: number;
  name: string;
  own: boolean;
  canChange: boolean;
}) {
  const { announce } = useStatus();
  const end = useEndLeave();
  const [editing, setEditing] = useState(false);
  const today = easternToday();

  if (!leave) {
    return (
      <>
        <p className="text-muted card-note">
          {own
            ? 'Away for a while? Set your leave and those raid nights fill in on their own. Officers are told.'
            : 'Not on leave.'}
        </p>
        {canChange && (
          <button type="button" className="button leave-button" onClick={() => setEditing(true)}>
            Set leave
          </button>
        )}
        {editing && <LeaveDialog {...{ teamMemberId, name, own }} leave={null} onClose={() => setEditing(false)} />}
      </>
    );
  }

  const started = leave.starts_on <= today;
  const endLeave = () =>
    end.mutate(teamMemberId, {
      onSuccess: () => announce('success', own ? 'Your leave is ended.' : `${name}'s leave is ended.`)
    });

  return (
    <>
      <p className="card-note">
        <strong className="leave-on">{started ? 'On Extended Leave' : 'Extended Leave'}</strong>{' '}
        {started ? 'since' : 'from'} <span className="num">{isoDateShort(leave.starts_on)}</span>
        {leave.ends_on ? (
          <>
            , until <span className="num">{isoDateShort(leave.ends_on)}</span>.
          </>
        ) : (
          ', no end date yet.'
        )}
      </p>
      <p className="text-muted card-note leave-reason">“{leave.reason}”</p>
      {own && (
        <p className="text-muted card-note">
          Raid nights in that range fill in as Extended Leave. Back early? End it and the next night counts as normal.
        </p>
      )}
      {canChange && (
        <span className="leave-actions">
          <button type="button" className="button" onClick={endLeave} disabled={end.isPending}>
            {started ? 'End leave now' : 'Cancel leave'}
          </button>
          <button type="button" className="button" onClick={() => setEditing(true)} disabled={end.isPending}>
            Change dates
          </button>
        </span>
      )}
      {end.isError && (
        <p className="form-error" role="alert">
          That did not go through: {end.error.message}
        </p>
      )}
      {editing && <LeaveDialog {...{ teamMemberId, name, own, leave }} onClose={() => setEditing(false)} />}
    </>
  );
}

function LeaveDialog({
  teamMemberId,
  name,
  own,
  leave,
  onClose
}: {
  teamMemberId: number;
  name: string;
  own: boolean;
  leave: Leave | null;
  onClose: () => void;
}) {
  const id = useId();
  const { announce } = useStatus();
  const save = useSetLeave();
  const [startsOn, setStartsOn] = useState(leave?.starts_on ?? easternToday());
  const [endsOn, setEndsOn] = useState(leave?.ends_on ?? '');
  const [reason, setReason] = useState(leave?.reason ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!startsOn) return setProblem('Say when the leave starts.');
    if (endsOn && endsOn < startsOn) return setProblem('The leave ends before it starts.');
    if (!reason.trim()) return setProblem(own ? 'Say why you are away.' : `Say why ${name} is away.`);
    setProblem(null);
    save.mutate(
      { teamMemberId, startsOn, endsOn: endsOn || null, reason: reason.trim() },
      {
        onSuccess: () => {
          announce('success', own ? 'Your leave is saved. Officers are told.' : `${name}'s leave is saved.`);
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title={own ? 'Set leave' : `Set leave for ${name}`} onClose={onClose} busy={save.isPending}>
      <form className="leave-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-from`}>
            From
          </label>
          <input
            id={`${id}-from`}
            className="input"
            type="date"
            required
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-until`}>
            Until (optional)
          </label>
          <input
            id={`${id}-until`}
            className="input"
            type="date"
            min={startsOn || undefined}
            value={endsOn}
            onChange={(e) => setEndsOn(e.target.value)}
            aria-describedby={`${id}-until-hint`}
          />
          <p id={`${id}-until-hint`} className="field-hint">
            Leave it empty if you don't know yet. It runs until it is ended.
          </p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-why`}>
            {own ? 'Why you are away' : `Why ${name} is away`}
          </label>
          <textarea
            id={`${id}-why`}
            className="textarea"
            rows={2}
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-describedby={`${id}-why-hint`}
          />
          <p id={`${id}-why-hint`} className="field-hint">
            For example: military deployment, surgery, a new baby, moving.
          </p>
        </div>
        <p className="field-hint">
          {own
            ? 'Officers are told in the officer channel. Raid nights in this range fill in as Extended Leave.'
            : `${name} sees it on their profile, and the officer channel is told.`}
        </p>
        {(problem || save.isError) && (
          <p className="form-error" role="alert">
            {problem ?? `That did not go through: ${save.error!.message}`}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={save.isPending}>
            Set leave
          </button>
        </div>
      </form>
    </Dialog>
  );
}
