import { useId, useState, type FormEvent } from 'react';
import { useSession } from '../auth/session';
import { useStatus } from '../components/Status';
import { SettingsGroup } from '../settings/SettingRows';
import '../settings/settings.css';
import { CLAIM_WARNING } from './ClaimDialog';
import { useCreateOwnName } from './useNames';

// Someone on the team who holds no Member makes their own, claimed by them
// (#1355): on the Roster page as its own section, and inside the invite link's
// "Which Member is you?" step as a bare form.
export function OwnNameForm({
  teamId,
  card = true,
  label: heading = 'Add yourself to the roster',
  focusOnOpen = false,
  removed = null
}: {
  teamId: number;
  card?: boolean;
  label?: string;
  // For the form a button opened.
  focusOnOpen?: boolean;
  // The Member an officer took their claim off (#2346).
  removed?: string | null;
}) {
  const id = useId();
  const { user } = useSession();
  // Starts from what the guild knows them by; the placeholder name is not one.
  const [label, setLabel] = useState(user && user.name !== 'Signed in' ? user.name : '');
  const create = useCreateOwnName(teamId);
  const { announce } = useStatus();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    create.mutate({ label: trimmed }, { onSuccess: () => announce('success', `${trimmed} is your Member now.`) });
  };

  const form = (
    <>
      <form onSubmit={onSubmit} noValidate className="create-name-form">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-label`}>
            {card ? 'Your name' : heading}
          </label>
          <input
            id={`${id}-label`}
            className="input"
            type="text"
            // create_own_name() refuses more.
            maxLength={40}
            // The button that opened this is gone, so focus would be lost.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={focusOnOpen}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className={card ? 'button' : 'button button-primary'}
          disabled={create.isPending || !label.trim()}
        >
          {create.isPending ? 'Saving…' : 'Add me to the roster'}
        </button>
      </form>
      {create.isError && (
        <p className="form-error" role="alert">
          That did not save: {create.error.message}
        </p>
      )}
    </>
  );

  if (!card) return form;
  return (
    <SettingsGroup title="You don’t have a Member yet">
      <div className="own-name">
        {removed && <p>An officer removed your claim on {removed}. Claim the right one below.</p>}
        <p>
          <strong>Don’t see your name in the list below? Add yourself here.</strong>
        </p>
        {form}
        <p className="text-muted">See your name? Press Claim under it. {CLAIM_WARNING}</p>
      </div>
    </SettingsGroup>
  );
}
