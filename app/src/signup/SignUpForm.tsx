import { useId, useState } from 'react';
import { SettingsGroup } from '../settings/SettingRows';
import '../settings/settings.css';
import type { Character } from '../auth/access';
import { useOpenAltsPicker } from '../characters/AltsPicker';
import { CharacterIcon } from '../characters/CharacterIcon';
import { nameRealmKey, type SavedCharacter } from '../characters/characters';
import { useClassSpecs } from '../characters/useMainSwaps';
import '../characters/characters.css';
import { useTouchScreen } from '../lib/device';
import {
  backupRolesFor,
  CHANGE_UNTIL_CLOSE,
  readingLabel,
  readPick,
  type ClassmateRow,
  type SignupFields
} from './signup';
import { useDeclareSignup } from './useSignup';
import { CLASS_SPECS, specRole } from './wowData';

const EMPTY: SignupFields = {
  characterId: null,
  className: '',
  mainSpec: '',
  offSpecs: [],
  notes: '',
  backupTank: false,
  backupHealer: false
};

export type FormEdit = { signupId: number; fields: SignupFields };

type Setter = <K extends keyof SignupFields>(key: K, value: SignupFields[K]) => void;

const classColorVar = (className: string) =>
  `var(--class-${className.toLowerCase().replace(/\s+/g, '-')}, var(--text))`;

const nameRealmOf = (c: SavedCharacter) => `${c.name}-${c.realm}`;

// The Sign Up form (#1102), one page since #1466 (Kat: nothing is typed by
// hand any more, so steps only slowed it down). The character is picked from
// the person's saved characters, the ones Battle.net confirmed are theirs, so
// there is no class to choose -- Blizzard already knows it. What the pick
// means (same main, a new one, a first one) shows beside Submit as they pick,
// and the database decides it the same way. Signing up again or editing goes
// through the same form and replaces the signup. Rules live in ./signup.ts and
// ./wowData.ts, tested apart from this render.
export function SignUpForm({
  teamId,
  season,
  seasonName,
  edit,
  saved,
  rosterCharacters,
  classmates,
  onDone,
  onSubmitted
}: {
  teamId: number;
  season: string;
  seasonName: string;
  edit: FormEdit | null;
  saved: SavedCharacter[];
  // Their characters on this team's roster now, for what a pick means.
  rosterCharacters: Character[];
  classmates: ClassmateRow[];
  onDone: () => void;
  // Called on a successful submit, so the page keeps this form (and its
  // confirmation) up while the new signup loads back, until Done.
  onSubmitted: () => void;
}) {
  const [fields, setFields] = useState<SignupFields>(edit?.fields ?? EMPTY);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const declare = useDeclareSignup(teamId, season);
  const specs = useClassSpecs();
  const id = useId();

  const set: Setter = (key, value) => setFields((f) => ({ ...f, [key]: value }));
  const picked = saved.find((c) => c.id === fields.characterId) ?? null;
  const reading = picked ? readPick(nameRealmOf(picked), rosterCharacters) : null;

  if (done && picked) {
    return (
      <div className="signup-confirm">
        <p className="signup-confirm-check" aria-hidden="true">
          &#10003;
        </p>
        <h2>You’re signed up</h2>
        <p className="text-muted">
          You are now signed up for {seasonName} as{' '}
          <strong>
            {nameRealmOf(picked)} ({fields.mainSpec} {fields.className})
          </strong>
          . {CHANGE_UNTIL_CLOSE}
        </p>
        <button type="button" className="button button-primary" onClick={onDone}>
          Done
        </button>
      </div>
    );
  }

  const onSubmit = () => {
    setError('');
    if (!picked) return setError('Please pick the character you’re signing up with.');
    const classSpecs = CLASS_SPECS[fields.className];
    if (!classSpecs)
      return setError(`We don’t know ${picked.name}’s class yet. Import your characters again, then pick it.`);
    if (!fields.mainSpec) return setError('Please select your main spec.');
    const classSpecId = specs.data?.find((s) => s.class === fields.className && s.spec === fields.mainSpec)?.id;
    if (!classSpecId) return setError('The spec list did not load. Reload the page and try again.');
    // A tick left on from a spec that hid it is not sent.
    const backups = backupRolesFor(fields.className, fields.mainSpec);
    declare.mutate(
      {
        characterId: picked.id,
        classSpecId,
        offSpecs: fields.offSpecs.join(', '),
        note: fields.notes,
        backupTank: fields.backupTank && backups.includes('Tank'),
        backupHealer: fields.backupHealer && backups.includes('Heal')
      },
      {
        onSuccess: () => {
          onSubmitted();
          setDone(true);
        },
        onError: (e) => setError(e.message || 'Submission failed. Please try again or contact an officer on Discord.')
      }
    );
  };

  return (
    <>
      <p className="text-muted signup-season">
        <strong>{seasonName}.</strong> {CHANGE_UNTIL_CLOSE}
      </p>
      <div className="signup-grid">
        <SettingsGroup title="Which character will you main?">
          <CharacterList saved={saved} rosterCharacters={rosterCharacters} fields={fields} set={set} />
        </SettingsGroup>
        <div className="signup-side">
          <SettingsGroup title="Your signup">
            {picked ? (
              <div className="signup-picked">
                <CharacterIcon className={picked.class_name} spec={fields.mainSpec || picked.spec_name} size={40} />
                <div>
                  <p className="signup-picked-name" style={{ color: classColorVar(fields.className) }}>
                    {picked.name}
                  </p>
                  {CLASS_SPECS[fields.className] && <Classmates className={fields.className} classmates={classmates} />}
                </div>
              </div>
            ) : (
              <p className="text-muted set-note">Pick a character to sign up with.</p>
            )}
            {picked && CLASS_SPECS[fields.className] && (
              <SpecFields fields={fields} set={set} classmates={classmates} id={id} />
            )}
            {saved.length > 0 && (
              <div className="field signup-part">
                <label className="field-label" htmlFor={`${id}-notes`}>
                  Anything else officers should know? <span className="text-muted">(optional)</span>
                </label>
                <textarea
                  id={`${id}-notes`}
                  className="input"
                  rows={3}
                  placeholder="e.g. applying as a trial, recently changed mains, availability caveats…"
                  value={fields.notes}
                  onChange={(e) => set('notes', e.target.value)}
                />
              </div>
            )}
            <div className="signup-part signup-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={onSubmit}
                disabled={declare.isPending || saved.length === 0}
              >
                {declare.isPending ? 'Submitting…' : edit ? 'Save changes' : 'Sign up'}
              </button>
              {picked && reading && (
                <p className={`signup-reading signup-reading-${reading.kind}`} role="status">
                  <strong>{picked.name}</strong>: {readingLabel(reading)}
                </p>
              )}
              {error && (
                <p className="signup-error form-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </SettingsGroup>
        </div>
      </div>
    </>
  );
}

// Their saved characters, roster characters first, then by item level: the
// list the import fills. With none saved it offers the import instead, which
// needs a computer the first time (Kat, 2026-10-24); after that the form
// works on a phone.
function CharacterList({
  saved,
  rosterCharacters,
  fields,
  set
}: {
  saved: SavedCharacter[];
  rosterCharacters: Character[];
  fields: SignupFields;
  set: Setter;
}) {
  const openPicker = useOpenAltsPicker();
  const touch = useTouchScreen();
  const onRoster = new Set(rosterCharacters.map((c) => nameRealmKey(c.nameRealm)));
  const isOnRoster = (c: SavedCharacter) => onRoster.has(nameRealmKey(nameRealmOf(c)));
  const rows = [...saved].sort(
    (a, b) =>
      Number(isOnRoster(b)) - Number(isOnRoster(a)) ||
      (b.item_level ?? 0) - (a.item_level ?? 0) ||
      a.name.localeCompare(b.name)
  );
  const importButton =
    openPicker && !touch ? (
      <button type="button" className="button" onClick={openPicker}>
        {rows.length ? 'Import your characters again' : 'Import your characters'}
      </button>
    ) : (
      <p className="text-muted">Importing characters works on a computer.</p>
    );

  if (rows.length === 0) {
    return (
      <div className="signup-bnet-picker">
        <p className="text-muted">
          You have no characters saved yet. Import them from Battle.net, then pick the one you’ll main next season.
        </p>
        {importButton}
      </div>
    );
  }

  return (
    <>
      <div className="signup-bnet-list" role="radiogroup" aria-label="Your characters">
        {rows.map((character) => {
          const pickedHere = fields.characterId === character.id;
          return (
            <button
              key={character.id}
              type="button"
              role="radio"
              aria-checked={pickedHere}
              className="signup-bnet-row"
              onClick={() => {
                const classSpecs = character.class_name ? CLASS_SPECS[character.class_name]?.specs : undefined;
                set('characterId', character.id);
                set('className', classSpecs ? character.class_name! : '');
                const spec =
                  classSpecs && character.spec_name && classSpecs.includes(character.spec_name)
                    ? character.spec_name
                    : '';
                set('mainSpec', spec);
                set('offSpecs', []);
                set('backupTank', false);
                set('backupHealer', false);
              }}
            >
              <CharacterIcon className={character.class_name} spec={character.spec_name} />
              <span className="character-text">
                <span className="character-name">{character.name}</span>
                <span className="character-sub">
                  {character.realm}
                  {character.class_name && ` · ${character.class_name}`}
                  {character.spec_name && ` (${character.spec_name})`}
                </span>
              </span>
              {isOnRoster(character) && <span className="text-muted signup-bnet-tag">Raiding now</span>}
              {pickedHere && (
                <svg className="signup-bnet-check" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <div className="signup-bnet-help">
        <p className="text-muted">Don’t see the character you want? Import your characters again.</p>
        {importButton}
      </div>
    </>
  );
}

// Who else plays the class, so a raider can see it is already covered.
function Classmates({ className, classmates }: { className: string; classmates: ClassmateRow[] }) {
  const same = classmates.filter((c) => c.class === className);
  return (
    <p className="text-muted">
      {same.length
        ? `Already playing ${className}: ${same.map((c) => c.nameRealm.split('-')[0]).join(', ')}`
        : `No one else is currently playing ${className}.`}
    </p>
  );
}

function SpecFields({
  fields,
  set,
  classmates,
  id
}: {
  fields: SignupFields;
  set: Setter;
  classmates: ClassmateRow[];
  id: string;
}) {
  const spec = CLASS_SPECS[fields.className]!;
  const offSpecOptions = spec.specs.filter((s) => s !== fields.mainSpec);

  return (
    <>
      <fieldset className="field signup-part">
        <legend className="field-label">Main spec</legend>
        <div className="signup-options" role="radiogroup" aria-label="Main spec">
          {spec.specs.map((s) => (
            <label key={s} className="signup-option">
              <input
                type="radio"
                name={`${id}-mainSpec`}
                checked={fields.mainSpec === s}
                onChange={() => set('mainSpec', s)}
              />
              <CharacterIcon className={fields.className} spec={s} size={20} />
              <span>{s}</span>
            </label>
          ))}
        </div>
        <RoleAdvisory fields={fields} classmates={classmates} />
      </fieldset>
      <fieldset className="field signup-part">
        <legend className="field-label">
          Off spec <span className="text-muted">(optional; select all that apply)</span>
        </legend>
        <div className="signup-options">
          {offSpecOptions.map((s) => {
            const checked = fields.offSpecs.includes(s);
            return (
              <label key={s} className="signup-option">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    set('offSpecs', checked ? fields.offSpecs.filter((x) => x !== s) : [...fields.offSpecs, s])
                  }
                />
                <CharacterIcon className={fields.className} spec={s} size={20} />
                <span>{s}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <BackupTicks fields={fields} set={set} />
    </>
  );
}

// "I can backup tank / heal" (#1466), real checkboxes rather than chips so
// they are not missed (Kat): the same flags as the officer boxes on
// the Projected Roster, offered only for a role the class can fill and not the
// one they main.
function BackupTicks({ fields, set }: { fields: SignupFields; set: Setter }) {
  const roles = backupRolesFor(fields.className, fields.mainSpec);
  if (!roles.length) return null;
  return (
    <fieldset className="field signup-part">
      <legend className="field-label">
        Backup roles <span className="text-muted">(optional)</span>
      </legend>
      {roles.map((r) => {
        const key = r === 'Tank' ? 'backupTank' : 'backupHealer';
        return (
          <label key={r} className="checkbox">
            <input type="checkbox" checked={fields[key]} onChange={() => set(key, !fields[key])} />
            <span>{r === 'Tank' ? 'I can backup tank' : 'I can backup heal'}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

// A raid's usual tanks and healers, the same for every team (Kat, 2026-12-15:
// no setting). Once others fill them, the next one is pointed at DPS.
const ROLE_TARGETS = { Tank: 2, Heal: 5 };

function RoleAdvisory({ fields, classmates }: { fields: SignupFields; classmates: ClassmateRow[] }) {
  const role = specRole(fields.className, fields.mainSpec);
  if (role !== 'Tank' && role !== 'Heal') return null;
  const target = ROLE_TARGETS[role];
  const count = classmates.filter((c) => c.role === role).length;
  const roleLabel = role === 'Tank' ? 'tank' : 'healer';
  if (count >= target) {
    return (
      <p className="signup-role-info signup-role-info-warn">
        {count} {roleLabel}
        {count === 1 ? '' : 's'} already signed up (target: {target}). Consider signing up as DPS and being a backup{' '}
        {roleLabel}, or talk to an officer if you are set on {roleLabel}ing.
      </p>
    );
  }
  return (
    <p className="signup-role-info">
      {count} of {target} {roleLabel}s currently signed up.
    </p>
  );
}
