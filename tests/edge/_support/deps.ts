// The injected side of a function (#1006): an in-memory db over the named
// interface the handler reads, with a call log so a test can assert a later
// step ran and not only the step under test. A fake that omits a method
// turns a throw into silent truncation; the log is what catches that.
import type { Deps, Env, SaleDb, SaleRow } from '../../../supabase/functions/boe-sold-webhook/handler.ts';
import type { BoeChannel } from '../../../supabase/functions/_shared/boe-post.ts';
import { BOT_TOKEN, MANAGER_USER_ID, SERVER_ID, SOLD_CHANNEL_ID, production } from './corpus.ts';
import { recordingFetch } from './fetch.ts';

export type FakeDbState = {
  // undefined means a signed-in user; null means no session behind the header.
  user?: { id: string } | null;
  // The teams the caller records BoE for; undefined means the sold row's team.
  boeTeamIds?: number[];
  siteAdmin?: boolean;
  rows?: SaleRow[];
  // When set, readSale throws with this message, the way a failed read does.
  readFails?: string;
  finderId?: string | null;
  managerIds?: string[];
  // undefined means the picked sold channel; null means the guild has it off.
  channel?: BoeChannel | null;
};

export type DbCall = { method: keyof SaleDb; args: unknown[] };

export type FakeDb = SaleDb & { calls: DbCall[] };

export function fakeDb(state: FakeDbState = {}): FakeDb {
  const calls: DbCall[] = [];
  const record = (method: keyof SaleDb, ...args: unknown[]) => calls.push({ method, args });
  return {
    calls,
    getUser(authHeader) {
      record('getUser', authHeader);
      return Promise.resolve(state.user === undefined ? { id: MANAGER_USER_ID } : state.user);
    },
    recordBoeTeamIds(authHeader) {
      record('recordBoeTeamIds', authHeader);
      return Promise.resolve(state.boeTeamIds ?? [1]);
    },
    isSiteAdmin(authHeader) {
      record('isSiteAdmin', authHeader);
      return Promise.resolve(state.siteAdmin ?? false);
    },
    readSale(authHeader, id) {
      record('readSale', authHeader, id);
      if (state.readFails) return Promise.reject(new Error(state.readFails));
      return Promise.resolve((state.rows ?? []).find((row) => row.id === id) ?? null);
    },
    resolveFinderDiscordId(authHeader, id) {
      record('resolveFinderDiscordId', authHeader, id);
      return Promise.resolve(state.finderId ?? null);
    },
    managerDiscordIds(guildId) {
      record('managerDiscordIds', guildId);
      return Promise.resolve(state.managerIds ?? []);
    },
    soldChannel(guildId) {
      record('soldChannel', guildId);
      return Promise.resolve(
        state.channel === undefined ? { serverId: SERVER_ID, channelId: SOLD_CHANNEL_ID } : state.channel
      );
    }
  };
}

// The default env is production with the bot's token; a case about the stack
// passes production(...) or local(...) from the corpus.
export function testDeps(opts: { db?: FakeDb; env?: Env; responses?: Response[] } = {}) {
  const { fetch, calls } = recordingFetch(opts.responses ?? []);
  const db: FakeDb = opts.db ?? fakeDb();
  const env = opts.env ?? production({ DISCORD_BOT_TOKEN: BOT_TOKEN });
  const deps: Deps = { fetch, env, db, sleep: () => Promise.resolve() };
  return { deps, calls, db };
}
