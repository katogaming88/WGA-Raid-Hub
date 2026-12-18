import { useState } from 'react';
import { usePageCan } from '../auth/access';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { useTeam } from '../data/address';
import { bothQueries, readAll, useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { easternToday } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { currentSeason, visibleSeasons, type SeasonRow } from '../profile/profile';
import { useWishlistSettings } from '../profile/useProfile';
import { SettingRow } from './SettingRows';
import './settings.css';

// Settings > Season > Wishlist editing (#1823): the team leader opens and
// closes wishlist editing, one season at a time (#2206). Raiders edit their own
// wishlist only while it is open (My profile > Wishlist). set_team_season()
// closes the season that was open, ends the individual unlocks and writes the
// audit rows; passing only p_wishlist_open leaves signups as they are.
type WishlistSeason = SeasonRow & { hasRaid: boolean };
const useWishlistSeasons = () =>
  useSupabaseQuery<WishlistSeason[]>(['wishlist-season-options'], async (client) => {
    const [result, zones] = await Promise.all([
      client
        .from('seasons')
        .select('code, display_name, starts_at, ends_at')
        .order('starts_at', { nullsFirst: false })
        .order('position'),
      client.from('raid_zones').select('season')
    ]);
    const error = result.error ?? zones.error;
    if (error) return { data: null, error };
    const raided = new Set(((zones.data ?? []) as { season: string | null }[]).map((z) => z.season));
    return {
      data: visibleSeasons(result.data ?? [], easternToday()).map((s) => ({ ...s, hasRaid: raided.has(s.code) })),
      error: null
    };
  });

// The seasons a wishlist can be opened for: the ones whose raid has been added,
// the same list as Season view, so the priority page can always show it
// (#1928), from the live one on, since opening a finished season would close
// the one raiders use (#2206). Any other season already open stays listed so it
// can be closed.
export const wishlistSeasonOptions = (seasons: WishlistSeason[], openSeasons: string[]) => {
  const live = seasons.findIndex((s) => s.code === currentSeason(seasons)?.code);
  return seasons.filter((s, i) => (s.hasRaid && i >= live) || openSeasons.includes(s.code));
};

// How many raiders on the roster an officer has unlocked on their own.
const useWishlistUnlocks = (teamId: number) =>
  useSupabaseQuery<{ id: number }[]>(['wishlist-unlocks', teamId], (client) =>
    readAll<{ id: number }>((from, to) =>
      client
        .from('players')
        .select('id')
        .eq('team_id', teamId)
        .eq('wishlist_allowed', true)
        .is('archived_at', null)
        .order('id')
        .range(from, to)
    )
  );

function useSetWishlistOpen(teamId: number) {
  return useSupabaseMutation<null, { season: string; open: boolean }>(
    async (client, { season, open }) => {
      const result = await client.rpc('set_team_season', {
        p_team_id: teamId,
        p_season_code: season,
        p_wishlist_open: open
      });
      return { data: null, error: result.error };
    },
    {
      key: ['set-wishlist-open', teamId],
      refreshes: [
        ['wishlist-settings', teamId],
        ['wishlist-unlocks', teamId]
      ]
    }
  );
}

export function WishlistEditingSection() {
  const team = useTeam();
  const seasons = useWishlistSeasons();
  const settings = bothQueries(useWishlistSettings(team.id), useWishlistUnlocks(team.id));
  const { can } = usePageCan();
  return (
    <DataState query={seasons} label="seasons">
      {(list) => (
        <DataState query={settings} label="wishlist editing">
          {([s, unlocks]) => (
            <WishlistEditingRow
              teamId={team.id}
              all={list}
              seasons={wishlistSeasonOptions(list, s.openSeasons)}
              view={s.view}
              openSeasons={s.openSeasons}
              unlocked={unlocks.length}
              canEdit={can('leadTeam')}
            />
          )}
        </DataState>
      )}
    </DataState>
  );
}

function WishlistEditingRow({
  teamId,
  all,
  seasons,
  view,
  openSeasons,
  unlocked,
  canEdit
}: {
  teamId: number;
  all: WishlistSeason[];
  seasons: WishlistSeason[];
  view: string | null;
  openSeasons: string[];
  unlocked: number;
  canEdit: boolean;
}) {
  const { announce } = useStatus();
  const set = useSetWishlistOpen(teamId);
  const [picked, setPicked] = useState('');
  // Opens on the season the team is in now, else the last one listed.
  const fallback = currentSeason(seasons)?.code ?? seasons[seasons.length - 1]?.code ?? '';
  const code = seasons.some((s) => s.code === picked) ? picked : fallback;
  const season = seasons.find((s) => s.code === code);
  if (!season) return null;
  const isOpen = openSeasons.includes(season.code);
  // The other season, when that is the one open.
  const other = seasons.find((s) => s.code !== season.code && openSeasons.includes(s.code));
  const unlocks = `the individual unlock for ${unlocked} raider${unlocked === 1 ? '' : 's'}`;
  const opening = [other && 'closes it', unlocked > 0 && `ends ${unlocks}`].filter(Boolean);

  // Raiders are picking for one season while Loot priority shows another (#2204).
  const openNow = all.find((s) => openSeasons.includes(s.code));
  const shownCode = view ?? currentSeason(all)?.code;
  const shown = all.find((s) => s.code === shownCode);
  const differ = openNow && shown && openNow.code !== shown.code;

  const onToggle = (open: boolean) =>
    set.mutate(
      { season: season.code, open },
      {
        onSuccess: () =>
          announce(
            'success',
            [
              `${season.display_name} wishlists are ${open ? 'open' : 'closed'}.`,
              open && other && `${other.display_name}’s are closed.`,
              open && unlocked > 0 && `Ended ${unlocks}.`
            ]
              .filter(Boolean)
              .join(' ')
          ),
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <SettingRow
      title="Wishlist editing"
      hint={
        canEdit
          ? 'Raiders can edit their own wishlist while this is on.'
          : 'Raiders can edit their own wishlist while this is on. Only the team leader can turn wishlist editing on or off.'
      }
    >
      <select
        aria-label="Wishlist season"
        className="select"
        value={season.code}
        onChange={(e) => setPicked(e.target.value)}
      >
        {seasons.map((s) => (
          <option key={s.code} value={s.code}>
            {s.hasRaid ? s.display_name : `${s.display_name} (no raid yet)`}
          </option>
        ))}
      </select>
      {canEdit ? (
        <label className="set-choice">
          <input
            type="checkbox"
            checked={isOpen}
            disabled={set.isPending}
            onChange={(e) => onToggle(e.target.checked)}
          />
          Raiders can edit
        </label>
      ) : (
        <strong className={isOpen ? 'set-on' : 'text-muted'}>{isOpen ? 'On' : 'Off'}</strong>
      )}
      {!isOpen && (other || (canEdit && opening.length > 0)) && (
        <p className="text-muted set-full">
          {other && `${other.display_name} is open now. `}
          {canEdit && `Turning this on ${opening.join(' and ')}.`}
        </p>
      )}
      {differ && (
        <p className="text-muted set-full">
          Raiders can edit their {openNow.display_name} wishlists. Loot priority shows {shown.display_name}, so it
          won&rsquo;t list those picks until Season View is on {openNow.display_name}.{' '}
          {view
            ? `Season View stays on ${shown.display_name} until someone changes it.`
            : all.indexOf(openNow) > all.indexOf(shown) &&
              `On Live season that happens by itself when ${openNow.display_name} starts.`}
        </p>
      )}
      {!season.hasRaid && (
        <p className="text-muted set-full">
          This season&rsquo;s raid hasn&rsquo;t been added yet, so wishlists saved here don&rsquo;t show on the priority
          page. Turn it off, and open it again once the raid is in.
        </p>
      )}
    </SettingRow>
  );
}
