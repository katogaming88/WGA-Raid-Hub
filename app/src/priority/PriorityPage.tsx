import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePageCan } from '../auth/access';
import { useSeasons } from '../calendar/useCalendar';
import { DataState } from '../components/DataState';
import { Dialog } from '../components/Dialog';
import { ItemLink } from '../components/ItemLink';
import { SlotTabs, slotPanel } from '../components/SlotTabs';
import { StatPills } from '../components/StatPills';
import { useStatus } from '../components/Status';
import { useAddress, useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import { errorMessage } from '../lib/errors';
import { editorSeason } from '../profile/wishlist';
import { useCatalog, useCurrentSeason, useRaidZones, useWishlistSettings } from '../profile/useProfile';
import { classColor, type PlayerRow } from '../roster/roster';
import { useRosterPlayers } from '../roster/useRoster';
import { useLootCouncil, useLootSettings, usePriorityCalc } from '../settings/useSettings';
import { useSeasonRaids } from '../home/useHome';
import type { CatalogItem } from '../profile/lootPriority';
import {
  bossOptions,
  buildOrderOf,
  firstsElsewhere,
  mergeRoleLines,
  perfRole,
  roleLineBlock,
  savedOrders,
  spreadFirsts,
  startingFirsts,
  CONTESTED_MIN,
  contestedItems,
  flaggedItemIds,
  itemFor,
  gearReadCounts,
  gearStatus,
  MARK_LABEL,
  pairedNoun,
  priorityItems,
  rankedRows,
  sections,
  slotTab,
  SLOT_TABS,
  sidegradeNames,
  wantedItems,
  wantRows,
  wishlistNotes,
  TRACK_LABEL,
  type PriorityData,
  type Contested,
  type NotesForItem,
  type WishlistNote,
  type PriorityItem,
  type WantRow,
  unmanagedItems,
  type Track,
  type Unmanaged
} from './priority';
import { ConflictFlags } from './RowFlags';
import { ScoringTab, type ScoreDraft } from './Scoring';
import { draftKey, ItemEditor, simGainsFor, type Draft } from './ItemEditor';
import {
  useBuildOrders,
  useClearNote,
  useExportString,
  useGearRuns,
  usePriorityData,
  useRefreshGear,
  useSyncTierCounts
} from './usePriority';
import { useSimSettings, useTeamSims } from '../sims/useSims';
import { DEFAULT_SIM_SETTINGS, type SimSettings } from '../sims/simSettings';
import {
  DIFFICULTY_LABELS,
  missingSims,
  TRACK_DIFFICULTY,
  trackGains,
  type MissingSim,
  type TeamSim,
  type TrackGain
} from '../sims/sims';
import { TrackGainText } from './TrackGain';
import './priority.css';
import { HelpLink } from '../help/HelpPanel';

// Loot priority (#1362): each item's saved order on one track, picked from a
// list on the left and shown on the right (Kat, 2026-10-18, mockup 2B). One
// Heroic/Mythic switch drives both the list and the RCLootCouncil string, so
// the two can never disagree (#1035).
export function PriorityPage() {
  const team = useTeam();
  const { guild } = useAddress();
  // A Loot council team has no priority list (#1563); the page says so
  // rather than vanish, for an old link or bookmark.
  if (useLootCouncil(team.id)) {
    return (
      <section className="page priority-page" aria-labelledby="page-title">
        <div className="page-header">
          <h1 id="page-title">Loot priority</h1>
        </div>
        <div className="placeholder priority-none">
          <p>{team.name} decides loot by loot council, so there is no priority list.</p>
          <p>
            <Link to={`/g/${guild.key}/t/${team.key}/officer/settings/loot`}>
              Change the loot system on Settings › Loot
            </Link>
          </p>
        </div>
      </section>
    );
  }
  return <PriorityLists teamId={team.id} />;
}

function PriorityLists({ teamId }: { teamId: number }) {
  const team = useTeam();
  const { guild } = useAddress();
  const { can } = usePageCan();
  const where = bothQueries(
    bothQueries(useCurrentSeason(teamId), useWishlistSettings(teamId)),
    bothQueries(useSeasons(), useLootSettings(teamId))
  );
  return (
    <section className="page priority-page" aria-labelledby="page-title">
      <DataState query={where} label="the season">
        {([[current, settings], [seasons, system]]) => {
          // The season an officer pinned, else the one being raided: the
          // season every officer view is on (#1351).
          const season = editorSeason(settings.view, current);
          const nameOf = (code: string | null) => seasons.find((s) => s.code === code)?.display_name ?? code;
          const seasonName = nameOf(season);
          // Raiders are picking for another season, so their marks aren't here (#2204).
          const open = settings.openSeasons.find((code) => code !== season);
          const title = (
            <div className="priority-head-title">
              <h1 id="page-title">Loot priority</h1>
              {seasonName && <p className="text-muted page-subtitle">{seasonName}</p>}
              <p className="text-muted page-subtitle">
                <HelpLink />
              </p>
              {season && open && (
                <p className="text-muted page-subtitle">
                  Wishlists are open for {nameOf(open)}. This page shows {seasonName}.
                  {can('leadTeam') && (
                    <>
                      {' '}
                      <Link to={`/g/${guild.key}/t/${team.key}/officer/settings/season`}>
                        Change it in Season settings
                      </Link>
                    </>
                  )}
                </p>
              )}
            </div>
          );
          return (
            <>
              {season ? (
                <Priority
                  teamId={teamId}
                  season={season}
                  seasonName={seasonName ?? season}
                  title={title}
                  wishlist={system === 'wishlist'}
                />
              ) : (
                title
              )}
              {!season && (
                <div className="placeholder priority-none">
                  <p>No season is set up yet.</p>
                </div>
              )}
            </>
          );
        }}
      </DataState>
    </section>
  );
}

function Priority({
  teamId,
  season,
  seasonName,
  title,
  wishlist
}: {
  teamId: number;
  season: string;
  seasonName: string;
  title: ReactNode;
  // The Wishlist loot system (#1564): who marked each item, and no ranks, so
  // nothing here reads or changes the saved orders.
  wishlist: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const track: Track = params.get('track') === 'mythic' ? 'Myth' : 'Hero';
  const tabParam = params.get('tab');
  const tab =
    tabParam === 'contested' ||
    tabParam === 'notes' ||
    (!wishlist && (tabParam === 'unmanaged' || tabParam === 'scoring' || tabParam === 'sims'))
      ? tabParam
      : 'list';
  const picked = Number(params.get('item')) || null;
  const { can } = usePageCan();
  const officer = can('manageLoot');
  // Unsaved orders, by item and track, kept while the officer looks around.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [scoreDraft, setScoreDraft] = useState<ScoreDraft | null>(null);
  // Where the officer was on Unmanaged, kept while they review and save an order.
  const [unmanagedAt, setUnmanagedAt] = useState<UnmanagedAt>({ slot: 'Head', boss: '' });
  // On a phone the tabs scroll sideways; the open one is brought into view,
  // so a link to Scoring doesn't land with its tab off the edge.
  const [tabsNav, setTabsNav] = useState<HTMLElement | null>(null);
  useEffect(() => {
    tabsNav
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [tabsNav, tab]);

  const withParams = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(values)) {
      if (value === null) next.delete(name);
      else next.set(name, value);
    }
    return next;
  };
  const change = (values: Record<string, string | null>) => setParams(withParams(values), { replace: true });
  const linkTo = (values: Record<string, string | null>) => `?${withParams(values).toString()}`;

  // Each raider's sims (#1443 part 2): a gain beside every mark, and who is
  // missing one. A failed read leaves the gains off rather than the page.
  const teamSims = useTeamSims(teamId);
  const simSettings = useSimSettings(teamId);
  const reads = bothQueries(
    bothQueries(usePriorityData(teamId, season), useCatalog()),
    bothQueries(bothQueries(useRaidZones(), useRosterPlayers(teamId)), useSeasonRaids())
  );

  return (
    <>
      <div className="priority-head">
        {title}
        <TrackControls
          teamId={teamId}
          season={season}
          track={track}
          onTrack={(t) => change({ track: t === 'Myth' ? 'mythic' : null })}
        />
      </div>
      <DataState query={reads} label="the priority lists">
        {([[data, catalog], [[zones, players], raids]]) => {
          const items = wishlist
            ? wantedItems(data, catalog, zones, season, players)
            : priorityItems(data, track, catalog, zones, season);
          const item = !picked
            ? null
            : wishlist
              ? (items.find((i) => i.itemId === picked) ?? null)
              : itemFor(picked, data, track, catalog, zones, season);
          const unmanaged = unmanagedItems(data, catalog, zones, season);
          const contested = contestedItems(data, catalog, zones, season, players);
          const flagged = wishlist ? NONE : flaggedItemIds(items, track, data, players, catalog);
          const notes = wishlistNotes(data, catalog, players);
          const noteCount = notes.reduce((n, i) => n + i.notes.length, 0);
          const sims = teamSims.isSuccess ? teamSims.data : [];
          const settings = simSettings.isSuccess ? simSettings.data : DEFAULT_SIM_SETTINGS;
          const gainOf = sims.length ? simLookup(sims, settings, data, catalog, players) : null;
          const needed = settings.difficulties.includes(TRACK_DIFFICULTY[track]);
          const missing =
            teamSims.isSuccess && needed ? missingSims(players, sims, settings, TRACK_DIFFICULTY[track]) : [];
          const managed = (id: number) =>
            [...data.order, ...data.empty].some((r) => r.item_id === id && r.track === track);
          const unsaved = new Set(
            Object.keys(drafts)
              .filter((k) => k.endsWith(`|${track}`))
              .map((k) => Number(k.split('|')[0]))
          );
          const setDraft = (key: string, draft: Draft | null) =>
            setDrafts((all) => {
              const next = { ...all };
              if (draft) next[key] = draft;
              else delete next[key];
              return next;
            });
          return (
            <>
              {officer && <GearControls teamId={teamId} seasonName={seasonName} players={players} data={data} />}
              <nav ref={setTabsNav} className="priority-tabs" aria-label="Priority views">
                <Link to={linkTo({ tab: null })} replace aria-current={tab === 'list' ? 'page' : undefined}>
                  {wishlist ? 'Who wants what' : 'Priority list'}
                </Link>
                {!wishlist && (
                  <Link
                    to={linkTo({ tab: 'unmanaged' })}
                    replace
                    aria-current={tab === 'unmanaged' ? 'page' : undefined}
                    aria-label={unmanaged.length ? `Unmanaged, ${unmanaged.length}` : undefined}
                  >
                    Unmanaged {unmanaged.length > 0 && <span className="priority-tab-count">{unmanaged.length}</span>}
                  </Link>
                )}
                <Link to={linkTo({ tab: 'contested' })} replace aria-current={tab === 'contested' ? 'page' : undefined}>
                  Contested
                </Link>
                <Link
                  to={linkTo({ tab: 'notes' })}
                  replace
                  aria-current={tab === 'notes' ? 'page' : undefined}
                  aria-label={noteCount ? `Notes, ${noteCount}` : undefined}
                >
                  Notes {noteCount > 0 && <span className="priority-tab-count">{noteCount}</span>}
                </Link>
                {!wishlist && (
                  <>
                    <Link
                      to={linkTo({ tab: 'sims' })}
                      replace
                      aria-current={tab === 'sims' ? 'page' : undefined}
                      aria-label={missing.length ? `Missing sims, ${missing.length}` : undefined}
                    >
                      Missing sims {missing.length > 0 && <span className="priority-tab-count">{missing.length}</span>}
                    </Link>
                    <Link to={linkTo({ tab: 'scoring' })} replace aria-current={tab === 'scoring' ? 'page' : undefined}>
                      Scoring
                    </Link>
                  </>
                )}
              </nav>
              {tab === 'sims' ? (
                <MissingSimsList missing={missing} track={track} needed={needed} />
              ) : tab === 'scoring' ? (
                <ScoringTab
                  teamId={teamId}
                  season={season}
                  players={players}
                  officer={officer}
                  draft={scoreDraft}
                  onDraft={setScoreDraft}
                />
              ) : tab === 'notes' ? (
                <NotesList teamId={teamId} season={season} notes={notes} officer={officer} />
              ) : tab === 'contested' ? (
                <ContestedList contested={contested} ranks={!wishlist} />
              ) : tab === 'unmanaged' ? (
                <>
                  {officer && (
                    <BuildOrders
                      teamId={teamId}
                      season={season}
                      track={track}
                      data={data}
                      players={players}
                      unmanaged={unmanaged}
                      drafts={drafts}
                      gainOf={gainOf}
                      catalog={catalog}
                      onBuilt={(built) => setDrafts((all) => ({ ...all, ...built }))}
                    />
                  )}
                  <UnmanagedList
                    unmanaged={unmanaged}
                    bosses={bossOptions(
                      unmanaged.map((u) => u.item),
                      raids
                    )}
                    officer={officer}
                    at={unmanagedAt}
                    onAt={setUnmanagedAt}
                    built={(id, t) => !!drafts[draftKey(id, t)]}
                    // A built order opens as it is; anything else opens with a suggestion.
                    onSet={(id, t) =>
                      change({
                        tab: null,
                        item: String(id),
                        track: t === 'Myth' ? 'mythic' : null,
                        suggest: drafts[draftKey(id, t)] ? null : '1'
                      })
                    }
                  />
                </>
              ) : (
                <div className="priority-split">
                  <ItemList
                    items={items}
                    bosses={bossOptions(items, raids)}
                    picked={item?.itemId ?? null}
                    players={players}
                    unsaved={unsaved}
                    flagged={flagged}
                    wishlist={wishlist}
                    onPick={(id) => change({ item: String(id), suggest: null })}
                  />
                  {wishlist ? (
                    <WantsPanel
                      item={item}
                      items={items}
                      rows={item ? wantRows(item, track, data, players, catalog) : []}
                    />
                  ) : item && officer ? (
                    <ItemEditor
                      key={draftKey(item.itemId, track)}
                      teamId={teamId}
                      season={season}
                      item={item}
                      track={track}
                      managed={managed(item.itemId)}
                      data={data}
                      players={players}
                      catalog={catalog}
                      draft={drafts[draftKey(item.itemId, track)] ?? null}
                      onDraft={(d) => setDraft(draftKey(item.itemId, track), d)}
                      autoSuggest={params.get('suggest') === '1'}
                      onAutoSuggested={() => change({ suggest: null })}
                      gainOf={gainOf}
                      firsts={firstsElsewhere(data, drafts, track, item.itemId)}
                    />
                  ) : item ? (
                    <ItemPanel
                      item={item}
                      track={track}
                      data={data}
                      players={players}
                      catalog={catalog}
                      gainOf={gainOf}
                    />
                  ) : (
                    <NeedsALook
                      items={items}
                      flagged={flagged}
                      track={track}
                      onPick={(id) => change({ item: String(id), suggest: null })}
                    />
                  )}
                </div>
              )}
            </>
          );
        }}
      </DataState>
    </>
  );
}

// Raiders' notes on the items they marked (the current site's Notes tab).
// An officer can clear one; the raider's mark stays.
function NotesList({
  teamId,
  season,
  notes,
  officer
}: {
  teamId: number;
  season: string;
  notes: NotesForItem[];
  officer: boolean;
}) {
  const { announce } = useStatus();
  const clear = useClearNote(teamId, season);
  const [search, setSearch] = useState('');
  const [clearing, setClearing] = useState<{ item: string; note: WishlistNote } | null>(null);
  const searchId = useId();
  // One slot at a time, as on the item list; a search looks across them all.
  const groups = SLOT_TABS.map((label) => ({
    label,
    items: notes.filter((n) => slotTab(n.slot) === label)
  })).filter((g) => g.items.length > 0);
  const [tab, setChosen] = useSlotTab(groups);
  if (notes.length === 0) {
    return (
      <div className="placeholder priority-none">
        <p>No wishlist notes yet.</p>
      </div>
    );
  }
  const term = search.trim().toLowerCase();
  const shown = term
    ? notes.filter((i) => i.name.toLowerCase().includes(term))
    : (groups.find((g) => g.label === tab)?.items ?? []);
  const confirm = () => {
    if (!clearing) return;
    const { item, note } = clearing;
    clear.mutate(
      { ids: note.ids, playerId: note.playerId, detail: `${note.name} -- ${item}` },
      {
        onSuccess: () => {
          setClearing(null);
          announce('success', `Cleared ${note.name}'s note on ${item}.`);
        },
        onError: (error) => announce('error', errorMessage(error))
      }
    );
  };
  return (
    <div className="priority-split">
      <div className="priority-by-slot">
        <PrioritySlotTabs
          groups={groups}
          chosen={term ? null : tab}
          onChoose={(label) => {
            setSearch('');
            setChosen(label);
          }}
        />
        <div className="priority-slot-body">
          <label className="visually-hidden" htmlFor={searchId}>
            Search items
          </label>
          <input
            id={searchId}
            className="input priority-notes-search"
            type="search"
            placeholder="Search items"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {shown.length === 0 && <p className="text-muted">No notes on an item by that name.</p>}
          <div className="priority-notes-items" {...(term ? {} : slotPanel(tab!))}>
            {shown.map((i) => (
              <section key={i.itemId} className="priority-notes-item" aria-labelledby={`notes-${i.itemId}`}>
                <h2 id={`notes-${i.itemId}`} className="priority-notes-title">
                  <ItemLink link={i.link}>{i.name}</ItemLink> <span className="text-muted">{i.slot}</span>
                </h2>
                <ul className="priority-notes-list">
                  {i.notes.map((n) => (
                    <li key={n.ids[0]} className="priority-note">
                      <div className="priority-note-head">
                        <span
                          className="priority-rank-name"
                          style={n.className ? { color: classColor(n.className) } : undefined}
                        >
                          {n.name}
                        </span>
                        {n.spec && <span className="text-muted">{n.spec}</span>}
                        <span className={n.mark === 'bis' ? 'priority-mark priority-mark-bis' : 'priority-mark'}>
                          {MARK_LABEL[n.mark] ?? n.mark}
                        </span>
                      </div>
                      <p className="priority-note-text">{n.note}</p>
                      {officer && (
                        <button
                          type="button"
                          className="button priority-note-clear"
                          aria-label={`Clear note from ${n.name} on ${i.name}`}
                          onClick={() => setClearing({ item: i.name, note: n })}
                        >
                          Clear note
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
      {clearing && (
        <Dialog title="Clear this note?" onClose={() => setClearing(null)} busy={clear.isPending}>
          <p>
            {clearing.note.name}'s note on {clearing.item} will be removed. Their{' '}
            {MARK_LABEL[clearing.note.mark] ?? clearing.note.mark} mark stays.
          </p>
          <blockquote className="priority-note-text">{clearing.note.note}</blockquote>
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setClearing(null)} disabled={clear.isPending}>
              Keep it
            </button>
            <button type="button" className="button button-danger" onClick={confirm} disabled={clear.isPending}>
              {clear.isPending ? 'Clearing…' : 'Clear note'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// The right side with nothing picked: what to look at first.
function NeedsALook({
  items,
  flagged,
  track,
  onPick
}: {
  items: PriorityItem[];
  flagged: ReadonlySet<number>;
  track: Track;
  onPick: (id: number) => void;
}) {
  const look = items.filter((i) => flagged.has(i.itemId)).sort((a, b) => a.name.localeCompare(b.name));
  const nobody = items.filter((i) => i.ranked.length === 0).length;
  return (
    <div className="priority-panel priority-panel-empty">
      <h2 className="section-title">Pick an item to see its priority order</h2>
      <p className="text-muted">
        {TRACK_LABEL[track]} track. {items.length} {items.length === 1 ? 'item' : 'items'}, {items.length - nobody} with
        someone ranked{nobody > 0 ? `, ${nobody} with nobody ranked` : ''}.
      </p>
      <h3 className="priority-editor-label">Needs a look ({look.length})</h3>
      {look.length === 0 ? (
        <p className="text-muted">No flags on any #1.</p>
      ) : (
        <ul className="priority-look">
          {look.map((i) => (
            <li key={i.itemId}>
              <button type="button" className="priority-look-item" onClick={() => onPick(i.itemId)}>
                {i.name}
              </button>
              <span className="text-muted">{i.slot}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Items many raiders marked BiS, and who wants them (the current site's
// Contested Items). Each opens to the raiders and where they rank.
function ContestedList({ contested, ranks }: { contested: Contested[]; ranks: boolean }) {
  if (contested.length === 0) {
    return (
      <div className="placeholder priority-none">
        <p>No contested items: nothing is marked BiS by {CONTESTED_MIN} or more raiders yet.</p>
      </div>
    );
  }
  return (
    <div className="priority-contested">
      <p className="text-muted">
        Items {CONTESTED_MIN} or more raiders marked BiS, most wanted first.
        {ranks && ' H and M are where they rank on Heroic and Mythic.'}
      </p>
      {contested.map((c) => (
        <details key={c.item.itemId} className="priority-contested-item">
          <summary>
            <span className="priority-item-name">{c.item.name}</span>
            <span className="text-muted">{c.item.slot}</span>
            <span className="priority-contested-count">{c.wanters.length} raiders</span>
          </summary>
          <ul className="priority-contested-who">
            {c.wanters.map((w) => (
              <li key={w.playerId}>
                <span
                  className="priority-rank-name"
                  style={w.className ? { color: classColor(w.className) } : undefined}
                >
                  {w.name}
                </span>
                {ranks && (
                  <span className="priority-contested-ranks text-muted">
                    {w.heroic === null && w.mythic === null
                      ? 'Not ranked'
                      : [w.heroic !== null && `#${w.heroic} H`, w.mythic !== null && `#${w.mythic} M`]
                          .filter(Boolean)
                          .join('  ')}
                  </span>
                )}
                {w.has && <span className="priority-flag priority-flag-good priority-contested-has">Has {w.has}</span>}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

// Items with no order saved on a track (the current site's Unmanaged Items),
// grouped like the list. Set Heroic or Set Mythic opens the item with a
// suggestion to review and save.
function UnmanagedList({
  unmanaged,
  bosses,
  officer,
  at,
  onAt,
  built,
  onSet
}: {
  unmanaged: Unmanaged[];
  bosses: string[];
  officer: boolean;
  at: UnmanagedAt;
  onAt: (at: UnmanagedAt) => void;
  built: (itemId: number, track: Track) => boolean;
  onSet: (itemId: number, track: Track) => void;
}) {
  if (unmanaged.length === 0) {
    return (
      <div className="placeholder priority-none">
        <p>Every item this season has an order on both tracks.</p>
      </div>
    );
  }
  return (
    <UnmanagedSlots
      unmanaged={unmanaged}
      bosses={bosses}
      officer={officer}
      at={at}
      onAt={onAt}
      built={built}
      onSet={onSet}
    />
  );
}

function UnmanagedSlots({
  unmanaged,
  bosses,
  officer,
  at,
  onAt,
  built,
  onSet
}: {
  unmanaged: Unmanaged[];
  bosses: string[];
  officer: boolean;
  at: UnmanagedAt;
  onAt: (at: UnmanagedAt) => void;
  built: (itemId: number, track: Track) => boolean;
  onSet: (itemId: number, track: Track) => void;
}) {
  const bossId = useId();
  const missing = new Map(unmanaged.map((u) => [u.item.itemId, u.missing]));
  // By slot, or by boss then slot, as on the item list (Kat, 2026-10-23).
  const groups = sections(
    unmanaged.map((u) => u.item),
    { search: '', boss: at.boss, hideEmpty: false }
  );
  const tabs = withAll(groups, at.boss);
  const tab = openSlot(tabs, at.slot);
  // Built and not saved: the same ring as the item list's slots.
  const unsaved = new Set(
    unmanaged.filter((u) => u.missing.some((t) => built(u.item.itemId, t))).map((u) => u.item.itemId)
  );
  return (
    <div className="priority-split">
      <div className="priority-by-slot">
        <PrioritySlotTabs groups={tabs} chosen={tab} unsaved={unsaved} onChoose={(slot) => onAt({ ...at, slot })} />
        <div className="priority-slot-body">
          <p className="text-muted">
            {unmanaged.length} {unmanaged.length === 1 ? 'item has' : 'items have'} no order saved on one track or both.
          </p>
          <div className="priority-list-filters priority-unmanaged-filters">
            <label className="visually-hidden" htmlFor={bossId}>
              Boss
            </label>
            <select
              id={bossId}
              className="select"
              value={at.boss}
              onChange={(e) => onAt({ ...at, boss: e.target.value })}
            >
              <option value="">All bosses</option>
              {bosses.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div {...slotPanel(tab!)}>
            {slotGroups(groups, tab).map((g) => (
              <div key={g.label} className="priority-section">
                {tab === ALL && <h2 className="priority-section-title">{g.label}</h2>}
                <ul>
                  {g.items.map((i) => {
                    const tracks = missing.get(i.itemId)!;
                    return (
                      <li key={i.itemId} className="priority-unmanaged-row">
                        <ItemLink link={i.link}>{i.name}</ItemLink>
                        <span className="text-muted priority-unmanaged-what">
                          {tracks.length === 2 ? 'No order on either track' : `No ${TRACK_LABEL[tracks[0]!]} order`}
                          {tracks
                            .filter((t) => built(i.itemId, t))
                            .map((t) => (
                              <span key={t} className="priority-built-note">
                                ; {TRACK_LABEL[t]} order built, not saved
                              </span>
                            ))}
                        </span>
                        {officer &&
                          tracks.map((t) => (
                            <button
                              key={t}
                              type="button"
                              className={built(i.itemId, t) ? 'button button-primary' : 'button'}
                              aria-label={`${built(i.itemId, t) ? 'Review' : 'Set'} ${TRACK_LABEL[t]} for ${i.name}`}
                              onClick={() => onSet(i.itemId, t)}
                            >
                              {built(i.itemId, t) ? 'Review' : 'Set'} {TRACK_LABEL[t]}
                            </button>
                          ))}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Build every order (#2231 part 2, team plan): Suggest order for each item
// with no order on the track, rare items, then weapons, trinkets and tier, with the #1
// spots spread out, loaded as unsaved orders (Kat, 2026-12-21) for an officer
// to open, check and save. Items already set, or open unsaved, are left alone.
function BuildOrders({
  teamId,
  season,
  track,
  data,
  players,
  unmanaged,
  drafts,
  gainOf,
  catalog,
  onBuilt
}: {
  teamId: number;
  season: string;
  track: Track;
  data: PriorityData;
  players: PlayerRow[];
  unmanaged: Unmanaged[];
  drafts: Record<string, Draft>;
  gainOf: GainOf | null;
  catalog: CatalogItem[];
  onBuilt: (built: Record<string, Draft>) => void;
}) {
  const { announce } = useStatus();
  const calc = usePriorityCalc(teamId);
  const build = useBuildOrders(teamId);
  if (calc.data?.plan !== true) return null;
  const roleLines = calc.data.calc.roleLines;
  const onTrack = unmanaged.filter((u) => u.missing.includes(track));
  const todo = buildOrderOf(
    onTrack.filter((u) => !drafts[draftKey(u.item.itemId, track)]).map((u) => u.item),
    data,
    catalog
  );
  // Built (or opened) and not saved yet: stays up until each one is saved.
  const waiting = onTrack.length - todo.length;
  if (todo.length === 0 && waiting === 0) return null;
  const label = TRACK_LABEL[track];

  const run = () =>
    build.mutate(
      {
        season,
        track,
        items: todo.map((i) => ({ itemId: i.itemId, gains: simGainsFor(players, gainOf, i.itemId, track) }))
      },
      {
        onSuccess: (rows) => {
          const roles = new Map(players.map((p) => [p.id, perfRole(p.classes_specs?.role)]));
          const roleOf = (id: number) => roles.get(id) ?? 'dps';
          const tokens = new Set(data.tierPieces.map((t) => t.token_item_id));
          const before = todo
            .map((i) => {
              const r = rows.get(i.itemId) ?? [];
              const order = roleLines
                ? mergeRoleLines(r, roleLineBlock(players, tokens.has(i.itemId)))
                : r.map((x) => x.player_id);
              return { itemId: i.itemId, order };
            })
            .filter((b) => b.order.length > 0);
          const open = Object.entries(drafts)
            .filter(([key]) => key.endsWith(`|${track}`))
            .map(([, d]) => d.order);
          const built = spreadFirsts(before, startingFirsts([...savedOrders(data, track), ...open], roleOf), roleOf);
          const next: Record<string, Draft> = {};
          for (const [itemId, order] of built) {
            const scores: Draft['scores'] = {};
            for (const r of rows.get(itemId) ?? [])
              scores[r.player_id] = { score: r.weighted_total, label: r.status_label ?? '' };
            next[draftKey(itemId, track)] = {
              order,
              locked: [],
              scores,
              again: true,
              note: 'Built by Build every order. Not saved yet.'
            };
          }
          onBuilt(next);
          const empty = todo.length - built.size;
          if (built.size === 0) {
            announce(
              'success',
              `Nobody has marked any of these ${todo.length} items BiS, so there was nothing to build.`
            );
            return;
          }
          announce(
            'success',
            `Built ${built.size} ${label} ${built.size === 1 ? 'order' : 'orders'}. Not saved yet: open each item, check it and save.` +
              (empty
                ? ` ${empty} ${empty === 1 ? 'item has' : 'items have'} nobody who marked it BiS, so ${empty === 1 ? 'it was' : 'they were'} left alone.`
                : '')
          );
        },
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <div className="priority-build">
      {waiting > 0 && (
        <p className="priority-built-waiting">
          <strong>
            {waiting} {label} {waiting === 1 ? 'order' : 'orders'} not saved yet.
          </strong>{' '}
          Press Review on each one below, check it and save it.
        </p>
      )}
      {todo.length > 0 && (
        <>
          <button type="button" className="button" disabled={build.isPending} onClick={run}>
            {build.isPending ? 'Building…' : `Build every ${label} order`}
          </button>
          <span className="text-muted">
            Fills in the {todo.length} {todo.length === 1 ? 'item' : 'items'} with no {label} order yet: rare items
            first, then weapons, trinkets and tier, with the #1 spots spread out. Nothing saves until you open an item
            and save it.
          </span>
        </>
      )}
    </div>
  );
}

// The track and its RCLootCouncil string, beside the page's title.
function TrackControls({
  teamId,
  season,
  track,
  onTrack
}: {
  teamId: number;
  season: string;
  track: Track;
  onTrack: (track: Track) => void;
}) {
  const { announce } = useStatus();
  const exported = useExportString(teamId);
  const stringId = useId();
  const pickTrack = (t: Track) => {
    // A string made for the other track must not stay on screen to be copied.
    if (t !== track) exported.reset();
    onTrack(t);
  };
  const copy = () =>
    navigator.clipboard.writeText(exported.data ?? '').then(
      () => announce('success', "Copied. Paste it into the addon's Import box in game."),
      () => announce('error', 'Could not copy. Select the string and copy it by hand.')
    );

  return (
    <>
      <div className="priority-track" role="group" aria-label="Track">
        {(['Hero', 'Myth'] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`priority-track-option priority-track-${t === 'Myth' ? 'mythic' : 'heroic'}`}
            aria-pressed={track === t}
            onClick={() => pickTrack(t)}
          >
            {TRACK_LABEL[t]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="button button-primary"
        disabled={exported.isPending}
        onClick={() =>
          exported.mutate({ season, track }, { onError: (error) => announce('error', errorMessage(error)) })
        }
      >
        {exported.isPending ? 'Generating…' : `Generate ${TRACK_LABEL[track]} string`}
      </button>
      {exported.data && (
        <div className="priority-export">
          <label htmlFor={stringId}>RCLootCouncil string, {TRACK_LABEL[track]}</label>
          <input id={stringId} className="input priority-string" readOnly value={exported.data} />
          <button type="button" className="button" onClick={() => void copy()}>
            Copy
          </button>
        </div>
      )}
    </>
  );
}

function GearControls({
  teamId,
  seasonName,
  players,
  data
}: {
  teamId: number;
  seasonName: string;
  players: PlayerRow[];
  data: PriorityData;
}) {
  const { announce } = useStatus();
  const runs = useGearRuns();
  const refresh = useRefreshGear(teamId);
  const tiers = useSyncTierCounts(teamId);
  const [progress, setProgress] = useState<string | null>(null);
  const status = runs.data ? gearStatus(runs.data.cron, runs.data.byHand) : null;

  const syncTiers = () => {
    // With no tier tokens for the season every count would come out 0, and
    // writing that over each raider's real count is silent damage (#1108).
    if (!data.tierPieces.length) {
      announce('error', `Not synced: no tier tokens are set up for ${seasonName} yet.`);
      return;
    }
    tiers.mutate(
      { players, pieces: data.tierPieces, onProgress: (done, total) => setProgress(`Syncing ${done} of ${total}…`) },
      {
        onSuccess: ({ synced, skipped }) =>
          announce('success', `${synced} synced${skipped ? `, ${skipped} skipped (no Raider.IO data)` : ''}.`),
        onError: (error) => announce('error', errorMessage(error)),
        onSettled: () => setProgress(null)
      }
    );
  };

  return (
    <div className="priority-gear">
      <button
        type="button"
        className="button"
        disabled={refresh.isPending}
        onClick={() =>
          refresh.mutate(undefined, {
            onSuccess: ({ synced, skipped }) => announce('success', `${gearReadCounts(synced, skipped)}.`),
            onError: (error) => announce('error', errorMessage(error))
          })
        }
      >
        {refresh.isPending ? 'Refreshing…' : 'Refresh equipped gear'}
      </button>
      <button type="button" className="button" disabled={tiers.isPending} onClick={syncTiers}>
        {progress ?? 'Sync tier counts'}
      </button>
      <span className={status?.warn ? 'priority-gear-status warn' : 'priority-gear-status text-muted'}>
        {runs.isError ? 'Could not load the last gear read.' : status?.text}
      </span>
    </div>
  );
}

function ItemList({
  items,
  bosses,
  picked,
  players,
  unsaved,
  flagged,
  wishlist,
  onPick
}: {
  items: PriorityItem[];
  bosses: string[];
  picked: number | null;
  players: PlayerRow[];
  unsaved: ReadonlySet<number>;
  flagged: ReadonlySet<number>;
  wishlist: boolean;
  onPick: (id: number) => void;
}) {
  const [search, setSearch] = useState('');
  const [boss, setBoss] = useState('');
  const [hideEmpty, setHideEmpty] = useState(false);
  const searchId = useId();
  const bossId = useId();
  const byId = new Map(players.map((p) => [p.id, p]));
  // One slot at a time, as in the wishlist editor (#1602). The tabs are the
  // slots the boss filter and Hide empty leave; a search looks across them all.
  const groups = sections(items, { search: '', boss, hideEmpty });
  const tabs = withAll(groups, boss);
  const pickedTab = slotTabOf(items, picked);
  const [tab, setChosen] = useSlotTab(tabs, pickedTab ?? 'Head');
  // An item picked from elsewhere (Needs a look, Contested) opens its slot.
  const [lastPicked, setLastPicked] = useState(picked);
  if (picked !== lastPicked) {
    setLastPicked(picked);
    if (pickedTab) setChosen(pickedTab);
  }
  const searching = search.trim() !== '';
  const shown = searching ? sections(items, { search, boss, hideEmpty }) : slotGroups(groups, tab);

  // Choosing a slot leaves a search, which looks across them all.
  const chooseSlot = (label: string) => {
    setSearch('');
    setChosen(label);
  };

  return (
    <nav className="priority-list" aria-label="Items">
      {groups.length > 0 && (
        <PrioritySlotTabs
          groups={tabs}
          chosen={searching ? null : tab}
          unsaved={unsaved}
          flagged={flagged}
          onChoose={chooseSlot}
        />
      )}
      <div className="priority-slot-body">
        <label className="visually-hidden" htmlFor={searchId}>
          Search items
        </label>
        <input
          id={searchId}
          className="input"
          type="search"
          placeholder="Search items"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="priority-list-filters">
          <label className="visually-hidden" htmlFor={bossId}>
            Boss
          </label>
          <select id={bossId} className="select" value={boss} onChange={(e) => setBoss(e.target.value)}>
            <option value="">All bosses</option>
            {bosses.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <label className="priority-hide-empty">
            <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} /> Hide empty
          </label>
        </div>
        {shown.length === 0 ? (
          <p className="text-muted">
            {items.length
              ? 'No items match.'
              : wishlist
                ? 'No raid items for this season yet.'
                : 'No priority lists saved for this track yet.'}
          </p>
        ) : (
          <div {...(searching ? {} : slotPanel(tab!))}>
            {shown.map((s) => (
              <div key={s.label} className="priority-section">
                {(searching || tab === ALL) && <h2 className="priority-section-title">{s.label}</h2>}
                <ul>
                  {s.items.map((i) => (
                    // A link can't sit inside a button, so the name and the button
                    // are neighbours; the button is stretched over the whole row.
                    <li key={i.itemId} className="priority-pick">
                      <span className="priority-pick-name">
                        <ItemLink link={i.link} onPick={() => onPick(i.itemId)}>
                          {i.name}
                        </ItemLink>
                        {i.stats && <StatPills stats={i.stats} />}
                      </span>
                      <button
                        type="button"
                        className="priority-pick-open"
                        aria-current={i.itemId === picked ? 'true' : undefined}
                        onClick={() => onPick(i.itemId)}
                      >
                        <span className="visually-hidden">{i.name},</span>{' '}
                        {unsaved.has(i.itemId) && <span className="priority-unsaved">Not saved</span>}
                        {flagged.has(i.itemId) && (
                          <>
                            <span className="priority-dot" aria-hidden="true" />
                            <span className="visually-hidden">Needs a look </span>
                          </>
                        )}
                        {wishlist ? (
                          <WantCount bis={i.bis ?? 0} sidegrade={i.ranked.length - (i.bis ?? 0)} />
                        ) : (
                          <FirstInLine player={byId.get(i.ranked[0]!)} ranked={i.ranked.length} />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}

// Who is #1 on an item, in their class color, and how many are ranked.
function FirstInLine({ player, ranked }: { player: PlayerRow | undefined; ranked: number }) {
  if (!ranked) return <span className="text-dim priority-item-count">Nobody ranked</span>;
  const name = player ? player.nickname?.trim() || player.name_realm.split('-')[0] : 'left the roster';
  const klass = player?.classes_specs?.class;
  return (
    <>
      <span className="priority-first">
        <span className="visually-hidden">#1</span>{' '}
        <span style={klass ? { color: classColor(klass) } : undefined}>{name}</span>
      </span>{' '}
      <span className="priority-item-count">{ranked} ranked</span>
    </>
  );
}

const WantCount = ({ bis, sidegrade }: { bis: number; sidegrade: number }) =>
  bis + sidegrade ? (
    <span className="priority-item-count">
      {[bis && `${bis} BiS`, sidegrade && `${sidegrade} Sidegrade`].filter(Boolean).join(', ')}
    </span>
  ) : (
    <span className="text-dim priority-item-count">Nobody yet</span>
  );

const slotTabOf = (items: PriorityItem[], id: number | null) => {
  const item = id === null ? undefined : items.find((i) => i.itemId === id);
  return item ? slotTab(item.slot) : null;
};

type SlotGroup = { label: string; items: { itemId: number }[] };
const NONE: ReadonlySet<number> = new Set();

// With a boss picked, an All tab first shows everything that boss drops at
// once, under slot headings (Kat, 2026-10-23). Without one there is no All:
// every item at once is the long list the tabs replaced.
const ALL = 'All';
const withAll = <G extends SlotGroup>(groups: G[], boss: string): SlotGroup[] =>
  boss && groups.length > 1 ? [{ label: ALL, items: groups.flatMap((g) => g.items) }, ...groups] : groups;
const slotGroups = <G extends SlotGroup>(groups: G[], tab: string | null) =>
  tab === ALL ? groups : groups.filter((g) => g.label === tab);
// The open slot: the one chosen if it has items, else the first that does.
// Head opens first (Kat, 2026-10-23).
function useSlotTab(groups: SlotGroup[], initial = 'Head') {
  const [chosen, setChosen] = useState(initial);
  return [openSlot(groups, chosen), setChosen, chosen] as const;
}
const openSlot = (groups: SlotGroup[], chosen: string) =>
  groups.find((g) => g.label === chosen)?.label ?? groups[0]?.label ?? null;
type UnmanagedAt = { slot: string; boss: string };

// The slots down the left of the item list, Unmanaged and Notes (#1769), or
// in one scrolling row on a narrow screen. On the item list each carries the
// page's own marks, so a slot with work left shows without opening it: a ring
// for not saved, and how many items need a look.
function PrioritySlotTabs({
  groups,
  chosen,
  unsaved = NONE,
  flagged = NONE,
  onChoose
}: {
  groups: SlotGroup[];
  chosen: string | null;
  unsaved?: ReadonlySet<number>;
  flagged?: ReadonlySet<number>;
  onChoose: (label: string) => void;
}) {
  const tabs = groups.map((g) => {
    const needsLook = g.items.filter((it) => flagged.has(it.itemId)).length;
    const notSaved = g.items.some((it) => unsaved.has(it.itemId));
    return {
      label: g.label,
      after: (
        <>
          {notSaved && <span className="priority-slot-unsaved" aria-hidden="true" title="Not saved" />}
          {needsLook > 0 && (
            <span className="priority-slot-look" aria-hidden="true">
              {needsLook}
            </span>
          )}
        </>
      ),
      said:
        (notSaved ? ', not saved' : '') +
        (needsLook ? `, ${needsLook} ${needsLook === 1 ? 'needs' : 'need'} a look` : '')
    };
  });
  const strip = <SlotTabs tabs={tabs} chosen={chosen} onChoose={onChoose} />;
  if (flagged === NONE) return strip;
  // Says what the numbers are. It keeps its place when there are none, so
  // saving the last one doesn't move the slots. Screen readers hear it per slot.
  return (
    <div className="priority-slots">
      <span className="priority-slots-key" aria-hidden="true" data-empty={flagged.size === 0 || undefined}>
        Needs a look
      </span>
      {strip}
    </div>
  );
}

// The Wishlist system's right side (#1564): who marked the item, with their
// note and the best copy they already have. Officers decide; no numbers.
function WantsPanel({ item, items, rows }: { item: PriorityItem | null; items: PriorityItem[]; rows: WantRow[] }) {
  if (!item) {
    const wanted = items.filter((i) => i.ranked.length > 0).length;
    return (
      <div className="priority-panel priority-panel-empty">
        <h2 className="section-title">Pick an item to see who wants it</h2>
        <p className="text-muted">
          {items.length} {items.length === 1 ? 'item' : 'items'}, {wanted} on someone’s wishlist. Raiders are listed by
          their mark, BiS then Sidegrade, and nobody is ranked.
        </p>
      </div>
    );
  }
  return (
    <section className="priority-panel" aria-labelledby="priority-item-title">
      <div className="priority-panel-head">
        <ItemHeading item={item} />
      </div>
      {rows.length === 0 ? (
        <p className="text-muted priority-panel-body">Nobody has marked this item BiS or Sidegrade.</p>
      ) : (
        <ul className="priority-ranks priority-wants" aria-label={`Who wants ${item.name}`}>
          {rows.map((r) => (
            <li key={r.playerId} className="priority-rank">
              <span className="priority-rank-name" style={r.className ? { color: classColor(r.className) } : undefined}>
                {r.name}
              </span>
              <span className="priority-rank-role">{r.role ?? ''}</span>
              <span className={r.mark === 'bis' ? 'priority-mark priority-mark-bis' : 'priority-mark'}>
                {MARK_LABEL[r.mark!]}
              </span>
              {(r.has || r.otherBis.length > 0) && (
                <span className="priority-flags">
                  {r.has && <span className="priority-flag priority-flag-good">Has {r.has}</span>}
                  {r.otherBis.length > 0 && (
                    <span className="priority-flag priority-flag-warn">
                      Has BiS {pairedNoun(item.slot)}: {r.otherBis.join(', ')}
                    </span>
                  )}
                </span>
              )}
              {r.note && <p className="priority-note-text">{r.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ItemHeading({ item }: { item: PriorityItem }) {
  return (
    <div>
      <h2 id="priority-item-title" className="priority-panel-title">
        <ItemLink link={item.link}>{item.name}</ItemLink>
      </h2>
      <p className="text-muted priority-panel-sub">
        {item.slot}
        {item.stats && (
          <>
            {' · '}
            <StatPills stats={item.stats} />
          </>
        )}
        {item.boss && ` · ${item.boss}`}
      </p>
    </div>
  );
}

function ItemPanel({
  item,
  track,
  data,
  players,
  catalog,
  gainOf
}: {
  item: PriorityItem;
  track: Track;
  data: PriorityData;
  players: PlayerRow[];
  catalog: CatalogItem[];
  gainOf: GainOf | null;
}) {
  const rows = rankedRows(item, track, data, players, catalog);
  const sidegrade = sidegradeNames(item, data, players);
  return (
    <section className="priority-panel" aria-labelledby="priority-item-title">
      <div className="priority-panel-head">
        <ItemHeading item={item} />
        <span className={`difficulty difficulty-${track === 'Myth' ? 'mythic' : 'heroic'}`}>{TRACK_LABEL[track]}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-muted priority-panel-body">Nobody is ranked on this item for {TRACK_LABEL[track]}.</p>
      ) : (
        <ol className="priority-ranks" aria-label={`${item.name}, ${TRACK_LABEL[track]} order`}>
          {rows.map((r) => (
            <li key={r.playerId} className="priority-rank">
              <span className="priority-rank-num">{r.rank}</span>
              <span className="priority-rank-name" style={r.className ? { color: classColor(r.className) } : undefined}>
                {r.name}
              </span>
              <span className="priority-rank-role">{r.role ?? ''}</span>
              <span className={r.mark === 'bis' ? 'priority-mark priority-mark-bis' : 'priority-mark'}>
                {r.mark ? (MARK_LABEL[r.mark] ?? r.mark) : <span className="text-dim">No mark</span>}
                {gainOf && <TrackGainText gain={gainOf(r.playerId, item.itemId, track)} />}
              </span>
              <span className="priority-flags">
                {r.left && <span className="priority-flag">Left the roster</span>}
                {r.received && <span className="priority-flag priority-flag-good">Received {TRACK_LABEL[track]}</span>}
                {r.otherBis.length > 0 && (
                  <span className="priority-flag priority-flag-warn">
                    Has BiS {pairedNoun(item.slot)}: {r.otherBis.join(', ')}
                  </span>
                )}
                <ConflictFlags row={r} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {sidegrade.length > 0 && (
        <p className="text-muted priority-panel-body priority-sidegrade">
          Sidegrade, not ranked: {sidegrade.join(', ')}
        </p>
      )}
    </section>
  );
}

// -- Sims (#1443 part 2) ----------------------------------------------------

export type GainOf = (playerId: number, itemId: number, track: Track) => TrackGain;

// A raider's gain for an item: a tier token's is the piece it becomes for
// their class (Kat: "a token shows the value of what it becomes").
export function simLookup(
  sims: TeamSim[],
  settings: SimSettings,
  data: PriorityData,
  catalog: CatalogItem[],
  players: PlayerRow[]
): GainOf {
  const wowOf = new Map(catalog.map((i) => [i.id, i.wow_item_id ?? null]));
  const classOf = new Map(players.map((p) => [p.id, p.classes_specs?.class ?? null]));
  return trackGains(sims, settings, rosterSpecOf(players), (playerId, itemId) => {
    const piece = data.tierPieces.find((t) => t.token_item_id === itemId && t.class === classOf.get(playerId));
    return piece ? (piece.resolved?.wow_item_id ?? null) : (wowOf.get(itemId) ?? null);
  });
}

// The spec a raider is on the roster as: its sim is the one that counts (#1916).
function rosterSpecOf(players: PlayerRow[]) {
  const specOf = new Map(
    players.flatMap((p) =>
      p.classes_specs?.class && p.classes_specs.spec
        ? [[p.id, { className: p.classes_specs.class, spec: p.classes_specs.spec }] as const]
        : []
    )
  );
  return (playerId: number) => specOf.get(playerId) ?? null;
}

function MissingSimsList({
  missing,
  track,
  needed
}: {
  missing: MissingSim<PlayerRow>[];
  track: Track;
  needed: boolean;
}) {
  const label = DIFFICULTY_LABELS[TRACK_DIFFICULTY[track]];
  return (
    <section className="priority-missing-sims" aria-labelledby="missing-sims-title">
      <h2 id="missing-sims-title" className="card-title">
        Missing {label} sims
      </h2>
      {!needed ? (
        <p className="text-muted">The team doesn’t need {label} sims. Change it on Settings &gt; Loot &gt; Sims.</p>
      ) : missing.length === 0 ? (
        <p className="text-muted">Everyone on the roster has an up-to-date {label} sim.</p>
      ) : (
        <>
          <p className="text-muted">
            Raiders add a Raidbots droptimizer or QE Live upgrade report on their profile’s Wishlist tab.
          </p>
          <ul className="priority-missing-list">
            {missing.map(({ player, reason }) => (
              <li key={player.id}>
                <span
                  className="priority-rank-name"
                  style={player.classes_specs?.class ? { color: classColor(player.classes_specs.class) } : undefined}
                >
                  {player.nickname?.trim() || player.name_realm.split('-')[0]}
                </span>
                <span className="text-muted">{reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
