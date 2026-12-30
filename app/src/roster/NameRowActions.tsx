import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { Dialog } from '../components/Dialog';
import { Menu, type MenuAction } from '../components/Menu';
import { useStatus } from '../components/Status';
import { useSession } from '../auth/session';
import { useOpenAltsPicker } from '../characters/AltsPicker';
import { useTouchScreen } from '../lib/device';
import { ROLE_LABELS, ROLE_ORDER } from './roster';
import { ClaimDialog } from './ClaimDialog';
import {
  ARCHIVE_REASONS,
  unnamedLabel,
  useArchiveTeamMember,
  useAssignName,
  useDeleteName,
  useRemoveNameClaim,
  useRenameName,
  useUnnamedMembers
} from './useNames';

// A roster row's actions (#1355), all behind one "..." menu (Kat, 2026-09-29):
// Claim on a bare row (anyone signed in), Edit/Remove claim/Archive Member
// once claimed, Edit/Assign/Delete Name while still bare, and Archive Member alone on
// a member's row with no Name. Everything but Claim is officer-only. No menu
// at all when nothing in it applies (a raider looking at an already-claimed
// row).
export function NameRowActions({
  teamId,
  officer,
  nameId,
  label,
  role,
  teamMemberId,
  canAdd = false,
  hasCharacter = false
}: {
  teamId: number;
  officer: boolean;
  // Null on a member's row that holds no Name.
  nameId: number | null;
  label: string;
  // The raid role guess a bare Name carries; meaningless once claimed.
  role?: string | null;
  teamMemberId: number | null;
  // The claimer's own name-only row: "+ Add" opens the Battle.net picker (#1464).
  canAdd?: boolean;
  // A character's row. An unclaimed Member carrying one can't be deleted
  // (Kat, 2026-12-12, #1485): the character comes off the roster first.
  hasCharacter?: boolean;
}) {
  const { user } = useSession();
  const { announce } = useStatus();
  const openPicker = useOpenAltsPicker();
  const touch = useTouchScreen();
  const [claiming, setClaiming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [assigning, setAssigning] = useState(false);
  // The roster table this row sits in, learned once when the row mounts: when
  // a write takes the row away, focus goes to the table instead of falling to
  // the page itself.
  const [region, setRegion] = useState<HTMLElement | null>(null);
  const wrapRef = useCallback((el: HTMLSpanElement | null) => {
    if (el) setRegion(el.closest<HTMLElement>('[role="region"]'));
  }, []);
  const refocus = () => {
    window.setTimeout(() => {
      if (region?.isConnected && document.activeElement === document.body) region.focus();
    }, 0);
  };
  const removeClaim = useRemoveNameClaim(teamId, refocus);
  const deleteName = useDeleteName(teamId, refocus);

  const menuActions: MenuAction[] = [];
  if (canAdd && openPicker && !touch) menuActions.push({ label: '+ Add', onSelect: openPicker });
  if (nameId !== null && teamMemberId === null && user) {
    menuActions.push({
      label: 'Claim',
      onSelect: () => setClaiming(true)
    });
  }
  if (officer && nameId !== null) {
    menuActions.push({ label: 'Edit', onSelect: () => setEditing(true) });
    // Someone who joined without a Name (#1355): an officer attaches this one.
    if (teamMemberId === null) menuActions.push({ label: 'Assign…', onSelect: () => setAssigning(true) });
    if (teamMemberId !== null) {
      menuActions.push({
        label: 'Remove claim',
        disabled: removeClaim.isPending,
        onSelect: () =>
          removeClaim.mutate(
            { nameId, label, teamMemberId },
            { onSuccess: () => announce('success', `${label} is unclaimed again.`) }
          )
      });
    }
  }
  // A character's row archives its Member from Player settings (#2199); this
  // menu keeps it only for a row with no gear to open: a Member with no
  // character, or a bare Name.
  if (officer && !hasCharacter && (teamMemberId !== null || nameId !== null)) {
    menuActions.push({
      label: teamMemberId !== null ? 'Archive Member' : 'Delete Member',
      onSelect: () => {
        // A failure from an earlier try is not this one's.
        deleteName.reset();
        setConfirmDelete(true);
      }
    });
  }

  if (menuActions.length === 0) return null;

  return (
    <span className="name-actions" ref={wrapRef}>
      <Menu label={`More actions for ${label}`} actions={menuActions} />
      {claiming && nameId !== null && (
        <ClaimDialog
          teamId={teamId}
          nameId={nameId}
          label={label}
          onClose={() => setClaiming(false)}
          onClaimed={refocus}
        />
      )}
      {removeClaim.isError && (
        <p className="form-error" role="alert">
          That did not save: {removeClaim.error.message}
        </p>
      )}
      {editing && nameId !== null && (
        <RenameDialog
          teamId={teamId}
          nameId={nameId}
          label={label}
          role={role ?? null}
          bare={teamMemberId === null}
          onClose={() => setEditing(false)}
          onRenamed={refocus}
        />
      )}
      {assigning && nameId !== null && (
        <AssignDialog
          teamId={teamId}
          nameId={nameId}
          label={label}
          onClose={() => setAssigning(false)}
          onAssigned={refocus}
        />
      )}
      {confirmDelete && teamMemberId !== null && (
        <ArchiveMemberDialog
          teamId={teamId}
          teamMemberId={teamMemberId}
          label={label}
          hasName={nameId !== null}
          onClose={() => setConfirmDelete(false)}
          onArchived={refocus}
        />
      )}
      {confirmDelete && teamMemberId === null && nameId !== null && (
        <DeleteNameDialog
          label={label}
          busy={deleteName.isPending}
          error={deleteName.error?.message ?? null}
          onCancel={() => setConfirmDelete(false)}
          onDelete={() =>
            deleteName.mutate(
              { nameId, label },
              {
                onSuccess: () => {
                  setConfirmDelete(false);
                  announce('success', `${label} removed.`);
                }
              }
            )
          }
        />
      )}
    </span>
  );
}

// Officer: attaches a bare Name to someone on the team who has none yet, picked
// from team_unnamed_members() by the names their sign-ins carry (#1355).
function AssignDialog({
  teamId,
  nameId,
  label,
  onClose,
  onAssigned
}: {
  teamId: number;
  nameId: number;
  label: string;
  onClose: () => void;
  onAssigned: () => void;
}) {
  const id = useId();
  const pool = useUnnamedMembers(teamId, true);
  const assign = useAssignName(teamId, onAssigned);
  const { announce } = useStatus();
  const [picked, setPicked] = useState<number | null>(null);
  const people = pool.data ?? [];

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (picked === null) return;
    assign.mutate(
      { nameId, label, teamMemberId: picked },
      {
        onSuccess: () => {
          announce('success', `${label} assigned.`);
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title={`Assign ${label}`} onClose={onClose} busy={assign.isPending}>
      <form onSubmit={onSubmit} noValidate>
        {pool.isPending && (
          <p className="text-muted" role="status">
            Reading who has joined…
          </p>
        )}
        {pool.isError && (
          <p className="form-error" role="alert">
            Could not read who has joined: {pool.error.message}
          </p>
        )}
        {pool.isSuccess && people.length === 0 && (
          <p className="text-muted">
            Everyone on the team already has a Member. People show up here after they join through the team’s invite
            link.
          </p>
        )}
        {people.length > 0 && (
          <fieldset className="field assign-options">
            <legend className="field-label">Joined, with no Member yet</legend>
            {people.map((m) => (
              <label key={m.team_member_id} className="assign-option">
                <input
                  type="radio"
                  name={`${id}-person`}
                  checked={picked === m.team_member_id}
                  onChange={() => setPicked(m.team_member_id)}
                />
                {unnamedLabel(m)}
              </label>
            ))}
          </fieldset>
        )}
        {assign.isError && (
          <p className="form-error" role="alert">
            That did not save: {assign.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={assign.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={assign.isPending || picked === null}>
            {assign.isPending ? 'Saving…' : 'Assign'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteNameDialog({
  label,
  busy,
  error,
  onCancel,
  onDelete
}: {
  label: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog title={`Delete ${label}?`} onClose={onCancel} busy={busy}>
      <p className="text-muted">This deletes the unclaimed Member "{label}". This cannot be undone from here.</p>
      {error && (
        <p className="form-error" role="alert">
          That did not save: {error}
        </p>
      )}
      <div className="dialog-actions">
        <span className="grow" />
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="button" disabled={busy} onClick={onDelete}>
          {busy ? 'Saving…' : 'Delete Member'}
        </button>
      </div>
    </Dialog>
  );
}

// Someone left. Shared with Player settings (#2199). Takes a reason and a detail, the same two archive_player()
// takes on the Roster tab (js/tabs/tab-roster.js) -- this ends the whole
// membership and their active characters instead of one character, but
// officers already know this vocabulary from removing a character there.
export function ArchiveMemberDialog({
  teamId,
  teamMemberId,
  label,
  hasName,
  onClose,
  onArchived
}: {
  teamId: number;
  teamMemberId: number;
  label: string;
  // A member's row with no Name has none to keep.
  hasName: boolean;
  onClose: () => void;
  // Runs once the archive is done, even if this row has gone by then.
  onArchived: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  // Pre-set to Yes, so a normal removal takes no extra clicks (#1500).
  const [welcomeBack, setWelcomeBack] = useState(true);
  const [whyNot, setWhyNot] = useState('');
  const { announce } = useStatus();
  // The message is sent from here, not the submit's own success, because the
  // page that opened this dialog may be gone by then (#2199).
  const archiveMember = useArchiveTeamMember(teamId, () => {
    announce('success', `${label} archived.`);
    onArchived();
  });
  const selectRef = useRef<HTMLSelectElement>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = detail.trim();
    if (!reason || !trimmed || (!welcomeBack && !whyNot.trim())) return;
    archiveMember.mutate(
      { teamMemberId, reason, detail: trimmed, welcomeBack, whyNot: whyNot.trim() },
      {
        onSuccess: onClose
      }
    );
  };

  return (
    <Dialog title={`Archive ${label}?`} onClose={onClose} busy={archiveMember.isPending} initialFocus={selectRef}>
      <p className="text-muted">
        Takes {label} and their characters off the roster. Their {hasName && 'name, '}loot, attendance and history stay,
        with their name on it, so nothing shows as Unknown. You can re-add them later from the Archived tab. This is not
        a delete.
      </p>
      {/* An officer can't read who is on other teams, so this can't be only for
          someone whose last team this is (#2367). */}
      <p className="text-muted">
        If this is their only team in the guild, they lose its members-only pages and can’t sign up for a season.
        Someone changing teams should be on the new team first.
      </p>
      <form onSubmit={onSubmit} noValidate className="archive-reason-form">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-reason`}>
            Reason
          </label>
          <select
            id={`${id}-reason`}
            ref={selectRef}
            className="input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="">Reason…</option>
            {ARCHIVE_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-detail`}>
            Detail
          </label>
          <input
            id={`${id}-detail`}
            className="input"
            type="text"
            placeholder="Details…"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
          />
        </div>
        <fieldset className="field welcome-back-field">
          <legend className="field-label">Welcome back?</legend>
          <label>
            <input type="radio" name={`${id}-welcome`} checked={welcomeBack} onChange={() => setWelcomeBack(true)} />{' '}
            Yes
          </label>
          <label>
            <input type="radio" name={`${id}-welcome`} checked={!welcomeBack} onChange={() => setWelcomeBack(false)} />{' '}
            No
          </label>
        </fieldset>
        {!welcomeBack && (
          <div className="field">
            <label className="field-label" htmlFor={`${id}-why-not`}>
              Why not?
            </label>
            <textarea
              id={`${id}-why-not`}
              className="input"
              rows={2}
              maxLength={1000}
              required
              value={whyNot}
              onChange={(e) => setWhyNot(e.target.value)}
            />
            <p className="text-dim">
              Officers on every team see this. Re-add stays off until a guild Owner or Admin changes it.
            </p>
          </div>
        )}
        {archiveMember.isError && (
          <p className="form-error" role="alert">
            That did not save: {archiveMember.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={archiveMember.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            className="button"
            disabled={archiveMember.isPending || !reason || !detail.trim() || (!welcomeBack && !whyNot.trim())}
          >
            {archiveMember.isPending ? 'Saving…' : 'Archive Member'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function RenameDialog({
  teamId,
  nameId,
  label,
  role,
  bare,
  onClose,
  onRenamed
}: {
  teamId: number;
  nameId: number;
  label: string;
  role: string | null;
  // Role only means anything while the Name has no claimed membership --
  // once claimed, a character's own class_spec_id decides it instead.
  bare: boolean;
  onClose: () => void;
  // Runs once the rename is done, even if a new role moved the row by then.
  onRenamed: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(label);
  const [roleValue, setRoleValue] = useState(role ?? '');
  const rename = useRenameName(teamId, onRenamed);
  const { announce } = useStatus();
  const inputRef = useRef<HTMLInputElement>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    rename.mutate(
      { nameId, label: trimmed, previousLabel: label, ...(bare ? { role: roleValue || null } : {}) },
      {
        onSuccess: () => {
          announce('success', 'Member updated.');
          onClose();
        }
      }
    );
  };

  return (
    <Dialog title="Edit Member" onClose={onClose} busy={rename.isPending} initialFocus={inputRef}>
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-label`}>
            Name
          </label>
          <input
            id={`${id}-label`}
            ref={inputRef}
            className="input"
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        {bare && (
          <div className="field">
            <label className="field-label" htmlFor={`${id}-role`}>
              Role (optional, until they have a character)
            </label>
            <select
              id={`${id}-role`}
              className="input"
              value={roleValue}
              onChange={(e) => setRoleValue(e.target.value)}
            >
              <option value="">Not sure yet</option>
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        )}
        {rename.isError && (
          <p className="form-error" role="alert">
            That did not save: {rename.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={rename.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={rename.isPending}>
            {rename.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
