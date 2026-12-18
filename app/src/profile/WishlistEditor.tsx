import { useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { DataState } from '../components/DataState';
import { ItemLink } from '../components/ItemLink';
import { StatPills } from '../components/StatPills';
import { Icon } from '../components/Icon';
import { useTouchScreen } from '../lib/device';
import { bothQueries } from '../data/query';
import { useSeasons } from '../calendar/useCalendar';
import type { SeasonRow, SeasonWindow } from './profile';
import {
  useCatalog,
  useMarkWishlist,
  useRaidZones,
  useSaveWishlistNote,
  useSeasonTierTokens,
  useWishlist,
  useWishlistOf,
  useWishlistSettings,
  type ProfilePlayer,
  type WishlistOwner,
  type WishlistSettings
} from './useProfile';
import { sourceTag } from './lootPriority';
import { WishlistCount } from './LootPriorityCard';
import { SimsCard } from '../sims/SimsCard';
import { usePlayerSims, useSimSettings } from '../sims/useSims';
import { DEFAULT_SIM_SETTINGS, type GainMode } from '../sims/simSettings';
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_SHORT,
  showGain,
  gainsByItem,
  isRosterSim,
  type ItemGain,
  type RosterSpec
} from '../sims/sims';
import { SpecMark } from '../sims/SpecMark';

// Each item's gains, and the raider's class and roster spec for the icons.
type SimGainData = { byItem: Map<number, ItemGain[]>; roster: RosterSpec | null; mode: GainMode };
import {
  editorSeason,
  editorSlots,
  MARKS,
  ownWishlistSeason,
  planMark,
  type EditorInput,
  type EditorRow,
  type EditorSlot,
  type Mark
} from './wishlist';

// The Wishlist tab: the summary and the editor read one season, and the page
// names it. A raider's own is the season the team has open (#2204); anyone else
// reads the season on the officer's screen (Season View, else the live season),
// as every officer view does (#1351).
export function WishlistTab({
  player,
  teamId,
  season,
  own
}: {
  player: ProfilePlayer;
  teamId: number;
  season: UseQueryResult<SeasonWindow>;
  own: boolean;
}) {
  // The team's open season and Season View pin, and the shared season list,
  // which orders and names them.
  const tiers = bothQueries(useWishlistSettings(teamId), useSeasons());
  const planned =
    season.isSuccess && tiers.isSuccess
      ? own
        ? ownWishlistSeason(
            tiers.data[0].openSeasons,
            season.data.code,
            tiers.data[1].map((t) => t.code)
          )
        : editorSeason(tiers.data[0].view, season.data)
      : null;
  const nameOf = (code: string) =>
    (tiers.isSuccess ? tiers.data[1].find((t) => t.code === code)?.display_name : null) ?? code;

  return (
    <div className="profile-wishlist">
      <div className="wishlist-head">
        {planned && (
          <p className="wishlist-season-name">
            Wishlist for <strong>{nameOf(planned)}</strong>
          </p>
        )}
        <WishlistCount
          player={player}
          season={season}
          seasonOf={{ reads: tiers, code: planned, name: planned && nameOf(planned) }}
          named={false}
        />
      </div>
      {/* Sims sit here, each item's gain beside its marks (Kat, 2026-11-24, #1443). */}
      <SimsCard player={player} teamId={teamId} own={own} upgrades={false} />
      <WishlistEditor player={player} teamId={teamId} season={season} tiers={tiers} planned={planned} own={own} />
    </div>
  );
}

// The wishlist editor (#868 part 3): each slot's raid items, marked BiS,
// Sidegrade or Pass, with an optional note on a marked item (#1362 part 4).
// The raider edits their own while the team's wishlist is open, or when an
// officer allowed them; everyone else who can open the profile reads it.
function WishlistEditor({
  player,
  teamId,
  season,
  tiers,
  planned,
  own
}: {
  player: ProfilePlayer;
  teamId: number;
  season: UseQueryResult<SeasonWindow>;
  tiers: UseQueryResult<[WishlistSettings, SeasonRow[]]>;
  planned: string | null;
  own: boolean;
}) {
  const picks = useWishlist(player.id);
  const catalog = useCatalog();
  const zones = useRaidZones();
  // Editing is open per tier (#939): the switch for the tier the editor is
  // scoped to, which is the tier a pick is stamped with.
  const open = planned != null && tiers.isSuccess && tiers.data[0].openSeasons.includes(planned);
  // One raider's own unlock, while the team has no season open (#2206). Their
  // wishlist is on the live season then, the one it opens.
  const unlocked = player.wishlist_allowed && tiers.isSuccess && tiers.data[0].openSeasons.length === 0;
  const tokens = useSeasonTierTokens(planned);
  // Not on a phone or tablet, where a stray tap marks the wrong item.
  const touch = useTouchScreen();
  const sims = usePlayerSims(player.id);
  const simSettings = useSimSettings(teamId);
  const settings = simSettings.isSuccess ? simSettings.data : DEFAULT_SIM_SETTINGS;
  const cs = player.classes_specs;
  const roster = cs?.class && cs.spec ? { className: cs.class, spec: cs.spec } : null;
  const gains: SimGainData | undefined = sims.isSuccess
    ? {
        byItem: gainsByItem(sims.data.sims, roster, settings),
        mode: settings.gainMode,
        roster
      }
    : undefined;

  return (
    <section className="card profile-card" aria-labelledby="wishlist-editor-title">
      <h2 id="wishlist-editor-title" className="card-title">
        BiS, Sidegrade or Pass by slot
      </h2>
      <DataState query={bothQueries(bothQueries(season, tiers), bothQueries(picks, catalog))} label="the wishlist">
        {([, [p, c]]) => (
          <DataState query={bothQueries(zones, tokens)} label="the wishlist">
            {([z, t]) => (
              <Editor
                input={{
                  picks: p,
                  catalog: c,
                  zones: z,
                  seasonCode: planned,
                  tokens: t,
                  wearer: {
                    className: player.classes_specs?.class ?? null,
                    spec: player.classes_specs?.spec ?? null,
                    role: player.classes_specs?.role ?? null
                  }
                }}
                teamId={teamId}
                owner={{ playerId: player.id }}
                editable={own && planned != null && (open || unlocked) && !touch}
                closed={own && (planned == null || (!open && !unlocked))}
                touch={own && touch}
                gains={gains}
              />
            )}
          </DataState>
        )}
      </DataState>
    </section>
  );
}

// The Wishlist tab for the character someone signed up with, before it is on
// the roster (#1609): next season's picks, kept on the signup and moved onto
// the character when signups close. Editable while the team has that season
// open, as a roster character's is.
export function SignupWishlistTab({
  player,
  teamId,
  season,
  signup
}: {
  player: ProfilePlayer;
  teamId: number;
  season: UseQueryResult<SeasonWindow>;
  signup: { id: number; season: string };
}) {
  const tiers = bothQueries(useWishlistSettings(teamId), useSeasons());
  const owner = { signupId: signup.id, season: signup.season };
  // The season they signed up for, whatever Season View shows (#2204).
  const planned = signup.season;
  const name = tiers.isSuccess ? (tiers.data[1].find((t) => t.code === planned)?.display_name ?? planned) : null;
  const open = tiers.isSuccess && tiers.data[0].openSeasons.includes(planned);
  const picks = useWishlistOf(owner);
  const catalog = useCatalog();
  const zones = useRaidZones();
  const tokens = useSeasonTierTokens(planned);
  const touch = useTouchScreen();

  return (
    <div className="profile-wishlist">
      <div className="wishlist-head">
        {name && (
          <p className="wishlist-season-name">
            Wishlist for <strong>{name}</strong>. It moves onto {player.name_realm} when signups close.
          </p>
        )}
        <WishlistCount
          player={player}
          season={season}
          owner={owner}
          seasonOf={{ reads: tiers, code: planned, name }}
          named={false}
        />
      </div>
      <section className="card profile-card" aria-labelledby="wishlist-editor-title">
        <h2 id="wishlist-editor-title" className="card-title">
          BiS, Sidegrade or Pass by slot
        </h2>
        <DataState
          query={bothQueries(bothQueries(tiers, picks), bothQueries(catalog, bothQueries(zones, tokens)))}
          label="the wishlist"
        >
          {([[, p], [c, [z, t]]]) => (
            <Editor
              input={{
                picks: p,
                catalog: c,
                zones: z,
                seasonCode: planned,
                tokens: t,
                wearer: {
                  className: player.classes_specs?.class ?? null,
                  spec: player.classes_specs?.spec ?? null,
                  role: player.classes_specs?.role ?? null
                }
              }}
              teamId={teamId}
              owner={owner}
              editable={open && !touch}
              closed={!open}
              touch={touch}
            />
          )}
        </DataState>
      </section>
    </div>
  );
}

function Editor({
  input,
  teamId,
  owner,
  editable,
  closed,
  touch,
  gains
}: {
  input: EditorInput;
  teamId: number;
  owner: WishlistOwner;
  editable: boolean;
  closed: boolean;
  touch: boolean;
  // Each item's sim gains, by Wowhead id (#1443); none for a signup.
  gains?: SimGainData | undefined;
}) {
  const mark = useMarkWishlist(owner);
  const saveNote = useSaveWishlistNote(owner);
  const slots = editorSlots(input);
  // planMark() writes a roster row; a signup's insert keeps only the pick
  // and adds the signup, so its player id is never read.
  const playerId = 'playerId' in owner ? owner.playerId : 0;
  const set = (slot: string, itemId: number, next: Mark | null) =>
    mark.mutate(planMark({ ...input, teamId, playerId }, slot, itemId, next));
  const error = mark.error ?? saveNote.error;

  return (
    <>
      {closed ? (
        <p className="card-note wishlist-closed">
          Wishlist editing is closed, so your marks are read-only. Ask an officer if something needs to change.
        </p>
      ) : touch ? (
        <p className="card-note wishlist-closed wishlist-touch">
          Wishlist editing works on a computer, so your marks are read-only on a phone or tablet.
        </p>
      ) : editable ? (
        <p className="card-note text-muted">
          Mark one item BiS for each slot. Sidegrade is anything you would still take: officers see it, but only BiS
          gets a priority number. Pass on anything you would not take. Click a mark again to clear it. Officers can read
          a note you add to a marked item.
        </p>
      ) : null}
      {error && (
        <p className="wishlist-error" role="alert">
          That did not save: {error.message}
        </p>
      )}
      {slots.length === 0 ? (
        <p className="text-muted card-note">No raid items are set up for this season yet.</p>
      ) : (
        <SlotTabs
          slots={slots}
          disabled={!editable || mark.isPending}
          editable={editable}
          onMark={set}
          onNote={(ids, note) => saveNote.mutate({ ids, note })}
          gains={gains}
        />
      )}
    </>
  );
}

const pickFor = (slot: EditorSlot) => {
  const bis = slot.items.find((i) => i.mark === 'bis');
  return bis ? bis.name : slot.notFromRaid ? `${slot.notFromRaid} (not from raid)` : null;
};

const tabId = (slot: string) => `wishlist-slot-${slot.toLowerCase().replace(/s+/g, '-')}`;

// The slots across the top in one scrolling row (Kat, 2026-09-14), each a tab showing whether it
// has a BiS pick; the chosen slot's items are listed below. Arrow keys, Home
// and End move between slots.
function SlotTabs({
  slots,
  disabled,
  editable,
  onMark,
  onNote,
  gains
}: {
  slots: EditorSlot[];
  disabled: boolean;
  editable: boolean;
  onMark: (slot: string, itemId: number, next: Mark | null) => void;
  onNote: (ids: number[], note: string) => void;
  gains?: SimGainData | undefined;
}) {
  const [chosen, setChosen] = useState(slots[0]!.slot);
  // The item whose note box is open: one at a time, opened by its note button.
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const noteButtons = useRef(new Map<string, HTMLButtonElement | null>());
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    slots.findIndex((s) => s.slot === chosen)
  );
  const current = slots[index]!;

  const onKeyDown = (event: KeyboardEvent) => {
    const last = slots.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % slots.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + slots.length) % slots.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    // Drawn first: the chosen tab is bold, so wider, and focusing it scrolls it
    // fully into the row only once it has that width.
    flushSync(() => setChosen(slots[next]!.slot));
    refs.current[next]?.focus();
  };

  const pick = pickFor(current);
  return (
    <>
      <div className="wishlist-slot-tabs" role="tablist" aria-label="Gear slots">
        {slots.map((s, i) => {
          const picked = pickFor(s) !== null;
          return (
            <button
              key={s.slot}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={tabId(s.slot)}
              aria-selected={s === current}
              aria-controls="wishlist-slot-panel"
              tabIndex={s === current ? 0 : -1}
              className="wishlist-slot-tab"
              data-slot={s.slot}
              data-picked={picked || undefined}
              onClick={() => setChosen(s.slot)}
              onKeyDown={onKeyDown}
            >
              <span className="wishlist-slot-dot" aria-hidden="true" />
              {s.slot}
              <span className="visually-hidden">{picked ? ', BiS picked' : ', no BiS pick'}</span>
            </button>
          );
        })}
      </div>

      <div
        id="wishlist-slot-panel"
        role="tabpanel"
        aria-labelledby={tabId(current.slot)}
        className="wishlist-slot"
        data-slot={current.slot}
      >
        <p className="wishlist-slot-summary">
          <span className="wishlist-slot-name">{current.slot}</span>
          <span className={pick ? 'wishlist-slot-pick' : 'wishlist-slot-pick text-muted'}>{pick ?? 'No BiS pick'}</span>
        </p>
        {current.notFromRaid && (
          <p className="card-note wishlist-not-raid">
            Your BiS for this slot is <strong>{current.notFromRaid}</strong>. Marking a raid item BiS replaces it.
          </p>
        )}
        <ul className="wishlist-items">
          {current.items.map((item) => (
            <li key={item.itemId} className="wishlist-item" data-mark={item.mark ?? undefined}>
              <span className="wishlist-item-name">
                <ItemLink link={item.link}>{item.name}</ItemLink>
                {sourceTag(item.source) && (
                  <span className={`source-tag source-${item.source}`}>{sourceTag(item.source)}</span>
                )}
                {item.stats && <StatPills stats={item.stats} />}
              </span>
              <span className="wishlist-item-end">
                {gains && (
                  <SimGains
                    gains={(item.link && gains.byItem.get(item.link.wowId)) || []}
                    roster={gains.roster}
                    mode={gains.mode}
                  />
                )}
                {item.takenBy ? (
                  <span className="wishlist-taken">Your {item.takenBy} BiS</span>
                ) : (
                  <span className="wishlist-item-actions">
                    <span className="mark-buttons" role="group" aria-label={`${item.name}, ${current.slot}`}>
                      {MARKS.map(({ mark: m, label }) => (
                        <button
                          key={m}
                          type="button"
                          className={`mark-button mark-${m}`}
                          aria-pressed={item.mark === m}
                          disabled={disabled}
                          onClick={() => onMark(current.slot, item.itemId, item.mark === m ? null : m)}
                        >
                          {label}
                        </button>
                      ))}
                    </span>
                    {editable && (
                      // On every row, hidden until the item is marked, so the
                      // mark buttons line up down the slot (Kat, 2026-10-18).
                      <button
                        ref={(el) => {
                          noteButtons.current.set(`${current.slot}|${item.itemId}`, el);
                        }}
                        type="button"
                        className="icon-button wishlist-note-button"
                        data-has-note={item.note ? true : undefined}
                        hidden={!item.mark}
                        aria-label={`${item.note ? 'Edit the note' : 'Add a note'} on ${item.name}`}
                        aria-expanded={noteOpen === `${current.slot}|${item.itemId}`}
                        title={item.note ? 'Edit note' : 'Add a note'}
                        onClick={() =>
                          setNoteOpen((open) =>
                            open === `${current.slot}|${item.itemId}` ? null : `${current.slot}|${item.itemId}`
                          )
                        }
                      >
                        <Icon name="note" />
                      </button>
                    )}
                  </span>
                )}
              </span>
              {item.mark && editable && noteOpen === `${current.slot}|${item.itemId}` ? (
                <NoteField
                  item={item}
                  onSave={onNote}
                  onDone={(refocus) => {
                    setNoteOpen(null);
                    if (refocus) noteButtons.current.get(`${current.slot}|${item.itemId}`)?.focus();
                  }}
                />
              ) : item.note ? (
                <p className="wishlist-note">Note: {item.note}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

// A note on a marked item, opened by the note button beside the marks. Saved
// when the field loses focus or on Enter; Escape closes it unsaved.
function NoteField({
  item,
  onSave,
  onDone
}: {
  item: EditorRow;
  onSave: (ids: number[], note: string) => void;
  onDone: (refocus: boolean) => void;
}) {
  const [value, setValue] = useState(item.note ?? '');
  const cancelled = useRef(false);
  const refocus = useRef(false);
  const finish = () => {
    if (!cancelled.current && value.trim() !== (item.note ?? '')) onSave(item.noteIds, value);
    onDone(refocus.current);
  };
  return (
    <input
      className="input wishlist-note-input"
      type="text"
      maxLength={200}
      placeholder="Note (optional)"
      aria-label={`Note on ${item.name}`}
      // Opened on purpose by its button, so it takes focus.
      // eslint-disable-next-line jsx-a11y/no-autofocus
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          // Focus goes back to the note button; without this the same Enter
          // would press it and open the box again.
          e.preventDefault();
          cancelled.current = e.key === 'Escape';
          refocus.current = true;
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// An item's gain in each of the raider's sims (#1443), by spec (#1916): the
// roster spec's icon always first, then its gains, Mythic first ("M +1.98%
// H +1.20%"), then each other spec's icon and gains, greyed. An out-of-date
// sim's gain is greyed; a dash where the spec has no gain for the item.
function SimGains({ gains, roster, mode }: { gains: ItemGain[]; roster: RosterSpec | null; mode: GainMode }) {
  // Grouped by class and spec: spec names repeat across classes.
  const key = (s: { className: string; spec: string }) => `${s.className}|${s.spec}`;
  const specs = [...new Map([...(roster ? [roster] : []), ...gains].map((s) => [key(s), s])).values()];
  if (!specs.length) return <NoGain className="wishlist-gains text-muted" />;
  return (
    <span className="wishlist-gains">
      {specs.map((spec) => {
        const mine = gains.filter((g) => key(g) === key(spec));
        const other = !isRosterSim(spec, roster);
        return (
          <span key={key(spec)} className={`wishlist-gain-spec${other ? ' is-other' : ''}`}>
            <SpecMark className={spec.className} spec={spec.spec} />
            {mine.length ? (
              mine.map((g) => (
                <span
                  key={g.difficulty}
                  className={`wishlist-gain${g.stale ? ' is-stale' : ''}${g.pct < 0 ? ' is-down' : ''}${other ? ' is-other' : ''}`}
                >
                  <abbr title={DIFFICULTY_LABELS[g.difficulty]}>{DIFFICULTY_SHORT[g.difficulty]}</abbr>{' '}
                  <span className="num">{showGain(g, mode)}</span>
                  {g.stale && <span className="visually-hidden"> (out of date)</span>}
                </span>
              ))
            ) : (
              <NoGain className="wishlist-gain text-muted" />
            )}
          </span>
        );
      })}
    </span>
  );
}

function NoGain({ className }: { className: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">–</span>
      <span className="visually-hidden">No sim</span>
    </span>
  );
}
