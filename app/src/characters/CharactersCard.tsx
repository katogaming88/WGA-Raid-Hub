import { useState } from 'react';
import { DataState } from '../components/DataState';
import { useTeam } from '../data/address';
import { useTouchScreen } from '../lib/device';
import { classColor } from '../roster/roster';
import type { ProfilePlayer } from '../profile/useProfile';
import { useOpenAltsPicker } from './AltsPicker';
import { CharacterIcon } from './CharacterIcon';
import { MainSwapDialog } from './MainSwapDialog';
import { altsOf, isForever, type AnySavedCharacter } from './characters';
import { altAsk, type MySwaps, type SwapRequest } from './mainSwap';
import { useCancelMainSwap, useMyMainSwaps } from './useMainSwaps';
import { usePersonCharacters, usePersonOfPlayer } from './useCharacters';
import './characters.css';

// The profile's Characters card (#942 step 5b): the roster character first,
// tagged Raiding, then the alts the raider picked. Shown only on the raider's
// own profile and to the team's officers (Kat, 2026-09-15), which is also who
// the characters table lets read them.
export function CharactersCard({
  player,
  itemLevel,
  own
}: {
  player: ProfilePlayer;
  itemLevel: number | null;
  own: boolean;
}) {
  const person = usePersonOfPlayer(player.id, true);
  const openPicker = useOpenAltsPicker();
  const touch = useTouchScreen();
  const [character, realm = ''] = player.name_realm.split('-').map((part) => part.trim());
  const cs = player.classes_specs;

  return (
    <section className="card profile-card characters-card" aria-labelledby="characters-title">
      <div className="characters-head">
        <h2 id="characters-title" className="card-title">
          Characters
        </h2>
        {own && openPicker && !touch && (
          <button type="button" className="button" onClick={openPicker}>
            Import characters
          </button>
        )}
      </div>
      <ul className="characters-list">
        <li className="character-row character-main">
          <CharacterIcon className={cs?.class ?? null} spec={cs?.spec ?? null} />
          <span className="character-text">
            <span className="character-name" style={{ color: cs ? classColor(cs.class) : undefined }}>
              {character}
            </span>
            <span className="character-sub">
              {realm}
              {cs && ` · ${cs.spec}`}
            </span>
          </span>
          <span className="status-tag character-tag character-tag-main">Raiding</span>
          <span className="num character-level">{itemLevel === null ? '–' : Math.round(itemLevel)}</span>
        </li>
      </ul>
      <DataState query={person} label="alts">
        {(personId) => (personId === null ? null : <Alts personId={personId} player={player} own={own} />)}
      </DataState>
      {own && touch && <p className="text-muted card-note">Importing characters works on a computer.</p>}
      <p className="characters-privacy">
        <svg className="characters-lock" viewBox="0 0 12 12" aria-hidden="true">
          <rect x="2" y="5.5" width="8" height="5.5" rx="1" fill="none" stroke="currentColor" />
          <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" />
        </svg>
        {own
          ? 'Only you and your team’s officers see your alts. Alts don’t count for attendance, loot or the Priority List.'
          : 'Only this raider and the team’s officers see their alts. Alts don’t count for attendance, loot or the Priority List.'}
      </p>
    </section>
  );
}

function Alts({ personId, player, own }: { personId: number; player: ProfilePlayer; own: boolean }) {
  const saved = usePersonCharacters(personId);
  const team = useTeam();
  const touch = useTouchScreen();
  // The raider's own waiting and declined requests (#631, #1430).
  const mine = useMyMainSwaps(team.id, own ? personId : null);
  return (
    <DataState query={saved} label="alts">
      {(rows) => {
        const alts = altsOf(rows, [player.name_realm]);
        if (!alts.length) {
          return (
            <p className="text-muted card-note characters-empty">
              {own && !touch ? 'No alts listed yet. Import characters to add your others.' : 'No alts listed.'}
            </p>
          );
        }
        return (
          <ul className="characters-list" aria-label="Alts">
            {alts.map((alt) => (
              <AltRow key={alt.id} alt={alt} player={player} own={own} mine={mine.isSuccess ? mine.data : NO_SWAPS} />
            ))}
          </ul>
        );
      }}
    </DataState>
  );
}

const NO_SWAPS: MySwaps = { pending: null, declined: [] };

function AltRow({
  alt,
  player,
  own,
  mine
}: {
  alt: AnySavedCharacter;
  player: ProfilePlayer;
  own: boolean;
  mine: MySwaps;
}) {
  const [asking, setAsking] = useState(false);
  // A Forever character is never on a retail roster, so it is not offered as a main (#2000).
  const forever = isForever(alt);
  const ask = own && !forever ? altAsk(mine.pending, `${alt.name}-${alt.realm}`, mine.declined) : null;
  return (
    <li className={own ? 'character-row character-row-own' : 'character-row'}>
      <CharacterIcon className={alt.class_name} spec={alt.spec_name} />
      <span className="character-text">
        <span className="character-name" style={{ color: alt.class_name ? classColor(alt.class_name) : undefined }}>
          {forever ? `${alt.name} ${alt.surname}` : alt.name}
        </span>
        <span className="character-sub">
          {forever ? (
            <>
              <span className="character-forever">WoW: Forever</span>
              {alt.ruleset && ` · ${alt.ruleset}`}
            </>
          ) : (
            <>
              {alt.realm}
              {alt.spec_name && ` · ${alt.spec_name}`}
            </>
          )}
        </span>
      </span>
      <span
        className={
          ask?.kind === 'waiting' || ask?.kind === 'declined'
            ? `status-tag character-tag character-tag-${ask.kind}`
            : 'status-tag character-tag'
        }
      >
        {ask?.kind === 'waiting' ? 'Waiting' : ask?.kind === 'declined' ? 'Declined' : 'Alt'}
      </span>
      <span className="num character-level">
        {forever ? (
          <>
            <span className="visually-hidden">Level </span>
            {alt.level ?? '–'}
          </>
        ) : (
          (alt.item_level ?? '–')
        )}
      </span>
      {ask?.kind === 'ask' && (
        <button type="button" className="button button-small character-ask" onClick={() => setAsking(true)}>
          Ask to raid on this one
        </button>
      )}
      {ask?.kind === 'waiting' && <CancelAsk request={mine.pending!} />}
      {ask?.kind === 'declined' && (
        <div className="character-ask characters-declined">
          <p className="text-muted">An officer declined this swap. Ask an officer if that should change.</p>
          {ask.note && <p>Officer’s note: {ask.note}</p>}
        </div>
      )}
      {asking && !forever && (
        <MainSwapDialog alt={alt} fromNameRealm={player.name_realm} onClose={() => setAsking(false)} />
      )}
    </li>
  );
}

// Take back a request an officer has not reached yet.
function CancelAsk({ request }: { request: SwapRequest }) {
  const team = useTeam();
  const cancel = useCancelMainSwap(team.id);
  return (
    <span className="character-ask characters-cancel">
      <span className="text-muted">Waiting for an officer</span>
      <button
        type="button"
        className="button button-small"
        onClick={() => cancel.mutate({ requestId: request.id })}
        disabled={cancel.isPending}
      >
        {cancel.isPending ? 'Cancelling…' : 'Cancel request'}
      </button>
      {cancel.isError && (
        <span className="form-error" role="alert">
          {cancel.error.message}
        </span>
      )}
    </span>
  );
}
