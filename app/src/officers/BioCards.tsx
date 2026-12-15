import { classColor } from '../roster/roster';
import { classLabel } from './officers';
import type { BioCard } from '../guild/guild';
import './officers.css';

// Guild officers and Team officers (#1102): one row per person, photo, then
// who they are, then their bio across the rest, split by lines (#1769).
// Read-only here; the pages swap in BiosEditor to edit.
export function BioCards({ cards }: { cards: BioCard[] }) {
  return (
    <ul className="bio-cards">
      {cards.map((card, i) => {
        const color = card.classKey ? { color: classColor(card.classKey) } : undefined;
        // The character only when it says something the name does not.
        const character = card.characterName === card.name ? '' : card.characterName;
        return (
          <li key={`${i}-${card.name}`} className="bio-card">
            {card.photo ? (
              <img className="bio-photo" src={card.photo} alt="" />
            ) : (
              <span className="bio-photo bio-photo-fallback" aria-hidden="true" style={color}>
                {card.initials}
              </span>
            )}
            <div className="bio-who">
              <span className="bio-name" style={color}>
                {card.name}
                {card.pronouns && <span className="text-muted bio-pronouns"> ({card.pronouns})</span>}
              </span>
              {card.title && <span className="bio-title">{card.title}</span>}
              {character && <span className="text-muted bio-detail">{character}</span>}
              {card.classKey && <span className="text-muted bio-detail">{classLabel(card.classKey, card.spec)}</span>}
            </div>
            {card.bio && <p className="bio-text">{card.bio}</p>}
          </li>
        );
      })}
    </ul>
  );
}
