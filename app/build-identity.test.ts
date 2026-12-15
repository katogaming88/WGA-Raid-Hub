import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildIdentity, readIdentity } from './build-identity.ts';

const REPO_VERSION = join(__dirname, '..', 'version.json');

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'build-identity-'));
  mkdirSync(join(dir, 'public'));
  return dir;
}

describe('the build identity (#1312)', () => {
  it('copies version.json byte for byte and writes build.json with the commit and an ISO time', () => {
    const identity = readIdentity({
      versionFile: REPO_VERSION,
      publicDir: join(scratch(), 'public'),
      sha: 'abc123',
      now: new Date('2026-12-14T02:00:00Z')
    });
    expect(identity.versionJson).toBe(readFileSync(REPO_VERSION, 'utf8'));
    expect(JSON.parse(identity.buildJson)).toEqual({ sha: 'abc123', built: '2026-12-14T02:00:00.000Z' });

    const emitted: Record<string, string> = {};
    const plugin = buildIdentity(identity);
    const generate = plugin.generateBundle as unknown as (this: unknown) => void;
    generate.call({ emitFile: (f: { fileName: string; source: string }) => (emitted[f.fileName] = f.source) });
    expect(emitted).toEqual({ 'version.json': identity.versionJson, 'build.json': identity.buildJson });
  });

  it('says local when there is no commit', () => {
    const identity = readIdentity({ versionFile: REPO_VERSION, publicDir: join(scratch(), 'public'), sha: undefined });
    expect(JSON.parse(identity.buildJson).sha).toBe('local');
  });

  it('fails the build when version.json is missing or unreadable', () => {
    const dir = scratch();
    const publicDir = join(dir, 'public');
    expect(() => readIdentity({ versionFile: join(dir, 'nope.json'), publicDir, sha: 'x' })).toThrow(/Cannot read/);
    writeFileSync(join(dir, 'bad.json'), '{ not json');
    expect(() => readIdentity({ versionFile: join(dir, 'bad.json'), publicDir, sha: 'x' })).toThrow(/Cannot read/);
    writeFileSync(join(dir, 'empty.json'), '{}');
    expect(() => readIdentity({ versionFile: join(dir, 'empty.json'), publicDir, sha: 'x' })).toThrow(/no version/);
  });

  it('fails the build when public/ holds its own version.json', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'public', 'version.json'), '{}');
    expect(() => readIdentity({ versionFile: REPO_VERSION, publicDir: join(dir, 'public'), sha: 'x' })).toThrow(
      /Remove app\/public\/version\.json/
    );
  });

  it('gives the app the same version as version.json', () => {
    expect(__APP_VERSION__).toBe(JSON.parse(readFileSync(REPO_VERSION, 'utf8')).version);
  });
});
