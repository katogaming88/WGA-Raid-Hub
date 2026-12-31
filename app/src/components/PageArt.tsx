import { useSeasons } from '../calendar/useCalendar';
import { expansionArt } from '../calendar/lineup';
import { currentSeason } from '../profile/profile';
import './page-art.css';

// The expansion's key art, faint behind a whole page (#2202). Nothing shows
// while the seasons load, or for an expansion with no picture yet.
export function PageArt() {
  const seasons = useSeasons().data ?? [];
  const code = currentSeason(seasons)?.code;
  const art = expansionArt(seasons.find((s) => s.code === code)?.expansion);
  return art ? <div className="page-art" aria-hidden="true" style={{ backgroundImage: `url("${art}")` }} /> : null;
}
