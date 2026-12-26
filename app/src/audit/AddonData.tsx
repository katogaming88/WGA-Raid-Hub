import { easternDate, isoDateShort, localTimeZoneNote } from '../lib/dates';
import { ago, type AuditRaider } from './audit';
import type { GameData, GamePart } from './gameData';

// The pieces that show what the Raid Hub addon sent (#1444), shared by the
// audit's tabs and the opened raider.

// How old a part is and whether it came by way of someone else's addon. No data
// says so in words: it is not a zero.
export function AddonAge({ part, game, now }: { part: GamePart<unknown> | null; game: GameData; now: Date }) {
  if (!part) return <span className="text-muted">{game.newest ? 'Not sent yet' : 'No addon data'}</span>;
  return (
    <span className="text-muted">
      {ago(part.seenAt, now)}
      {part.relayed && ' · relayed'}
    </span>
  );
}

export function VaultPick({ game }: { game: GameData }) {
  if (!game.vault) return <span className="text-muted">{game.newest ? 'Not seen this week' : 'No addon data'}</span>;
  const items = game.vault.data;
  const pick = items.find((i) => i.picked);
  if (pick)
    return (
      <>
        {pick.name} {pick.ilvl !== null && <span className="audit-strong">{pick.ilvl}</span>}
      </>
    );
  if (!items.length) return <span className="text-muted">No items seen</span>;
  return (
    <span data-tip={items.map((i) => `${i.name}${i.ilvl === null ? '' : ` ${i.ilvl}`}`).join(', ')}>
      {items.length} offered, no pick seen
    </span>
  );
}

// What "relayed" means, under each table that shows it.
export const AddonNote = () => (
  <>
    Relayed: it came through a guildmate&rsquo;s addon, not from that raider&rsquo;s own upload. {localTimeZoneNote()}
  </>
);

// Rolls are only known once the addon has sent anything at all; none since
// then is a real zero.
export const rollCount = (game: GameData) => game.rolls?.data.length ?? (game.newest ? 0 : null);

// A roll belongs to its raid night, as an award does, so it is the Eastern date.
const day = (iso: string) => (iso ? isoDateShort(easternDate(iso)) : '');

// Everything the addon sent about one raider, on their opened row.
export function AddonSection({ raider, now }: { raider: AuditRaider; now: Date }) {
  const { game } = raider;
  if (!game.newest)
    return (
      <p className="text-muted">
        No addon data. It arrives once they play with the Raid Hub addon and an officer&rsquo;s Sync sends it.
      </p>
    );
  const offered = game.vault?.data.some((i) => i.picked) ? [] : (game.vault?.data ?? []);
  const rolls = game.rolls?.data ?? [];
  return (
    <dl className="audit-addon">
      <div>
        <dt>Crests on hand</dt>
        <dd>
          {game.crests
            ? Object.entries(game.crests.data)
                .reverse()
                .map(([track, n]) => (
                  <span key={track} className="audit-joined">
                    {track} {n}
                  </span>
                ))
            : '–'}
        </dd>
        <dd>
          <AddonAge part={game.crests} game={game} now={now} />
        </dd>
      </div>
      <div>
        <dt>Sparks on hand</dt>
        <dd>{game.sparks?.data ?? '–'}</dd>
        <dd>
          <AddonAge part={game.sparks} game={game} now={now} />
        </dd>
      </div>
      <div>
        <dt>Vault opened this week</dt>
        <dd>
          {offered.length ? 'No pick seen. Offered:' : <VaultPick game={game} />}
          {offered.length > 0 && (
            <ul>
              {offered.map((i, n) => (
                <li key={n}>
                  {i.name} {i.ilvl}
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dd>{game.vault && <AddonAge part={game.vault} game={game} now={now} />}</dd>
      </div>
      <div>
        <dt>Bonus rolls this season</dt>
        <dd>
          {rollCount(game)}
          {rolls.length > 0 && (
            <ul>
              {rolls.map((r, n) => (
                <li key={n}>
                  {r.item}{' '}
                  <span className="text-muted">{[r.boss, r.difficulty, day(r.at)].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dd>
          <AddonAge part={game.newest} game={game} now={now} />
        </dd>
      </div>
    </dl>
  );
}
