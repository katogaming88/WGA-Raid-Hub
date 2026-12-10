import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import './menu.css';

export type MenuAction = { label: string; onSelect: () => void; disabled?: boolean };

// The "..." row-action menu (Kat 2026-09-29): the one place
// this app hides secondary actions behind a trigger instead of inline
// buttons. `label` names the menu for screen readers ("More actions for
// Torbjorn"), not shown on screen.
//
// Portaled to the body, like Dialog: a row action lives inside
// .roster-table-wrap, whose horizontal scrollbar (overflow-x: auto) forces
// overflow-y to auto too by the CSS spec's own rule, clipping anything a
// plain absolutely-positioned panel would try to escape the row with.
// `trigger` swaps the "..." icon for visible button content (the loot card's
// "+ Add a response" list, #1561); `label` then names the menu only.
export function Menu({
  label,
  actions,
  trigger,
  icon = 'more'
}: {
  label: string;
  actions: MenuAction[];
  trigger?: ReactNode;
  icon?: IconName;
}) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<{ top: number; right: number } | { bottom: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const items = () =>
      Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
    items()[0]?.focus();

    const onDocMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false);
    };
    // A scrolling ancestor (the table's own horizontal scroll, or the page)
    // would otherwise leave the panel anchored to a spot that no longer lines
    // up with the trigger; closing is simpler than tracking position live.
    // Focus inside the panel goes back to the trigger rather than to the page.
    const onScroll = () => {
      const focused = panelRef.current?.contains(document.activeElement) ?? false;
      setOpen(false);
      if (focused) triggerRef.current?.focus({ preventScroll: true });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Tab leaves the menu the way Escape does, back on its trigger.
      if (event.key === 'Tab') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        list[index < 0 ? 0 : (index + 1) % list.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        list[index < 0 ? list.length - 1 : (index - 1 + list.length) % list.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        list[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        list[list.length - 1]?.focus();
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  const onTrigger = () => {
    if (!open && triggerRef.current) {
      const box = triggerRef.current.getBoundingClientRect();
      // Measured from the visible edges: a fixed panel's right and bottom do
      // not count a classic scrollbar, which innerWidth and innerHeight do.
      const { clientWidth, clientHeight } = document.documentElement;
      const right = clientWidth - box.right;
      // The panel is fixed to the window, which cannot be scrolled to show it,
      // so a trigger in the lower half opens it upward instead of off screen.
      setRect(
        box.top > clientHeight / 2 ? { bottom: clientHeight - box.top + 4, right } : { top: box.bottom + 4, right }
      );
    }
    setOpen((o) => !o);
  };

  return (
    <span className="menu">
      <button
        type="button"
        ref={triggerRef}
        className={trigger ? 'button' : 'icon-button'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={onTrigger}
      >
        {trigger ?? (
          <>
            <Icon name={icon} />
            <span className="visually-hidden">{label}</span>
          </>
        )}
      </button>
      {open &&
        rect &&
        createPortal(
          <div id={id} ref={panelRef} role="menu" aria-label={label} className="menu-panel" style={rect}>
            {actions.map((action) => (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                className="menu-item"
                disabled={action.disabled}
                onClick={() => {
                  setOpen(false);
                  // Back on the trigger before the action runs, so a dialog
                  // it opens hands focus back here when it closes.
                  triggerRef.current?.focus();
                  action.onSelect();
                }}
              >
                {action.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </span>
  );
}
