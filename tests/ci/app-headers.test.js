import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// The new app's security headers (#1412, app/public/_headers). Any outside
// site the app's source names has to be on the content policy, or on one of
// the two lists below saying why it needn't be, so a new fetch or frame is
// added to the policy in the same change.

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app');
const headers = readFileSync(join(APP, 'public', '_headers'), 'utf8');
const policy = /Content-Security-Policy(?:-Report-Only)?:\s*(.+)/.exec(headers)?.[1] ?? '';
const directive = (name) => new RegExp(`(?:^|; )${name} ([^;]+)`).exec(policy)?.[1].split(' ') ?? [];

// Only ever opened as a link, which the policy does not govern.
const LINKS = [
  'https://discord.com',
  'https://discord.gg',
  'https://github.com',
  'https://twitch.tv',
  'https://worldofwarcraft.com',
  'https://www.curseforge.com',
  'https://www.warcraftlogs.com',
  'https://wowutils.com',
  'https://www.wowhead.com'
];
// Only ever shown as a picture: img-src takes any https image.
const IMAGES = ['https://assets.rpglogs.com', 'https://render.worldofwarcraft.com'];

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'test' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [path] : [];
  });
}

describe('the new app’s security headers (#1412)', () => {
  it('names every outside site the source fetches, frames or loads a script from', () => {
    const files = [...sources(join(APP, 'src')), join(APP, 'index.html')];
    const origins = new Set(
      files.flatMap((f) => readFileSync(f, 'utf8').match(/https:\/\/[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [])
    );
    const missing = [...origins].filter((o) => !LINKS.includes(o) && !IMAGES.includes(o) && !policy.includes(o));
    expect(missing).toEqual([]);
    expect(directive('img-src')).toContain('https:');
  });

  it('lets the app reach its Supabase project and Sentry', () => {
    const env = readFileSync(join(APP, '.env.production'), 'utf8');
    const supabase = new URL(/^VITE_SUPABASE_URL=(.+)$/m.exec(env)[1].trim());
    expect(directive('connect-src')).toEqual(
      expect.arrayContaining([supabase.origin, `wss://${supabase.host}`, 'https://*.ingest.us.sentry.io'])
    );
    const dsn = new URL(/^VITE_SENTRY_DSN=(.+)$/m.exec(env)[1].trim());
    expect(dsn.host).toMatch(/\.ingest\.us\.sentry\.io$/);
    expect(policy).toMatch(new RegExp(`report-uri https://${dsn.host.replace(/\./g, '\\.')}/api/`));
  });

  it('carries the hash of each inline script in index.html', () => {
    const html = readFileSync(join(APP, 'index.html'), 'utf8');
    const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(inline.length).toBeGreaterThan(0);
    for (const body of inline) {
      expect(directive('script-src')).toContain(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
    }
  });

  it('sends the other headers, and no frame may hold the app', () => {
    expect(directive('frame-ancestors')).toEqual(["'none'"]);
    for (const header of [
      'Strict-Transport-Security',
      'X-Frame-Options: DENY',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy',
      'Permissions-Policy'
    ]) {
      expect(headers).toContain(header);
    }
  });
});
