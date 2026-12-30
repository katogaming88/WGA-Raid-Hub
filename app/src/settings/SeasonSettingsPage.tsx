import { useState } from 'react';
import { usePageCan } from '../auth/access';
import { useTeam } from '../data/address';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { useCurrentSeason } from '../profile/useProfile';
import {
  defaultZoneIndex,
  newestHistoryIndex,
  normalizeRaids,
  perfZoneGroups,
  seasonPerfFetchedText,
  type SettingsHistoryEntry
} from './settings';
import {
  useGeneralSettings,
  useSeasonHistorySettings,
  useSeasonPerfFetch,
  useSeasonPerfFetchedCount,
  useSaveSeasonView,
  useSeasonViewOptions,
  type GeneralSettings
} from './useSettings';
import { bothQueries } from '../data/query';
import { SettingRow, SettingsGroup, SettingsGroups } from './SettingRows';
import { SignupsSection } from './SignupSettingsPage';
import { WishlistEditingSection } from './WishlistEditingCard';
import './settings.css';

// Settings > Season (#1357, #1735): everything about seasons on one page.
// Season View (from General) and Signups, then the Season History list ported
// from tab-season.js's History sub-tab. Closing a season stays in Danger zone
// (#1103's decision).
export function SeasonSettingsPage() {
  const team = useTeam();
  const view = bothQueries(useGeneralSettings(team.id), useSeasonViewOptions());
  const query = useSeasonHistorySettings(team.id);

  return (
    <section className="page settings-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Season settings</h1>
      </div>
      <SettingsGroups>
        <SignupsSection />
        <SettingsGroup title="Wishlists and planning">
          <WishlistEditingSection />
          <DataState query={view} label="season view">
            {([settings, options]) => <SeasonViewRow teamId={team.id} settings={settings} options={options} />}
          </DataState>
        </SettingsGroup>
        <SettingsGroup title="Season history">
          <DataState query={query} label="season history">
            {(history) => <SeasonHistory teamId={team.id} history={history} />}
          </DataState>
        </SettingsGroup>
      </SettingsGroups>
    </section>
  );
}

function SeasonViewRow({
  teamId,
  settings,
  options
}: {
  teamId: number;
  settings: GeneralSettings;
  options: string[];
}) {
  const { announce } = useStatus();
  const saved = settings.seasonView ?? '';
  const [value, setValue] = useState(saved);
  const save = useSaveSeasonView(teamId);

  const onSave = () =>
    save.mutate(value || null, {
      onSuccess: () => announce('success', value ? 'Saved!' : 'Cleared.'),
      onError: (error) => announce('error', errorMessage(error))
    });

  return (
    <SettingRow
      title="Season View"
      hint="The season Loot priority shows, and the wishlist you see on a raider’s profile. Live season follows the raid on its own. It doesn’t change which wishlists raiders edit, or signups."
      save={{ changed: value !== saved, pending: save.isPending, onSave }}
    >
      <select aria-label="Season view" className="select" value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Live season (current)</option>
        {options.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </SettingRow>
  );
}

function SeasonHistory({ teamId, history }: { teamId: number; history: SettingsHistoryEntry[] }) {
  if (!history.length) return <p className="text-muted set-note">No season closed for this team yet.</p>;

  const newest = newestHistoryIndex(history);

  return (
    <>
      <p className="text-muted set-note">
        The seasons this team has closed. On the newest one, fetch its Warcraft Logs performance once at the start of
        the next season: Heroic priority uses it until the season has raid logs of its own.
      </p>
      <div className="settings-history-list">
        {history
          .map((entry, i) => ({ entry, i }))
          .reverse()
          .map(({ entry, i }) => (
            <SeasonHistoryRow key={i} teamId={teamId} entry={entry} index={i} showPerfFetch={i === newest} />
          ))}
      </div>
    </>
  );
}

function SeasonHistoryRow({
  teamId,
  entry,
  index,
  showPerfFetch
}: {
  teamId: number;
  entry: SettingsHistoryEntry;
  index: number;
  showPerfFetch: boolean;
}) {
  const [showRoster, setShowRoster] = useState(false);
  const raidCount = entry.raids?.length ?? 0;

  return (
    <div className="settings-history-row">
      <div className="settings-history-header">
        <div>
          <strong>{entry.name || '(unnamed)'}</strong>
          {raidCount > 0 && (
            <span className="text-muted settings-history-raids">
              ({raidCount} raid{raidCount !== 1 ? 's' : ''})
            </span>
          )}
        </div>
        {!!entry.roster?.length && (
          <button type="button" className="button" onClick={() => setShowRoster((v) => !v)}>
            {showRoster ? 'Hide roster' : 'View roster'}
          </button>
        )}
      </div>
      {showRoster && entry.roster && (
        <table className="settings-roster-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Role</th>
              <th>Status</th>
              <th>Join date</th>
              <th>Attendance</th>
            </tr>
          </thead>
          <tbody>
            {entry.roster.map((p, i) => (
              <tr key={i}>
                <td>{p.nameRealm}</td>
                <td>{p.role || '-'}</td>
                <td>{p.isBench ? 'Bench' : p.isTrial ? 'Trial' : 'Roster'}</td>
                <td>{p.joinDate || '-'}</td>
                <td>{p.attendance || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {showPerfFetch && <SeasonPerfFetchRow teamId={teamId} entry={entry} historyIndex={index} />}
    </div>
  );
}

function SeasonPerfFetchRow({
  teamId,
  entry,
  historyIndex
}: {
  teamId: number;
  entry: SettingsHistoryEntry;
  historyIndex: number;
}) {
  const { announce } = useStatus();
  const raids = normalizeRaids(entry.raids ?? []);
  const groups = perfZoneGroups(raids);
  const [zoneId, setZoneId] = useState(() => groups[defaultZoneIndex(groups)]?.zoneId ?? 0);
  const seasonCode = entry.code ?? null;
  const liveSeason = useCurrentSeason(teamId);
  const fetchedCount = useSeasonPerfFetchedCount(teamId, seasonCode);
  const fetchPerf = useSeasonPerfFetch(teamId);
  // The count opens to whoever may see the team's loot (#1699); to anyone
  // else it would always read as none.
  const { can } = usePageCan();

  if (!groups.length) return null;

  const onFetch = () => {
    if (!zoneId || !seasonCode) return;
    fetchPerf.mutate(
      { season: seasonCode, zoneId, liveSeasonCode: liveSeason.isSuccess ? liveSeason.data.code : null },
      {
        onSuccess: (result) => {
          announce(
            'success',
            `${result.updated} player(s) updated${result.noData ? `, ${result.noData} with no data` : ''}.`
          );
        },
        onError: (error) => announce('error', errorMessage(error))
      }
    );
  };

  return (
    <div className="settings-perf-fetch-row">
      <span className="text-muted">Warcraft Logs performance</span>
      <label className="visually-hidden" htmlFor={`perf-zone-select-${historyIndex}`}>
        Raid zone
      </label>
      <select
        id={`perf-zone-select-${historyIndex}`}
        className="select settings-perf-select"
        value={zoneId}
        onChange={(e) => setZoneId(Number(e.target.value))}
      >
        {groups.map((g, j) => (
          <option key={g.zoneId} value={g.zoneId}>
            {g.label || `Raid ${j + 1}`}
          </option>
        ))}
      </select>
      <button type="button" className="button" onClick={onFetch} disabled={fetchPerf.isPending}>
        {fetchPerf.isPending ? 'Fetching…' : 'Fetch performance'}
      </button>
      {can('viewLoot') && (
        <span className="text-muted">
          {fetchedCount.isSuccess ? seasonPerfFetchedText(fetchedCount.data) : 'Checking…'}
        </span>
      )}
    </div>
  );
}
