import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { NewVersionBar, checkForNewVersion } from './NewVersionBar';

function serve(answer: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(answer));
}

async function opened(build: string) {
  render(<NewVersionBar build={build} />);
  await act(async () => {
    checkForNewVersion();
    await Promise.resolve();
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('the new version bar (#1632)', () => {
  it('asks a tab on an older build to reload, once', async () => {
    serve(async () => new Response(JSON.stringify({ sha: 'newer', built: '2026-12-15T02:00:00Z' })));
    await opened('older');
    expect(await screen.findByText('A new version of WGA Raid Hub is out. Reload to get it.')).toBeInTheDocument();
    await act(async () => checkForNewVersion());
    expect(screen.getAllByRole('button', { name: 'Reload' })).toHaveLength(1);
  });

  it('shows nothing on the live build', async () => {
    serve(async () => new Response(JSON.stringify({ sha: 'same' })));
    await opened('same');
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  it('shows nothing when the check fails', async () => {
    serve(async () => {
      throw new TypeError('offline');
    });
    await opened('older');
    serve(async () => new Response('down', { status: 503 }));
    await act(async () => checkForNewVersion());
    serve(async () => new Response('<!doctype html>'));
    await act(async () => checkForNewVersion());
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  it('never checks from a local build', async () => {
    serve(async () => new Response(JSON.stringify({ sha: 'newer' })));
    await opened('local');
    expect(fetch).not.toHaveBeenCalled();
  });
});
