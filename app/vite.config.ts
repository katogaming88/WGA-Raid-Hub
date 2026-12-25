/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { buildIdentity, readIdentity } from './build-identity.ts';

// The version and commit this build carries (#1312).
const sha = process.env.GITHUB_SHA;
const identity = readIdentity({ versionFile: '../version.json', publicDir: 'public', sha });

// Source maps go to Sentry from the deploy build, so a report's stack trace
// reads as the real files (#1161). Only where SENTRY_AUTH_TOKEN is set: a
// local or pull request build makes no maps and needs no token. The maps are
// deleted after the upload, so they are not published with the app, and a
// failed upload is a warning, not a failed deploy.
const sentryToken = process.env.SENTRY_AUTH_TOKEN;

export default defineConfig({
  plugins: [
    react(),
    buildIdentity(identity),
    ...(sentryToken
      ? [
          sentryVitePlugin({
            org: 'katorri',
            project: 'javascript-react',
            authToken: sentryToken,
            // Release names are shared across the Sentry organization, so they carry
            // the project's name.
            release: { name: `wga-raid-hub@${identity.version}+${(sha ?? 'local').slice(0, 7)}` },
            sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] },
            telemetry: false,
            errorHandler: (error) => console.warn('Sentry source map upload failed:', error.message)
          })
        ]
      : [])
  ],
  define: {
    __APP_VERSION__: JSON.stringify(identity.version),
    __BUILD_SHA__: JSON.stringify(sha || 'local')
  },
  build: { sourcemap: sentryToken ? 'hidden' : false },
  // The sim rules are shared with the Edge Functions, outside app/ (#1891).
  server: { port: 5174, strictPort: true, fs: { allow: ['..'] } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false
  }
});
