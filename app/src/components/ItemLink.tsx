import type { FocusEvent, MouseEvent, ReactNode } from 'react';
import type { ItemLinkData } from '../profile/lootPriority';
import './item-link.css';

// Wowhead's script shows its tooltip for the mouse only, so keyboard focus is
// passed on to it as a hover beside the link (#2062).
function hover(type: 'mouseover' | 'mouseout', { currentTarget }: FocusEvent<HTMLAnchorElement>) {
  const { right: clientX, top: clientY } = currentTarget.getBoundingClientRect();
  currentTarget.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientX, clientY }));
}

// An item's name, linked to its Wowhead page in a new tab, with its icon when
// the catalog has one. Without a Wowhead id it is the name alone.
//
// With `onPick` the name belongs to a row that opens something on this page: a
// click opens that, and Wowhead keeps its tooltip and Ctrl+click. The row's own
// button does the same for the keyboard and screen readers, so they skip this.
export function ItemLink({
  link,
  children,
  onPick
}: {
  link: ItemLinkData | null;
  children: ReactNode;
  onPick?: () => void;
}) {
  // 12.2 is on Wowhead's second PTR site; PTR_ENV in scripts/import/lib/wowhead.js
  // is the same choice.
  if (!link) return <span className="item-link">{children}</span>;
  return (
    <a
      className="item-link"
      href={`https://www.wowhead.com/${link.ptr ? 'ptr-2/' : ''}item=${link.wowId}`}
      target="_blank"
      rel="noopener noreferrer"
      onFocus={(e) => hover('mouseover', e)}
      onBlur={(e) => hover('mouseout', e)}
      // Says where it goes, for screen readers, without adding to the visible name.
      aria-label={typeof children === 'string' ? `${children}, opens Wowhead in a new tab` : undefined}
      {...(onPick && {
        'aria-hidden': true,
        tabIndex: -1,
        onClick: (e: MouseEvent) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          onPick();
        }
      })}
    >
      {link.icon && (
        // Wowhead's large icon, shown small: the small one looks blurry.
        <img className="item-link-icon" src={`https://wow.zamimg.com/images/wow/icons/large/${link.icon}.jpg`} alt="" />
      )}
      {children}
    </a>
  );
}
