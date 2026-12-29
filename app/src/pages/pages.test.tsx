import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { asMember } from '../test/fakeSupabase';
import { setErrorReporter } from '../lib/errors';
import { wayOn } from './NotFoundPage';

// A page that crashes, standing in for any real one (#1477).
vi.mock('../about/AboutPage', () => ({
  AboutPage: () => {
    throw new Error('boom: secret detail');
  }
}));
// The frame itself crashing, when a test asks for it.
const frame = vi.hoisted(() => ({ crash: false }));
vi.mock('../layout/TeamSwitcher', async (original) => {
  const { TeamSwitcher } = await original<typeof import('../layout/TeamSwitcher')>();
  return {
    TeamSwitcher: (props: Parameters<typeof TeamSwitcher>[0]) => {
      if (frame.crash) throw new Error('frame boom');
      return TeamSwitcher(props);
    }
  };
});

afterEach(() => {
  frame.crash = false;
  setErrorReporter(null);
  vi.restoreAllMocks();
});

// React logs a caught render error; keep the test output clean.
const quietConsole = () => vi.spyOn(console, 'error').mockImplementation(() => {});

describe('crash screen', () => {
  it('shows inside the frame, reports the error, and folds its message away', async () => {
    quietConsole();
    const reported: unknown[] = [];
    setErrorReporter((error, context) => reported.push([context.where, (error as Error).message]));
    renderApp('/about');

    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong on this page' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the guild page' })).toHaveAttribute('href', '/g/wga');
    expect(reported).toContainEqual(['page crash', 'boom: secret detail']);

    // Folded until asked for, then only the one-line message, never the stack.
    expect(screen.getByText('boom: secret detail')).not.toBeVisible();
    await userEvent.click(screen.getByText('Show error details'));
    expect(screen.getByText('boom: secret detail')).toBeVisible();
    expect(screen.queryByText(/at .*.tsx/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /support Discord/ })).toBeInTheDocument();
  });

  it('shows on its own when the frame itself crashes', async () => {
    quietConsole();
    setErrorReporter(() => {});
    frame.crash = true;
    renderApp('/help', asMember());

    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong on this page' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });
});

describe('page not found', () => {
  it("offers the team's home for a wrong team page, and reports nothing", async () => {
    const reported: unknown[] = [];
    // The frame's own reads (the news read has no server here) may report; the 404 must not.
    setErrorReporter((_error, context) => reported.push(context.where));
    renderApp('/g/wga/t/phoenix/nope', asMember());

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    expect(screen.getByRole('link', { name: "Go to the team's home" })).toHaveAttribute('href', '/g/wga/t/phoenix');
    expect(reported).not.toContain('page crash');
  });

  it('offers the guild page for a wrong guild page', async () => {
    renderApp('/g/wga/nope', asMember());
    expect(await screen.findByRole('link', { name: 'Go to the guild page' })).toHaveAttribute('href', '/g/wga');
  });

  it('offers the site home for an address outside the app', async () => {
    renderApp('/something-else');
    expect(await screen.findByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });

  it('offers the site home when the team in the address does not exist, not a link back to it', async () => {
    renderApp('/g/wga/t/nope', asMember());
    expect(await screen.findByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });

  it('picks the most useful way on from the address', () => {
    expect(wayOn('wga', 'phoenix').to).toBe('/g/wga/t/phoenix');
    expect(wayOn('wga').to).toBe('/g/wga');
    expect(wayOn().to).toBe('/');
  });
});
