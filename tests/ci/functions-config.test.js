import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFunctions } from '../../scripts/ci/functions-to-deploy.js';

// Eight Edge Functions are deployed with Supabase's JWT gate off (#958), because
// some of their callers carry no login. `supabase functions deploy` with no name
// deploys every function and reads verify_jwt from supabase/config.toml, so with
// no [functions.*] block there a bare deploy turns the gate back on for all of them
// and every cron call and relay call starts answering 401.
//
// The block is the fix; this keeps it honest. A [functions.<name>] table whose
// name is misspelt applies to nothing and reads as correct, which is the same
// silent miss the block exists to prevent. They are pinned here rather than
// read from each function's header comment: the relay's never named the flag,
// and two more stopped naming it when they were reworded, which left the check
// covering two (#1128). A function joins or leaves the list by an edit here and
// in config.toml together.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Bare-key TOML: section headers plus `key = value` lines, which is all this
// block uses. Anything outside a [functions.*] table is ignored.
function readFunctionTables(toml) {
  const tables = new Map();
  let current = null;
  for (const raw of toml.split(/\r?\n/)) {
    const line = raw.trim();
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) {
      const fn = header[1].match(/^functions\.(.+)$/);
      current = fn ? fn[1].replace(/^"|"$/g, '') : null;
      if (current) tables.set(current, {});
      continue;
    }
    if (!current || line === '' || line.startsWith('#')) continue;
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*(\S+)/);
    if (kv) tables.get(current)[kv[1]] = kv[2];
  }
  return tables;
}

const tables = readFunctionTables(readFileSync(join(ROOT, 'supabase', 'config.toml'), 'utf8'));

// The functions deployed with the gate off: seven called by pg_cron (forever-raids-sync's daily raid list since #2002) (wcl-sync's
// hourly attendance run since #1845; its officer calls carry a JWT PostgREST checks),
// recruit-ticket (the recruiting sweep calls it with the cron secret, #1544,
// and it checks a signed-in caller's token itself), the relay the public forms
// post through, Discord's interactions endpoint (#998), and sync, which the
// Sync app calls with a device key it checks itself, not a session (#1452),
// and viserio, which pg_cron calls every minute with the cron secret and
// which checks a signed-in officer's token itself (#1514).
const GATE_OFF = [
  'blizzard-gear-sync',
  'discord-bot-webhook',
  'discord-interactions',
  'forever-raids-sync',
  'optional-rsvp-reminders',
  'recruit-reminders',
  'recruit-ticket',
  'sync',
  'twitch-live-check',
  'viserio',
  'wcl-progression-sync',
  'wcl-sync'
];

// The deploy job's own list, so _shared/ and anything else the CLI's slug rule
// excludes is not a function here either.
const functionDirs = listFunctions(ROOT);

describe('config.toml [functions.*] deploy flags (#958)', () => {
  it('declares at least one function, so the checks below cannot pass vacuously', () => {
    expect(tables.size).toBeGreaterThan(0);
  });

  it('names only functions that exist', () => {
    const unknown = [...tables.keys()].filter((name) => !functionDirs.includes(name));
    expect(unknown).toEqual([]);
  });

  it('turns verify_jwt off for exactly the functions pinned above (#1128)', () => {
    const off = [...tables]
      .filter(([, table]) => table.verify_jwt === 'false')
      .map(([name]) => name)
      .sort();
    expect(off).toEqual([...GATE_OFF].sort());
  });
});
