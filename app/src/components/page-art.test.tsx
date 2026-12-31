import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { asMember, seededHandlers } from '../test/fakeSupabase';

// The key art behind Guild home and Team home (#2202).
const world = (expansion: string, game = 'retail') => {
  const base = seededHandlers();
  return asMember({
    ...base,
    from: (read) => {
      if (read.table === 'seasons')
        return {
          data: [{ code: 'MID2', display_name: 'Two', starts_at: '2026-01-01', ends_at: null, expansion }]
        };
      if (read.table === 'teams') {
        const teams = (base.from!(read) as { data: Record<string, unknown>[] }).data;
        return { data: teams.map((t) => ({ ...t, game })) };
      }
      return base.from!(read);
    }
  });
};
const art = () => document.querySelector<HTMLElement>('.page-art');

describe('page art', () => {
  it.each(['/g/wga', '/g/wga/t/phoenix'])('puts the current expansion’s art behind %s', async (path) => {
    renderApp(path, world('Midnight'));
    await waitFor(() => expect(art()?.style.backgroundImage).toContain('midnights-new-key-art'));
    expect(art()).toHaveAttribute('aria-hidden', 'true');
  });

  it('leaves the page plain for an expansion with no picture', async () => {
    renderApp('/g/wga/t/phoenix', world('Next One'));
    // The header names the season, so the seasons have loaded.
    await screen.findByText('Two');
    expect(art()).toBeNull();
  });

  it('leaves a WoW: Forever team’s home plain', async () => {
    renderApp('/g/wga/t/phoenix', world('Midnight', 'forever'));
    // The header names the season, so the seasons have loaded.
    await screen.findByText('Two');
    expect(art()).toBeNull();
  });
});
