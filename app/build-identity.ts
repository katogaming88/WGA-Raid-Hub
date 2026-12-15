import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

// What the built app says about itself (#1312): the repository's version.json
// copied byte for byte, and build.json with the commit and the build time. The
// current site gets both from Jekyll; after the switch the app is what answers
// these addresses, so it writes them itself.
export type Identity = { version: string; versionJson: string; buildJson: string };

export function readIdentity(opts: {
  versionFile: string;
  publicDir: string;
  sha: string | undefined;
  now?: Date;
}): Identity {
  // A copy in public/ would be served instead of the generated one.
  for (const name of ['version.json', 'build.json']) {
    if (existsSync(join(opts.publicDir, name))) throw new Error(`Remove app/public/${name}: the build writes it`);
  }
  let versionJson: string;
  let version: unknown;
  try {
    versionJson = readFileSync(opts.versionFile, 'utf8');
    version = (JSON.parse(versionJson) as { version?: unknown }).version;
  } catch (error) {
    throw new Error(`Cannot read ${opts.versionFile}: ${(error as Error).message}`);
  }
  if (typeof version !== 'string' || !version) throw new Error(`${opts.versionFile} has no version`);
  const built = (opts.now ?? new Date()).toISOString();
  const buildJson = `${JSON.stringify({ sha: opts.sha || 'local', built }, null, 2)}\n`;
  return { version, versionJson, buildJson };
}

// Writes both files into the build, and serves them under `vite dev`.
export function buildIdentity(identity: Identity): Plugin {
  const files: Record<string, string> = { 'version.json': identity.versionJson, 'build.json': identity.buildJson };
  return {
    name: 'wga-build-identity',
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const body = files[(req.url ?? '').split('?')[0]!.slice(1)];
        if (body === undefined) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
      });
    }
  };
}
