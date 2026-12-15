import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseClient } from '../lib/supabase';
import { loadInitialSession } from './session';

// PKCE sign-in (#1413): the address carries a one-time code, never the tokens.
const CONFIG = { url: 'http://127.0.0.1:54321', key: 'anon' };

const SESSION = {
  access_token: 'access',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refresh',
  provider_token: 'battlenet-token',
  user: {
    id: 'user-1',
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    identities: [{ provider: 'custom:battlenet', identity_data: { custom_claims: { battletag: 'Kato#1499' } } }]
  }
};

// Answers Supabase's auth endpoints, recording what was asked.
function serveAuth() {
  const calls: { url: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (url.includes('/auth/v1/user')) return new Response(JSON.stringify(SESSION.user));
      return new Response(JSON.stringify(SESSION));
    })
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('PKCE sign-in (#1413)', () => {
  it('sends the person off with a code challenge, so the return carries a code', async () => {
    const client = createSupabaseClient(CONFIG);
    const { data } = await client.auth.signInWithOAuth({
      provider: 'custom:battlenet' as never,
      options: { redirectTo: 'http://localhost:5174/g/wga', skipBrowserRedirect: true }
    });
    const url = new URL(data.url!);
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('code_challenge_method')).toBe('s256');
  });

  it('swaps the returned code for the session and takes it out of the address', async () => {
    const calls = serveAuth();
    // Leaving for Battle.net keeps the secret the code is swapped with.
    await createSupabaseClient(CONFIG).auth.signInWithOAuth({
      provider: 'custom:battlenet' as never,
      options: { redirectTo: 'http://localhost:5174/g/wga', skipBrowserRedirect: true }
    });
    sessionStorage.setItem('wga-auth-intent', 'sign-in');
    sessionStorage.setItem('wga-auth-provider', 'custom:battlenet');
    window.history.replaceState(null, '', '/g/wga?code=one-time');

    const result = await loadInitialSession(createSupabaseClient(CONFIG));

    const exchange = calls.find((c) => c.url.includes('grant_type=pkce'));
    expect(exchange?.body).toMatchObject({ auth_code: 'one-time' });
    expect(result.user?.battleTag).toBe('Kato#1499');
    expect(result.battlenetToken).toBe('battlenet-token');
    expect(window.location.pathname + window.location.search).toBe('/g/wga');
  });

  it("verifies dev:login's one-time hash in a development build", async () => {
    const calls = serveAuth();
    window.history.replaceState(null, '', '/?token_hash=abc&type=magiclink');

    const result = await loadInitialSession(createSupabaseClient(CONFIG));

    expect(calls.find((c) => c.url.includes('/auth/v1/verify'))?.body).toMatchObject({
      token_hash: 'abc',
      type: 'magiclink'
    });
    expect(result.user?.id).toBe('user-1');
    expect(window.location.search).toBe('');
  });
});
