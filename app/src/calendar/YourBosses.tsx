import { useId } from 'react';
import { useTeam } from '../data/address';
import { bothQueries } from '../data/query';
import type { PlayerRow } from '../roster/roster';
import type { RaidNight } from './calendar';
import { useClassSpecs } from '../characters/useMainSwaps';
import {
  lineupRaids,
  nightPlans,
  picksOf,
  placesOf,
  PLAN_LABELS,
  yourBosses,
  type PickedCharacter,
  type Plan
} from './lineup';
import { useEncounters, useNightPlan } from './useCalendar';

// "Your bosses tonight" on a raid night (#1216, boards C and D): the bosses a
// raider is in for, set by their officers. Nothing shows on a night with no
// boss lineup, so teams that don't plan by boss see no change. A Heroic into
// Mythic night has one list per half (#1688).
export function YourBosses({ night, me }: { night: RaidNight; me: PlayerRow }) {
  const halves = nightPlans(night);
  return (
    <>
      {halves.map((half) => (
        <YourHalf key={half} night={night} me={me} half={half} named={halves.length > 1} />
      ))}
    </>
  );
}

function YourHalf({ night, me, half, named }: { night: RaidNight; me: PlayerRow; half: Plan; named: boolean }) {
  const team = useTeam();
  const id = useId();
  const data = bothQueries(useNightPlan(team.id, night.date, half), useEncounters());
  const specs = useClassSpecs();
  if (!data.isSuccess) return null;
  const [plan, encounters] = data.data;
  const card = yourBosses(
    lineupRaids(encounters, plan.bosses, { fresh: false, season: null, plan: half }),
    placesOf(plan.places),
    me,
    picksOf(plan.places),
    {
      specs: new Map((specs.data ?? []).map((cs) => [cs.id, cs])),
      characters: new Map(
        plan.places.flatMap((r) => (r.character ? [[r.character.id, r.character] as [number, PickedCharacter]] : []))
      )
    }
  );
  if (!card) return null;

  return (
    <section className="your-bosses" aria-labelledby={id}>
      <h2 id={id}>Your bosses tonight{named ? `, ${PLAN_LABELS[half]}` : ''}</h2>
      <p>{card.summary}</p>
      <ol>
        {card.tiles.map((t) => (
          <li key={t.n} className={`your-boss${t.in ? '' : ' is-out'}`}>
            <span className="text-dim num">{t.n}</span>
            <span>
              <span className="your-boss-name">{t.name}</span>
              <span className={t.in ? 'visually-hidden' : 'your-boss-note'}>{t.in ? ', in' : ' Sitting out'}</span>
              {/* What to bring, where it isn't their main in its usual spec (#1580). */}
              {t.play && <span className="your-boss-note"> {t.play}</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-dim your-bosses-by">{card.from}</p>
    </section>
  );
}
