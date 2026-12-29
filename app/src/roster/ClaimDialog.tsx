import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { useClaimName } from './useNames';

// What someone reads before they claim, on the Roster and the invite link.
export const CLAIM_WARNING =
  'Only claim a name if it’s yours. Claiming someone else’s takes their spot and their character.';

// Asked before every claim (#2347): someone whose name wasn't listed took
// another one, thinking any would do.
export function ClaimDialog({
  teamId,
  nameId,
  label,
  onClose,
  onClaimed
}: {
  teamId: number;
  nameId: number;
  label: string;
  onClose: () => void;
  onClaimed?: () => void;
}) {
  const { announce } = useStatus();
  // On the hook, not the click: the refreshed page can take this row, and the
  // dialog with it, away before the click's own callback would run.
  const claim = useClaimName(teamId, () => {
    announce('success', `Claimed ${label}.`);
    onClose();
    onClaimed?.();
  });
  return (
    <Dialog title={`Are you ${label}?`} onClose={onClose} busy={claim.isPending}>
      <p>Only say yes if this is you. You’ll get {label}’s spot, with any character, loot and attendance on it.</p>
      <p>If your name wasn’t on the list, go back and add yourself.</p>
      {claim.isError && (
        <p className="form-error" role="alert">
          That did not save: {claim.error.message}
        </p>
      )}
      <div className="dialog-actions">
        <span className="grow" />
        <button type="button" className="button" onClick={onClose} disabled={claim.isPending}>
          No, go back
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={claim.isPending}
          onClick={() => claim.mutate({ nameId })}
        >
          {claim.isPending ? 'Claiming…' : `Yes, I’m ${label}`}
        </button>
      </div>
    </Dialog>
  );
}
