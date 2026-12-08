import type { FocusEvent, ReactNode } from 'react';
import type { ItemLinkData } from '../profile/lootPriority';
import './item-link.css';

// Wowhead's script shows its tooltip for the mouse only, so keyboard focus is
// passed on to it as a hover beside the link (#2062).
function hover(type: 'mouseover' | 'mouseout', { currentTarget }: FocusEvent<HTMLAnchorElement>) {
  const { right: clientX, top: clientY } = currentTarget.getBoundingClientRect();
  currentTarget.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, clientY }));
}

// An item's name, linked to its Wowhead page in a new tab, with its icon when
// the catalog has one. Without a Wowhead id it is the name alone.
export function ItemLink({ link, children }: { link: ItemLinkData | null; children: ReactNode }) {
  if (!link) return <span className="item-link">{children}</span>;
  return (
    <a
      className="item-link"
      href={`https://www.wowhead.com/${link.ptr ? 'ptr/' : ''}item=${link.wowId}`}
      target="_blank"
      rel="noopener noreferrer"
      onFocus={(e) => hover('mouseover', e)}
      onBlur={(e) => hover('mouseout', e)}
      // Says where it goes, for screen readers, without adding to the visible name.
      aria-label={typeof children === 'string' ? `${children}, opens Wowhead in a new tab` : undefined}
    >
      {link.icon && (
        // Wowhead's large icon, shown small: the small one looks blurry.
        <img className="item-link-icon" src={`https://wow.zamimg.com/images/wow/icons/large/${link.icon}.jpg`} alt="" />
      )}
      {children}
    </a>
  );
}
