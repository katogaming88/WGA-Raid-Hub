import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

// Files that opt into the node environment (tokens.test.ts) have no DOM.
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  // Nothing matches, so the theme falls back to dark. Replaced even where
  // jsdom has its own (31.2 on), which answers yes to prefers-color-scheme:
  // light and would start every test in light mode.
  {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false
      }) as MediaQueryList;
  }

  // jsdom has no ResizeObserver, and lays nothing out, so the sidebar always
  // fits and never folds; the browser tests cover folding.
  if (!window.ResizeObserver) {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
}
