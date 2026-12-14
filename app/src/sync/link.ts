// The Sync app's link request (#1452), read from the page's address. The Sync
// app opens /sync/link?device=KATO&system=Windows&challenge=...&port=51234
// and listens on 127.0.0.1:<port>. The answer only ever goes back there.
export type LinkRequest = { device: string; system: string; challenge: string; port: number };

export function readLinkRequest(search: string): LinkRequest | null {
  const p = new URLSearchParams(search);
  const device = (p.get('device') ?? '').trim();
  const system = (p.get('system') ?? '').trim();
  const challenge = p.get('challenge') ?? '';
  const portText = p.get('port') ?? '';
  const port = /^\d{4,5}$/.test(portText) ? Number(portText) : NaN;
  if (!device || device.length > 64 || !system || system.length > 32) return null;
  if (!/^[A-Za-z0-9_-]{43}$/.test(challenge)) return null;
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
  return { device, system, challenge, port };
}

// Where the answer goes: the Sync app on this computer, never anywhere else.
export function returnAddress(port: number, answer: { code: string } | { error: 'cancelled' }): string {
  const query = 'code' in answer ? `code=${encodeURIComponent(answer.code)}` : 'error=cancelled';
  return `http://127.0.0.1:${port}/callback?${query}`;
}

// Leaving for the Sync app. A seam so tests can see where the page goes.
export const handoff = { go: (url: string) => window.location.assign(url) };
