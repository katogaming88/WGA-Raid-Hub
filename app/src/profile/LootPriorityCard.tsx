import type { UseQueryResult } from '@tanstack/react-query';
import { DataState } from '../components/DataState';
import { ItemLink } from '../components/ItemLink';
import { bothQueries } from '../data/query';
import { latestSelfReceivedUpdate, lootPriority, sourceTag, type PriorityRow, type Standing } from './lootPriority';
import { useLootSettings } from '../settings/useSettings';
import { MarkReceivedButton } from './ProfileForms';
import { wishlistSummary } from './wishlist';
import { timeAgoLabel, type LootRow, type SeasonWindow } from './profile';
import {
  useCatalog,
  useItemRanks,
  useRaidZones,
  useRequestSettings,
  useSelfReceived,
  useTierTokens,
  useWishlist,
  useWishlistOf,
  type ProfilePlayer,
  type WishlistOwner
} from './useProfile';

// A read that may be switched off (nothing to ask yet) counts as an empty
// answer rather than as loading forever.
function orEmpty<T>(query: UseQueryResult<T[]>, enabled: boolean): UseQueryResult<T[]> {
  return enabled ? query : ({ ...query, isPending: false, isSuccess: true, isError: false, data: [] } as never);
}

export function LootPriorityCard({
  player,
  teamId,
  season,
  loot,
  own
}: {
  player: ProfilePlayer;
  teamId: number;
  season: UseQueryResult<SeasonWindow>;
  loot: UseQueryResult<LootRow[]>;
  // The signed-in raider's own character, which they can mark items received for.
  own: boolean;
}) {
  const settings = useRequestSettings(teamId);
  const canReport = own && settings.isSuccess && settings.data.reports;
  const system = useLootSettings(teamId);
  // Marks and no place in line (#1564).
  const wishlistTeam = system.isSuccess && system.data === 'wishlist';
  const wishlist = useWishlist(player.id);
  const catalog = useCatalog();
  const zones = useRaidZones();
  const selfReceived = useSelfReceived(player.id);
  const seasonCode = season.isSuccess ? season.data.code : null;
  const className = player.classes_specs?.class ?? null;
  const ranked = system.isSuccess && !wishlistTeam;
  const pickedIds =
    ranked && wishlist.isSuccess ? wishlist.data.filter((w) => w.status === 'bis').map((w) => w.item_id) : [];
  const ranksEnabled = seasonCode !== null && pickedIds.length > 0;
  const ranks = orEmpty(useItemRanks(teamId, seasonCode, pickedIds), ranksEnabled);
  const tiers = orEmpty(useTierTokens(seasonCode, className), seasonCode !== null && className !== null);

  const reads = bothQueries(
    bothQueries(bothQueries(season, wishlist), bothQueries(catalog, zones)),
    // The loot system first: until it is known, the card can't say whether ranks apply.
    bothQueries(system, bothQueries(bothQueries(ranks, tiers), bothQueries(loot, selfReceived)))
  );

  const updated = selfReceived.isSuccess ? timeAgoLabel(latestSelfReceivedUpdate(selfReceived.data)) : '';

  return (
    <section className="card profile-card" aria-labelledby="priority-title">
      <div className="priority-heading">
        <h2 id="priority-title" className="card-title">
          {wishlistTeam ? 'BiS and Sidegrade picks' : 'BiS List & Loot priority'}
        </h2>
        <p className="text-muted card-note">
          {wishlistTeam
            ? 'What this raider marked this season. Officers decide loot from the marks; nobody is ranked.'
            : 'Where this raider stands for each BiS pick this season.'}
        </p>
        {updated && <p className="priority-updated">Updated {updated}</p>}
      </div>
      <DataState query={reads} label="BiS list and personal loot priority">
        {([[[s, w], [c, z]], [, [[r, t], [l, sr]]]]) => (
          <PriorityTables
            player={player}
            canReport={canReport}
            wishlistTeam={wishlistTeam}
            rows={lootPriority({
              playerId: player.id,
              wishlist: w,
              catalog: c,
              zones: z,
              season: s,
              ranks: r,
              tierTokens: t,
              // An Off spec award is not received (#1561).
              loot: l.filter((row) => row.counted !== false),
              selfReceived: sr,
              wishlistTeam
            })}
          />
        )}
      </DataState>
    </section>
  );
}

function StandingCell({ standing }: { standing: Standing | undefined }) {
  if (!standing) {
    return (
      <span className="text-dim">
        <span aria-hidden="true">–</span>
        <span className="visually-hidden">Not ranked</span>
      </span>
    );
  }
  return (
    <span className={standing.rank === 1 ? 'standing standing-first' : 'standing'}>
      <span className="num">#{standing.rank}</span> <span className="standing-of">of {standing.of}</span>
    </span>
  );
}

type TableProps = { rows: PriorityRow[]; player: ProfilePlayer; canReport: boolean; wishlistTeam: boolean };

// A raider can mark dozens of items Sidegrade, so a Wishlist team's card
// (#1564) keeps those folded under the BiS picks.
function PriorityTables(props: TableProps) {
  const sidegrade = props.rows.filter((r) => r.mark === 'ok');
  return (
    <>
      <PriorityTable {...props} rows={props.rows.filter((r) => r.mark === 'bis')} caption="BiS picks" />
      {sidegrade.length > 0 && (
        <details className="priority-sidegrades">
          <summary>Sidegrade ({sidegrade.length})</summary>
          <PriorityTable {...props} rows={sidegrade} caption="Sidegrade picks" />
        </details>
      )}
    </>
  );
}

function PriorityTable({ rows, player, canReport, wishlistTeam, caption }: TableProps & { caption: string }) {
  if (!rows.length) {
    return <p className="text-muted card-note">No BiS picks on the wishlist for this season yet.</p>;
  }
  return (
    <div className="profile-table-wrap">
      <table className="profile-table priority-table">
        <caption className="visually-hidden">{wishlistTeam ? caption : 'Loot priority for each BiS pick'}</caption>
        <thead>
          <tr>
            <th scope="col" className="priority-slot">
              Slot
            </th>
            <th scope="col" className="priority-name">
              Item
            </th>
            {!wishlistTeam && (
              <>
                <th scope="col" className="priority-heroic">
                  Heroic
                </th>
                <th scope="col" className="priority-mythic">
                  Mythic
                </th>
              </>
            )}
            <th scope="col">Status</th>
            {/* Its own column so the buttons line up, whatever the status
                reads (#1195). Left out entirely when there is nothing to
                mark, rather than leaving an empty column on every row. */}
            {canReport && (
              <th scope="col" className="priority-action">
                <span className="visually-hidden">Mark received</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} data-placeholder={row.placeholder || undefined}>
              <td className="priority-slot">{row.slot}</td>
              <th scope="row" className="priority-name">
                <span className="priority-item">
                  <ItemLink link={row.link}>{row.item}</ItemLink>
                  {sourceTag(row.source) && (
                    <span className={`source-tag source-${row.source}`}>{sourceTag(row.source)}</span>
                  )}
                </span>
              </th>
              {!wishlistTeam && (
                <>
                  <td className="priority-heroic">
                    <StandingCell standing={row.ranks.find((r) => r.track === 'Heroic')} />
                  </td>
                  <td className="priority-mythic">
                    <StandingCell standing={row.ranks.find((r) => r.track === 'Mythic')} />
                  </td>
                </>
              )}
              <td className="priority-status">
                {row.received ? (
                  <span className="received">
                    <span className="received-label">Received</span>{' '}
                    {row.received.track && (
                      <span className={`difficulty difficulty-${row.received.track.toLowerCase()} received-track`}>
                        {row.received.track}
                      </span>
                    )}{' '}
                    <span className="received-detail">{row.received.detail}</span>
                  </span>
                ) : (
                  <span className="text-muted">Wanted</span>
                )}
              </td>
              {canReport && (
                <td className="priority-action">
                  {/* Until a Mythic copy is on file, as on the current site. */}
                  {row.received?.track !== 'Mythic' && <MarkReceivedButton player={player} row={row} />}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Counts the live tier, or on the Wishlist tab the season the editor below it
// shows (`seasonOf`), and names the season it counts by its stored name. On
// the Wishlist tab it waits for the reads that decide that season, so it never
// shows another season's count first, or in place of those reads failing.
export function WishlistSummaryCard(props: WishlistCountProps) {
  return (
    <section className="card profile-card" aria-labelledby="wishlist-title">
      <h2 id="wishlist-title" className="card-title">
        Wishlist
      </h2>
      <WishlistCount {...props} />
    </section>
  );
}

type WishlistCountProps = {
  player: ProfilePlayer;
  season: UseQueryResult<SeasonWindow>;
  // A signup's picks in place of the character's (#1609).
  owner?: WishlistOwner;
  seasonOf?: { reads: UseQueryResult<unknown>; code: string | null; name: string | null };
};

// The count on its own, for the Wishlist tab, where the line above it already
// names the season (`named` false).
export function WishlistCount({
  player,
  season,
  owner,
  seasonOf,
  named = true
}: WishlistCountProps & { named?: boolean }) {
  const reads = bothQueries(
    bothQueries(
      bothQueries(season, useWishlistOf(owner ?? { playerId: player.id })),
      bothQueries(useCatalog(), useRaidZones())
    ),
    // The Overview has nothing more to wait for.
    seasonOf ? seasonOf.reads : season
  );
  return (
    <DataState query={reads} label="the wishlist">
      {([[[s, w], [c, z]]]) => {
        const code = seasonOf ? seasonOf.code : s.code;
        const name = seasonOf ? seasonOf.name : s.name;
        const summary = wishlistSummary(w, c, z, code);
        const marks = [summary.bis > 0 && `${summary.bis} BiS`, summary.pass > 0 && `${summary.pass} Pass`].filter(
          Boolean
        );
        return (
          <p className="wishlist-summary">
            {named && code && <>{name}: </>}
            <strong className="num">
              {summary.bis + summary.pass} of {summary.total} slots done
            </strong>
            {marks.length > 0 && ` (${marks.join(', ')})`}
          </p>
        );
      }}
    </DataState>
  );
}
