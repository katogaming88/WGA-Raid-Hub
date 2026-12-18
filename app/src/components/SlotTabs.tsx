import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import './slot-tabs.css';

// Gear slots as tabs, down the left of what they open (#1602): Loot priority
// and the wishlist (#2225). Each page turns them into one scrolling row where
// its own content gets narrow. Arrow keys, Home and End move between slots.
// One set shows at a time on a page, so the ids stay unique.
export type SlotTab = {
  label: string;
  before?: ReactNode;
  after?: ReactNode;
  // What the marks say, for a screen reader: ", not saved".
  said?: string;
  state?: string | undefined;
};

const PANEL_ID = 'slot-panel';
const tabId = (label: string) => `slot-tab-${label.toLowerCase().replace(/\s+/g, '-')}`;

// Spread on the element the tabs open.
export const slotPanel = (label: string) => ({
  role: 'tabpanel',
  id: PANEL_ID,
  'aria-labelledby': tabId(label)
});

export function SlotTabs({
  tabs,
  chosen,
  onChoose
}: {
  tabs: SlotTab[];
  // Null while a search looks across every slot.
  chosen: string | null;
  onChoose: (label: string) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.label === chosen)
  );
  const onKeyDown = (event: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    // Drawn first: the chosen tab is bold, so wider, and focusing it scrolls it
    // fully into the row only once it has that width.
    flushSync(() => onChoose(tabs[next]!.label));
    refs.current[next]?.focus();
  };
  return (
    <div className="slot-tabs" role="tablist" aria-label="Slots">
      {tabs.map((t, i) => (
        <button
          key={t.label}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={tabId(t.label)}
          aria-selected={t.label === chosen}
          aria-controls={chosen === null ? undefined : PANEL_ID}
          tabIndex={i === index ? 0 : -1}
          className="slot-tab"
          data-slot={t.label}
          data-state={t.state}
          onClick={() => onChoose(t.label)}
          onKeyDown={onKeyDown}
        >
          {t.before}
          {t.label}
          {t.after}
          {t.said && <span className="visually-hidden">{t.said}</span>}
        </button>
      ))}
    </div>
  );
}
