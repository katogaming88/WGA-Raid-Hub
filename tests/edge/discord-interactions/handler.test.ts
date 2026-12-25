// discord-interactions' handler (#998): the signature check before anything
// else, PING, the team a command is for, and /nudge-missing answering
// "thinking" before it reads or posts anything, then DMing each raider and
// recording the cooldown only after a DM went out.
import { assert, assertEquals } from 'jsr:@std/assert@1';
import {
  ANSWER_OFF,
  API,
  BENCH,
  CLEARED,
  COOLDOWN_MS,
  RAID_OVER,
  SAVED,
  type Deps,
  type InteractionsDb,
  NO_TEAMS,
  NO_TEAM_ALLOWED,
  NOT_IN_SERVER,
  PICK_TEAM,
  BROKE,
  type Member,
  NO_CHARACTER,
  NO_INVITE,
  NO_PROFILE,
  NOT_ON_TEAM,
  INVITE_NOT_ALLOWED,
  INVITE_PERMISSION,
  LINEUP_BAD_DATE,
  LINEUP_NOT_ALLOWED,
  LINEUP_NO_NIGHT,
  LINEUP_POSTED,
  INVITE_POSTED,
  MISSING_NOT_ALLOWED,
  type Team,
  UNKNOWN_COMMAND,
  NOT_ALLOWED,
  UNKNOWN_TEAM,
  handle,
  verifySignature
} from '../../../supabase/functions/discord-interactions/handler.ts';
import type { NudgeCategory, WishlistSetupStatusRow } from '../../../supabase/functions/discord-interactions/nudge.ts';
import type { MissingSignups } from '../../../supabase/functions/discord-interactions/missing.ts';
import type { Award, Signup } from '../../../supabase/functions/discord-interactions/raider.ts';
import { VERSION } from '../../../supabase/functions/discord-interactions/version.ts';
import {
  BAD_DAY,
  LEAVE_ENDED,
  LEAVE_SAVED,
  type Leave,
  readDay
} from '../../../supabase/functions/discord-interactions/leave.ts';
import { type BoeReport, type BoeResult, BOE_UNSURE } from '../../../supabase/functions/discord-interactions/boe.ts';
import {
  type ReceivedItem,
  type ReceivedReport,
  type ReceivedResult,
  TEAM_FIRST,
  TYPE_TO_SEARCH
} from '../../../supabase/functions/discord-interactions/received.ts';
import type { SavedSim, SimItem, SimSaved } from '../../../supabase/functions/discord-interactions/sim.ts';
import type { ClassSpec, ParsedReport, RosterSpec } from '../../../supabase/functions/_shared/sims.ts';
import raidbotsReport from '../../../app/src/sims/fixtures/raidbots-droptimizer.json' with { type: 'json' };
import qeLiveReport from '../../../app/src/sims/fixtures/qe-live-upgrade-report.json' with { type: 'json' };
import type { LineupDb } from '../../../supabase/functions/_shared/lineup-post.ts';
import { recordingFetch } from '../_support/fetch.ts';
import { CHANNEL, RAID, type SheetState, fakeSheets } from '../_support/sheets.ts';

const URL = 'http://edge.test/functions/v1/discord-interactions';
const SERVER = '100000000000000001';
const APP = '400000000000000004';
const NOW = new Date('2026-11-02T14:00:00.000Z');
// The officer running the command.
const OFFICER = '700000000000000007';
const PHOENIX: Team = { id: 1, name: 'Phoenix' };
const HELLFIRE: Team = { id: 2, name: 'Hellfire Rollers' };

// A test-only keypair, made fresh per run, and one made with another key.
const keys = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const otherKeys = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const PUBLIC_KEY = hex(await crypto.subtle.exportKey('raw', keys.publicKey));
const TIMESTAMP = '1762092000';

async function sign(body: string, timestamp = TIMESTAMP, key = keys.privateKey) {
  return hex(await crypto.subtle.sign('Ed25519', key, new TextEncoder().encode(timestamp + body)));
}

async function signed(interaction: unknown, headers: Record<string, string | null> = {}): Promise<Request> {
  const body = JSON.stringify(interaction);
  const all: Record<string, string | null> = {
    'X-Signature-Ed25519': await sign(body),
    'X-Signature-Timestamp': TIMESTAMP,
    ...headers
  };
  const h = new Headers();
  for (const [k, v] of Object.entries(all)) if (v !== null) h.set(k, v);
  return new Request(URL, { method: 'POST', headers: h, body });
}

const command = (name: string, over: Record<string, unknown> = {}, options?: unknown[]) => ({
  type: 2,
  application_id: APP,
  token: 'interaction-token',
  guild_id: SERVER,
  member: { user: { id: OFFICER } },
  data: { name, ...(options ? { options } : {}) },
  ...over
});

// A subcommand, as Discord sends one: the group's name, the subcommand under
// it with its own options.
const sub = (group: string, name: string, over: Record<string, unknown> = {}, options: unknown[] = []) =>
  command(group, over, [{ type: 1, name, options }]);

const row = (over: Partial<WishlistSetupStatusRow> = {}): WishlistSetupStatusRow => ({
  player_id: 1,
  name_realm: 'Katorrí-Stormrage',
  discord_id: '500000000000000005',
  wishlist_count: 0,
  bis_link: 'https://example.test/bis',
  missing_bis_rows: [],
  season: 'MID1',
  season_name: 'Midnight Season 1',
  ...over
});

type State = {
  teams?: Team[];
  rows?: WishlistSetupStatusRow[];
  recent?: { discordId: string; category: NudgeCategory | 'signup-reminder' }[];
  statusFails?: boolean;
  // The team permissions the caller holds; both nudge ones unless set.
  held?: string[];
  // The teams they are held on, when not every one of the server's (#2294).
  heldOn?: number[];
  // The caller's profile; on Phoenix with one character unless set.
  member?: Member | null;
  signup?: Signup;
  awards?: Award[];
  list?: unknown;
  invite?: string | null;
  posts?: { kind: string; channelId: string }[];
  // What discord_set_rsvp() answers: null when it saved.
  rsvpRefusal?: string | null;
  // The coming season's roster and who signed up (#990); none open unless set.
  missing?: MissingSignups;
  // The caller's leave (#1985); none unless set.
  leave?: Leave | null;
  // What discord_set_leave() / discord_end_leave() answer: null when saved.
  leaveRefusal?: string | null;
  // The teams the caller is on, when not every one of the server's (#1744).
  onTeams?: number[];
  // What the item box finds, and what the report answers (#1744).
  items?: ReceivedItem[];
  itemsFail?: boolean;
  received?: ReceivedResult;
  // What a BoE report answers, and whether its post fails (#1745).
  boe?: BoeResult;
  boePostFails?: boolean;
  boeSaveBreaks?: boolean;
  // The team's settings, the character's class and spec, their saved sims and
  // what saving answers (#1891).
  config?: unknown;
  roster?: RosterSpec | null;
  sims?: SavedSim[] | 'fails';
  simItems?: SimItem[] | 'fails';
  simSaved?: SimSaved;
};

const KAT: Member = {
  personId: 3,
  authUserId: 'auth-kat',
  onTeam: true,
  players: [{ id: 1, nameRealm: 'Katorrí-Stormrage', archived: false }]
};

const SPECS: ClassSpec[] = [
  { id: 30, class: 'Warlock', spec: 'Affliction' },
  { id: 31, class: 'Warlock', spec: 'Demonology' },
  { id: 40, class: 'Shaman', spec: 'Restoration' }
];

// One log for the database and Discord both, so the order between them is
// an assertion.
function setup(state: State = {}, discord: Response[] = [], sheetState: SheetState = {}) {
  const log: string[] = [];
  const recorded: { discordId: string; categories: (NudgeCategory | 'signup-reminder')[] }[] = [];
  const saved: unknown[][] = [];
  const pending: Promise<unknown>[] = [];
  const db: InteractionsDb = {
    teamsInServer(serverId) {
      log.push('db:teamsInServer:' + serverId);
      return Promise.resolve(state.teams ?? [PHOENIX]);
    },
    setupStatus(teamId) {
      log.push('db:setupStatus:' + teamId);
      if (state.statusFails) return Promise.reject(new Error('read failed'));
      return Promise.resolve(state.rows ?? [row()]);
    },
    nudgedSince(ids, since) {
      log.push(`db:nudgedSince:${ids.join(',')}:${since.toISOString()}`);
      return Promise.resolve(state.recent ?? []);
    },
    hasTeamPermission(discordId, teamId, permission) {
      log.push(`db:hasTeamPermission:${discordId}:${teamId}:${permission}`);
      if (state.heldOn && !state.heldOn.includes(teamId)) return Promise.resolve(false);
      return Promise.resolve((state.held ?? ['manage_loot', 'view_loot']).includes(permission));
    },
    recordNudge(discordId, categories) {
      log.push('db:recordNudge:' + discordId);
      recorded.push({ discordId, categories });
      return Promise.resolve();
    },
    member(discordId, teamId) {
      log.push(`db:member:${discordId}:${teamId}`);
      if (state.onTeams) return Promise.resolve({ ...KAT, onTeam: state.onTeams.includes(teamId) });
      return Promise.resolve(state.member === undefined ? KAT : state.member);
    },
    signup(_member, teamId) {
      log.push('db:signup:' + teamId);
      return Promise.resolve(state.signup === undefined ? null : state.signup);
    },
    awards(teamId, playerIds) {
      log.push(`db:awards:${teamId}:${playerIds.join(',')}`);
      return Promise.resolve({ awards: state.awards ?? [], list: state.list ?? null });
    },
    missingSignups(teamId) {
      log.push('db:missingSignups:' + teamId);
      return Promise.resolve(state.missing ?? null);
    },
    inviteCode(teamId) {
      log.push('db:inviteCode:' + teamId);
      return Promise.resolve(state.invite === undefined ? 'phoenix-abc123' : state.invite);
    },
    posts(teamId) {
      log.push('db:posts:' + teamId);
      return Promise.resolve(state.posts ?? []);
    },
    setRsvp(...args) {
      log.push('db:setRsvp');
      saved.push(args);
      return Promise.resolve(state.rsvpRefusal ?? null);
    },
    leave(personId, teamId) {
      log.push(`db:leave:${personId}:${teamId}`);
      return Promise.resolve(state.leave ?? null);
    },
    setLeave(...args) {
      log.push('db:setLeave');
      saved.push(args);
      return Promise.resolve(state.leaveRefusal ?? null);
    },
    endLeave(...args) {
      log.push('db:endLeave');
      saved.push(args);
      return Promise.resolve(state.leaveRefusal ?? null);
    },
    simTeam(teamId, playerIds) {
      log.push(`db:simTeam:${teamId}:${playerIds.join(',')}`);
      const roster = state.roster === undefined ? { className: 'Warlock', spec: 'Affliction' } : state.roster;
      return Promise.resolve({
        config: state.config ?? null,
        specs: SPECS,
        roster: new Map(roster ? playerIds.map((id) => [id, roster]) : [])
      });
    },
    savedSims(playerIds) {
      log.push('db:savedSims:' + playerIds.join(','));
      return state.sims === 'fails' ? Promise.reject(new Error('read failed')) : Promise.resolve(state.sims ?? []);
    },
    simItems(wowIds) {
      log.push('db:simItems:' + wowIds.length);
      return state.simItems === 'fails'
        ? Promise.reject(new Error('read failed'))
        : Promise.resolve(state.simItems ?? []);
    },
    saveSims(...args) {
      log.push('db:saveSims');
      saved.push(args);
      return Promise.resolve(state.simSaved ?? { ok: true });
    },
    receivedItems(discordId, teamId, search) {
      log.push(`db:receivedItems:${discordId}:${teamId}:${search}`);
      return state.itemsFail ? Promise.reject(new Error('read failed')) : Promise.resolve(state.items ?? []);
    },
    boeItems() {
      log.push('db:boeItems');
      return Promise.resolve(["Bound Serpent's Jade Eye", 'Shroud of the Sundered Veil']);
    },
    boeCharacters(discordId, teamId) {
      log.push(`db:boeCharacters:${discordId}:${teamId}`);
      return Promise.resolve(['Katorrí-Stormrage', 'Katalt-Illidan']);
    },
    submitBoe(...args) {
      log.push('db:submitBoe');
      if (state.boeSaveBreaks) return Promise.reject(new Error('connection lost'));
      saved.push(args);
      return Promise.resolve(
        state.boe ?? { ok: true, id: 41, item: 'Shroud of the Sundered Veil', finder: 'Katorrí-Stormrage' }
      );
    },
    announceBoe(id) {
      log.push('db:announceBoe:' + id);
      return state.boePostFails ? Promise.reject(new Error('no post')) : Promise.resolve();
    },
    submitReceived(...args) {
      log.push('db:submitReceived');
      saved.push(args);
      return Promise.resolve(
        state.received ?? { ok: true, item: 'Voidwrought Grips', slot: 'Hands', autoApproved: true }
      );
    }
  };
  const rec = recordingFetch(discord);
  const fetch = ((input: string | URL | Request, init?: RequestInit) => {
    log.push('fetch:' + (init?.method ?? 'GET') + ' ' + String(input).replace(API, ''));
    return rec.fetch(input, init);
  }) as typeof globalThis.fetch;
  const env = new Map([
    ['DISCORD_PUBLIC_KEY', PUBLIC_KEY],
    ['DISCORD_BOT_TOKEN', 'bot-token'],
    ['SITE_URL', 'https://site.test']
  ]);
  const deps: Deps = {
    fetch,
    env: { get: (k) => env.get(k) },
    db,
    sheets: fakeSheets(sheetState).db,
    now: () => NOW,
    sleep: () => Promise.resolve(),
    waitUntil: (work) => {
      log.push('waitUntil');
      pending.push(work);
    }
  };
  return { deps, log, calls: rec.calls, recorded, saved, settle: () => Promise.all(pending) };
}

const ok = (body: unknown = {}) => new Response(JSON.stringify(body), { status: 200 });
const dmChannel = () => ok({ id: '600000000000000006' });

// ── The signature ─────────────────────────────────────────────────────────

Deno.test('signature: a correctly signed body verifies', async () => {
  assert(await verifySignature(PUBLIC_KEY, await sign('{"type":1}'), TIMESTAMP, '{"type":1}'));
});

const BAD: [
  string,
  (body: string) => Record<string, string | null> | Promise<Record<string, string | null>>,
  string?
][] = [
  ['a tampered body', () => ({}), '{"type":1,"x":1}'],
  ['a wrong signature', () => ({ 'X-Signature-Ed25519': 'ab'.repeat(64) })],
  ['a wrong timestamp', () => ({ 'X-Signature-Timestamp': '1762092001' })],
  [
    'a signature from another key',
    async (body) => ({ 'X-Signature-Ed25519': await sign(body, TIMESTAMP, otherKeys.privateKey) })
  ],
  ['no signature header', () => ({ 'X-Signature-Ed25519': null })],
  ['no timestamp header', () => ({ 'X-Signature-Timestamp': null })],
  ['a signature that is not hex', () => ({ 'X-Signature-Ed25519': 'not-hex' })]
];

for (const [what, headers, tampered] of BAD) {
  Deno.test(`signature: ${what} is a 401 with no body and no read`, async () => {
    const { deps, log } = setup();
    const body = JSON.stringify(sub('officer', 'nudge-missing'));
    const req = await signed(sub('officer', 'nudge-missing'), await headers(body));
    const sent = tampered ? new Request(req, { body: tampered }) : req;
    const res = await handle(sent, deps);
    assertEquals(res.status, 401);
    assertEquals(await res.text(), '');
    assertEquals(log, []);
  });
}

Deno.test('signature: no public key set refuses everything', async () => {
  const { deps, log } = setup();
  const res = await handle(await signed({ type: 1 }), { ...deps, env: { get: () => undefined } });
  assertEquals(res.status, 401);
  assertEquals(log, []);
});

// ── Routing ───────────────────────────────────────────────────────────────

Deno.test('PING answers PONG before any read', async () => {
  const { deps, log } = setup();
  const res = await handle(await signed({ type: 1, application_id: APP, token: 't' }), deps);
  assertEquals(await res.json(), { type: 1 });
  assertEquals(res.headers.get('X-WGA-Version'), VERSION);
  assertEquals(log, []);
});

for (const [what, interaction] of [
  ['an old command', command('fairness')],
  ['the retired /about', command('about')],
  ['the old top-level /nudge-missing', command('nudge-missing')],
  ['an unknown subcommand', sub('officer', 'fairness')]
] as const) {
  Deno.test(`${what} is refused, only to the caller, with nothing read`, async () => {
    const { deps, log } = setup();
    const res = await handle(await signed(interaction), deps);
    assertEquals(await res.json(), { type: 4, data: { content: UNKNOWN_COMMAND, flags: 64 } });
    assertEquals(log, []);
  });
}

Deno.test('a button this bot does not know is refused, only to the caller, with nothing read', async () => {
  const { deps, log } = setup();
  const res = await handle(await signed({ ...command('x'), type: 3, data: { custom_id: 'something-else' } }), deps);
  assertEquals(await res.json(), { type: 4, data: { content: UNKNOWN_COMMAND, flags: 64 } });
  assertEquals(log, []);
});

Deno.test("the team box lists this server's teams, filtered by what's typed", async () => {
  const { deps, log } = setup({ teams: [HELLFIRE, PHOENIX] });
  const res = await handle(
    await signed({
      ...sub('officer', 'nudge-missing', {}, [{ name: 'team', value: 'pho', focused: true }]),
      type: 4
    }),
    deps
  );
  assertEquals(await res.json(), { type: 8, data: { choices: [{ name: 'Phoenix', value: '1' }] } });
  assertEquals(log, ['db:teamsInServer:' + SERVER]);
});

Deno.test('/nudge-missing in a DM is refused at once and reads nothing', async () => {
  const { deps, log } = setup();
  const res = await handle(await signed(sub('officer', 'nudge-missing', { guild_id: undefined })), deps);
  assertEquals(await res.json(), { type: 4, data: { content: NOT_IN_SERVER, flags: 64 } });
  assertEquals(log, []);
});

// Settled after "thinking", since reading the server's teams could take
// Discord's 3 seconds: the refusal edits that answer.
const refusals: [string, Team[], unknown[] | undefined, string][] = [
  ['in a server no team has set', [], undefined, NO_TEAMS],
  ["with another server's team", [PHOENIX], [{ name: 'team', value: '9' }], UNKNOWN_TEAM]
];

for (const [what, teams, options, message] of refusals) {
  Deno.test(`/nudge-missing ${what} is refused and nudges nobody`, async () => {
    const { deps, log, calls, settle } = setup({ teams }, [ok()]);
    const res = await handle(await signed(sub('officer', 'nudge-missing', {}, options)), deps);
    assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
    await settle();
    assert(!log.some((l) => l.startsWith('db:hasTeamPermission') || l.startsWith('db:setupStatus')));
    assertEquals(calls.length, 1);
    assert(calls[0].url.endsWith('/messages/@original'));
    assertEquals(JSON.parse(calls[0].body!).content, message);
  });
}

// ── /nudge-missing ────────────────────────────────────────────────────────

Deno.test('/nudge-missing answers "thinking" before any setup read or Discord call', async () => {
  const { deps, log, settle } = setup({}, [dmChannel(), ok(), ok()]);
  const res = await handle(await signed(sub('officer', 'nudge-missing')), deps);
  // Nothing was read before the answer came back, not even the server's teams.
  assertEquals([...log], ['waitUntil']);
  assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
  await settle();
  assertEquals(log.slice(1, 6), [
    'db:teamsInServer:' + SERVER,
    `db:hasTeamPermission:${OFFICER}:1:manage_loot`,
    `db:hasTeamPermission:${OFFICER}:1:view_loot`,
    'db:setupStatus:1',
    `db:nudgedSince:500000000000000005:${new Date(NOW.getTime() - COOLDOWN_MS).toISOString()}`
  ]);
});

Deno.test('/nudge-missing uses the team picked in a server with two', async () => {
  const { deps, log, settle } = setup({ teams: [PHOENIX, HELLFIRE] }, [dmChannel(), ok(), ok()]);
  await handle(await signed(sub('officer', 'nudge-missing', {}, [{ name: 'team', value: '2' }])), deps);
  await settle();
  assert(log.includes('db:setupStatus:2'));
});

Deno.test('/nudge-missing DMs the raider, then records the cooldown, then edits the answer', async () => {
  const { deps, log, calls, recorded, settle } = setup({}, [dmChannel(), ok(), ok()]);
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assertEquals(log.slice(6), [
    'fetch:POST /users/@me/channels',
    'fetch:POST /channels/600000000000000006/messages',
    'db:recordNudge:500000000000000005',
    `fetch:PATCH /webhooks/${APP}/interaction-token/messages/@original`
  ]);
  assertEquals(JSON.parse(calls[0].body!), { recipient_id: '500000000000000005' });
  assertEquals(calls[0].headers.authorization, 'Bot bot-token');
  const dm = JSON.parse(calls[1].body!);
  assertEquals(dm.allowed_mentions, { parse: [] });
  assertEquals(dm.embeds[0].title, 'Phoenix -- Setup Reminder');
  assertEquals(dm.embeds[0].fields, [
    { name: 'Update it here', value: 'https://site.test/#profile/Katorr%C3%AD/wishlist' }
  ]);
  assertEquals(recorded, [{ discordId: '500000000000000005', categories: ['no-wishlist'] }]);
  const summary = JSON.parse(calls[2].body!);
  assertEquals(summary.allowed_mentions, { parse: [] });
  assertEquals(summary.embeds[0].fields[0], { name: 'Nudged (1)', value: 'Katorrí-Stormrage' });
});

Deno.test('/nudge-missing skips a raider nudged for the same thing in the last day, whatever the team', async () => {
  const { deps, log, calls, recorded, settle } = setup(
    { recent: [{ discordId: '500000000000000005', category: 'no-wishlist' }] },
    [ok()]
  );
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assert(!log.includes('fetch:POST /users/@me/channels'));
  assertEquals(recorded, []);
  assertEquals(JSON.parse(calls[0].body!).embeds[0].fields[1], {
    name: 'Skipped -- nudged in last 24h (1)',
    value: 'Katorrí-Stormrage'
  });
});

Deno.test('/nudge-missing still nudges for a category the last DM did not cover', async () => {
  const { deps, recorded, settle } = setup(
    {
      rows: [row({ wishlist_count: 3, missing_bis_rows: ['Head'] })],
      recent: [{ discordId: '500000000000000005', category: 'no-wishlist' }]
    },
    [dmChannel(), ok(), ok()]
  );
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assertEquals(recorded, [{ discordId: '500000000000000005', categories: ['incomplete-wishlist'] }]);
});

Deno.test('/nudge-missing: a DM that fails records no cooldown and is listed', async () => {
  const { deps, calls, recorded, settle } = setup({}, [
    dmChannel(),
    new Response('{"code":50007}', { status: 403 }),
    ok()
  ]);
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assertEquals(recorded, []);
  const fields = JSON.parse(calls[2].body!).embeds[0].fields;
  assertEquals(fields[2], { name: "Couldn't DM -- DMs closed? (1)", value: 'Katorrí-Stormrage' });
});

for (const held of [[], ['view_loot'], ['manage_loot']]) {
  Deno.test(`/nudge-missing from someone holding only [${held}] reads and DMs nothing`, async () => {
    const { deps, log, calls, settle } = setup({ held }, [ok()]);
    await handle(await signed(sub('officer', 'nudge-missing')), deps);
    await settle();
    assert(!log.includes('db:setupStatus:1'));
    assertEquals(calls.length, 1);
    assertEquals(JSON.parse(calls[0].body!).content, NOT_ALLOWED('Phoenix'));
  });
}

Deno.test("/nudge-missing refused: the answer is an edit of the caller's own reply", async () => {
  const { deps, calls, settle } = setup({ held: [] }, [ok()]);
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assert(calls[0].url.endsWith(`/webhooks/${APP}/interaction-token/messages/@original`));
});

Deno.test('/nudge-missing with no member on the interaction is refused the same way', async () => {
  const { deps, log, calls, settle } = setup({}, [ok()]);
  await handle(await signed(sub('officer', 'nudge-missing', { member: undefined })), deps);
  await settle();
  assert(!log.some((l) => l.startsWith('db:hasTeamPermission') || l.startsWith('db:setupStatus')));
  assertEquals(JSON.parse(calls[0].body!).content, NOT_ALLOWED('Phoenix'));
});

Deno.test('/nudge-missing: a failed read still answers the officer', async () => {
  const { deps, calls, settle } = setup({ statusFails: true }, [ok()]);
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assertEquals(calls.length, 1);
  assert(calls[0].url.endsWith('/messages/@original'));
  assert(JSON.parse(calls[0].body!).content.startsWith("Couldn't finish the check"));
});

Deno.test('/nudge-missing waits out one 429 and tries again', async () => {
  const { deps, recorded, settle } = setup({}, [
    new Response('{"retry_after":0.5}', { status: 429 }),
    dmChannel(),
    ok(),
    ok()
  ]);
  await handle(await signed(sub('officer', 'nudge-missing')), deps);
  await settle();
  assertEquals(recorded.length, 1);
});

// -- The signup sheet's Refresh button (#960) ----------------------------------

const press = (customId: string) => ({
  type: 3,
  application_id: APP,
  token: 'interaction-token',
  guild_id: SERVER,
  member: { user: { id: OFFICER } },
  data: { custom_id: customId }
});

Deno.test('Refresh answers "the message will change" at once, then edits the sheet for that night', async () => {
  // The bot's emojis first (no application id, so no icons), then the edit.
  const { deps, log, calls, settle } = setup({}, [ok({}), ok({ id: 'm9' })], {
    nights: { '2026-11-05': RAID },
    rows: { '2026-11-05': { channelId: CHANNEL, messageId: 'm9' } }
  });
  const res = await handle(await signed(press('signup-sheet-refresh:1:2026-11-05')), deps);
  assertEquals(await res.json(), { type: 6 });
  assertEquals(log, ['waitUntil']);
  await settle();
  assertEquals(
    calls.map((c) => `${c.method} ${c.url.replace(API, '')}`),
    ['GET /applications/@me', `PATCH /channels/${CHANNEL}/messages/m9`]
  );
  assertEquals(JSON.parse(calls[1].body!).embeds[0].title, 'Phoenix — Raid Night');
});

Deno.test('Refresh on a night no sheet is posted for changes nothing', async () => {
  const { deps, calls, settle } = setup({}, [], { nights: { '2026-11-05': RAID } });
  const res = await handle(await signed(press('signup-sheet-refresh:1:2026-11-05')), deps);
  assertEquals(await res.json(), { type: 6 });
  await settle();
  assertEquals(calls.length, 0);
});

// -- The signup sheet's "Set your status" dropdown (#983) --------------------------

const pick = (value: string, date = '2026-11-05') => ({
  ...press(`signup-sheet-status:1:${date}`),
  data: { custom_id: `signup-sheet-status:1:${date}`, values: [value] }
});
const submitNote = (status: string, note: string, date = '2026-11-05') => ({
  ...press(''),
  type: 5,
  data: {
    custom_id: `signup-sheet-note:1:${date}:${status}`,
    components: [{ type: 1, components: [{ type: 4, custom_id: 'note', value: note }] }]
  }
});
const POSTED = { nights: { '2026-11-05': RAID }, rows: { '2026-11-05': { channelId: CHANNEL, messageId: 'm9' } } };
// The reply only the raider sees: the edit of their "thinking" answer.
const reply = (calls: { url: string; body?: string | null }[]) =>
  JSON.parse(calls.find((c) => c.url.endsWith('/messages/@original'))!.body!).content;

Deno.test('picking an answer that wants a reason opens the note pop-up at once, reading nothing', async () => {
  const { deps, log, calls } = setup();
  const res = await handle(await signed(pick('Late')), deps);
  const body = await res.json();
  assertEquals(body.type, 9);
  assertEquals(body.data.custom_id, 'signup-sheet-note:1:2026-11-05:Late');
  assertEquals(body.data.components[0].components[0].required, true);
  assertEquals(log, []);
  assertEquals(calls.length, 0);
});

Deno.test(
  'the note saves the answer for the account that pressed it, then the sheet is brought up to date',
  async () => {
    const { deps, saved, calls, settle } = setup({}, [ok(), ok({}), ok({ id: 'm9' })], POSTED);
    const res = await handle(await signed(submitNote('Late', '  traffic  ')), deps);
    assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
    await settle();
    assertEquals(saved, [[OFFICER, 1, '2026-11-05', 'Late', 'traffic']]);
    assertEquals(reply(calls), SAVED('Late', 'Thursday, November 5'));
    assertEquals(calls[calls.length - 1].method, 'PATCH');
    assert(calls[calls.length - 1].url.endsWith(`/channels/${CHANNEL}/messages/m9`));
  }
);

Deno.test('Clear saves no answer: back to Present on a normal night', async () => {
  const { deps, saved, calls, settle } = setup({}, [ok(), ok({}), ok({ id: 'm9' })], POSTED);
  const res = await handle(await signed(pick('clear')), deps);
  assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
  await settle();
  assertEquals(saved, [[OFFICER, 1, '2026-11-05', null, null]]);
  assertEquals(reply(calls), CLEARED('Thursday, November 5', false));
});

Deno.test('Attending saves at once, with no pop-up', async () => {
  const optional = { nights: { '2026-11-05': { ...RAID, isOptional: true } } };
  const { deps, saved, settle } = setup({}, [ok()], optional);
  const res = await handle(await signed(pick('Attending')), deps);
  assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
  await settle();
  assertEquals(saved, [[OFFICER, 1, '2026-11-05', 'Attending', null]]);
});

Deno.test("the database's refusal is told in plain words, and the sheet is left alone", async () => {
  const { deps, calls, settle } = setup({ rsvpRefusal: 'Bench players cannot set an RSVP status.' }, [ok()], POSTED);
  await handle(await signed(pick('clear')), deps);
  await settle();
  assertEquals(reply(calls), BENCH);
  assertEquals(calls.length, 1);
});

Deno.test('an answer the team turned off since the sheet was posted is refused in plain words (#1932)', async () => {
  const { deps, calls, settle } = setup(
    { rsvpRefusal: 'Your team has turned off the Tentative answer.' },
    [ok()],
    POSTED
  );
  await handle(await signed(pick('clear')), deps);
  await settle();
  assertEquals(reply(calls), ANSWER_OFF);
});

Deno.test('a sheet that fails to refresh still tells the raider their answer saved', async () => {
  const { deps, calls, settle } = setup({}, [ok()], POSTED);
  deps.sheets.teamSheets = () => Promise.reject(new Error('read failed'));
  await handle(await signed(pick('clear')), deps);
  await settle();
  assertEquals(reply(calls), CLEARED('Thursday, November 5', false));
  assertEquals(calls.length, 1);
});

Deno.test('a raid that has passed is refused before anything is saved', async () => {
  const { deps, saved, calls, settle } = setup({}, [ok()], { nights: { '2026-10-27': RAID } });
  await handle(await signed(submitNote('Absent', 'sick', '2026-10-27')), deps);
  await settle();
  assertEquals(saved, []);
  assertEquals(reply(calls), RAID_OVER);
});

Deno.test('a pick the dropdown never offers is refused', async () => {
  const { deps, saved } = setup();
  const res = await handle(await signed(pick('Present')), deps);
  assertEquals((await res.json()).data.content, UNKNOWN_COMMAND);
  assertEquals(saved, []);
});

// -- The team box on every command (#961) ---------------------------------------

Deno.test('the team box works the same under /raider', async () => {
  const { deps } = setup({ teams: [HELLFIRE, PHOENIX] });
  const res = await handle(
    await signed({ ...sub('raider', 'me', {}, [{ name: 'team', value: 'hell', focused: true }]), type: 4 }),
    deps
  );
  assertEquals(await res.json(), { type: 8, data: { choices: [{ name: 'Hellfire Rollers', value: '2' }] } });
});

// -- Refusals, for each new command ------------------------------------------------

// What one command answered, once its work has run: the last call is the
// edit of the caller's own "thinking" answer.
async function answer(interaction: unknown, state: State = {}, discord: Response[] = [ok()], sheetState?: SheetState) {
  const s = setup(state, discord, sheetState);
  const res = await handle(await signed(interaction), s.deps);
  assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
  assertEquals(s.log[0], 'waitUntil');
  await s.settle();
  const last = s.calls[s.calls.length - 1];
  assert(last.url.endsWith(`/webhooks/${APP}/interaction-token/messages/@original`));
  return { ...s, body: JSON.parse(last.body!) };
}

const NEW_COMMANDS: [string, string, string][] = [
  ['/raider me', 'raider', 'me'],
  ['/raider schedule', 'raider', 'schedule'],
  ['/raider received', 'raider', 'received'],
  ['/raider sim', 'raider', 'sim'],
  ['/boe found', 'boe', 'found'],
  ['/officer invite', 'officer', 'invite']
];

for (const [name, group, subName] of NEW_COMMANDS) {
  Deno.test(`${name} with another server's team is refused before reading who's asking`, async () => {
    const { body, log } = await answer(sub(group, subName, {}, [{ name: 'team', value: '9' }]));
    assertEquals(body.content, UNKNOWN_TEAM);
    assert(!log.some((l) => l.startsWith('db:member') || l.startsWith('db:hasTeamPermission')));
  });

  Deno.test(`${name} with no team picked in a server with two is refused`, async () => {
    const { body } = await answer(sub(group, subName), { teams: [PHOENIX, HELLFIRE], held: [INVITE_PERMISSION] });
    assertEquals(body.content, PICK_TEAM);
  });

  Deno.test(`${name} in a server no team has set is refused`, async () => {
    const { body } = await answer(sub(group, subName), { teams: [] });
    assertEquals(body.content, NO_TEAMS);
  });

  Deno.test(`${name} in a DM is refused at once and reads nothing`, async () => {
    const { deps, log } = setup();
    const res = await handle(await signed(sub(group, subName, { guild_id: undefined })), deps);
    assertEquals(await res.json(), { type: 4, data: { content: NOT_IN_SERVER, flags: 64 } });
    assertEquals(log, []);
  });
}

for (const [name, group, subName] of NEW_COMMANDS.slice(0, 5)) {
  Deno.test(`${name} from a Discord account on no profile points them to claim one`, async () => {
    const { body, log } = await answer(sub(group, subName), { member: null });
    assertEquals(body.content, NO_PROFILE('https://site.test'));
    assert(!log.some((l) => l.startsWith('db:setupStatus') || l.startsWith('db:awards')));
  });

  Deno.test(`${name} from someone not on the team is refused`, async () => {
    const { body, log } = await answer(sub(group, subName), { member: { ...KAT, onTeam: false } });
    assertEquals(body.content, NOT_ON_TEAM('Phoenix'));
    assert(!log.some((l) => l.startsWith('db:setupStatus') || l.startsWith('db:awards')));
  });

  Deno.test(`${name} with no member on the interaction is treated as no profile`, async () => {
    const { body, log } = await answer(sub(group, subName, { member: undefined }));
    assertEquals(body.content, NO_PROFILE('https://site.test'));
    assert(!log.some((l) => l.startsWith('db:member')));
  });
}

// -- /raider me ----------------------------------------------------------------------

Deno.test('/raider me shows only their own wishlist, their signup and what they received', async () => {
  const { body, log } = await answer(sub('raider', 'me'), {
    rows: [
      row({ missing_bis_rows: ['Neck', 'Back'], wishlist_count: 14 }),
      row({ player_id: 2, name_realm: 'Someone-Else', wishlist_count: 0 })
    ],
    signup: { seasonName: 'Midnight Season 2', status: 'pending' },
    awards: [
      { itemName: 'Old Ring', awardedAt: '2026-10-20T02:00:00Z', response: 'BiS' },
      { itemName: 'Pretty Hat', awardedAt: '2026-10-28T02:00:00Z', response: 'Xmog' },
      { itemName: 'Shiny Trinket', awardedAt: '2026-10-27T02:00:00Z', response: 'Upgrade' }
    ]
  });
  assert(log.includes(`db:member:${OFFICER}:1`));
  assert(log.includes('db:awards:1:1'));
  const [embed] = body.embeds;
  assertEquals(embed.title, 'Phoenix -- Your loot setup');
  assertEquals(embed.fields, [
    { name: 'Wishlist', value: '**Midnight Season 1**: missing a BiS pick for Neck, Back.' },
    { name: 'Sims', value: 'None yet. Add one with `/raider sim`.' },
    { name: 'Season signup', value: 'Midnight Season 2: signed up, waiting for an officer.' },
    {
      name: 'Items received',
      value: `2 this season. Last: Shiny Trinket, <t:${Date.parse('2026-10-27T02:00:00Z') / 1000}:R>.`
    }
  ]);
  assertEquals(
    body.components[0].components.map((b: { label: string; url: string }) => [b.label, b.url]),
    [
      ['Fix my wishlist', 'https://site.test/#profile/Katorr%C3%AD/wishlist'],
      ['Open my profile', 'https://site.test/#profile/Katorr%C3%AD']
    ]
  );
  // No priority score anywhere.
  assert(!JSON.stringify(body).toLowerCase().includes('priority'));
  assertEquals(body.allowed_mentions, { parse: [] });
});

Deno.test('/raider me with nothing set up yet says so for each part', async () => {
  const { body } = await answer(sub('raider', 'me'), { rows: [], signup: null, awards: [] });
  assertEquals(
    body.embeds[0].fields.map((f: { value: string }) => f.value),
    [
      'No wishlist is open for you right now.',
      'None yet. Add one with `/raider sim`.',
      "Signups for the next season aren't open.",
      'None yet this season.'
    ]
  );
});

Deno.test('/raider me: a season open but no signup, and a wishlist complete', async () => {
  const { body } = await answer(sub('raider', 'me'), {
    rows: [row({ wishlist_count: 16 })],
    signup: { seasonName: 'Midnight Season 2', status: null }
  });
  assertEquals(body.embeds[0].fields[0].value, '**Midnight Season 1**: every slot has a BiS pick.');
  assertEquals(body.embeds[0].fields[2].value, 'Not signed up for Midnight Season 2 yet.');
});

Deno.test("/raider me counts by the team's saved response list once there is one", async () => {
  const { body } = await answer(sub('raider', 'me'), {
    awards: [
      { itemName: 'A', awardedAt: '2026-10-20T02:00:00Z', response: 'BiS' },
      { itemName: 'B', awardedAt: '2026-10-21T02:00:00Z', response: 'OS' },
      { itemName: 'C', awardedAt: '2026-10-22T02:00:00Z', response: 'Something unlisted' }
    ],
    list: {
      buttons: [
        { text: 'bis', countsAs: 'main' },
        { text: 'OS', countsAs: 'off' }
      ],
      groups: []
    }
  });
  // Off spec counts only while no list is saved; an unlisted response is Hidden.
  assert(body.embeds[0].fields[3].value.startsWith('1 this season. Last: A,'));
});

Deno.test('/raider me: a failed read answers "try again", not silence', async () => {
  const { body } = await answer(sub('raider', 'me'), { statusFails: true });
  assertEquals(body.content, BROKE);
});

// -- /raider schedule --------------------------------------------------------------------

Deno.test('/raider schedule lists the coming nights with their own answer, dropping one that started', async () => {
  const optional = { ...RAID, isOptional: true };
  // Sunday's night (yesterday, 9 PM ET) has started; Tuesday's and
  // Thursday's are ahead.
  const { body } = await answer(sub('raider', 'schedule'), {}, [ok()], {
    nights: { '2026-11-01': RAID, '2026-11-03': RAID, '2026-11-05': optional }
  });
  const tue = Date.parse('2026-11-04T02:00:00Z') / 1000;
  const thu = Date.parse('2026-11-06T02:00:00Z') / 1000;
  assertEquals(body.embeds[0].title, 'Phoenix -- Your next raid nights');
  assertEquals(body.embeds[0].description, `<t:${tue}:F>: **Present**\n<t:${thu}:F> (optional): **No response**`);
});

Deno.test("/raider schedule shows their RSVP, not someone else's", async () => {
  const { body } = await answer(sub('raider', 'schedule'), {}, [ok()], {
    nights: { '2026-11-03': RAID },
    rsvps: [
      { playerId: 2, status: 'Absent' },
      { playerId: 1, status: 'Late' }
    ]
  });
  assert(body.embeds[0].description.endsWith('**Late**'));
});

Deno.test('/raider schedule with no nights ahead says so', async () => {
  const { body } = await answer(sub('raider', 'schedule'), {}, [ok()], { nights: {} });
  assertEquals(body.embeds[0].description, 'No raid nights in the next two weeks.');
});

// -- /officer invite ---------------------------------------------------------------------

Deno.test('/officer invite settles the "thinking" answer, then posts the link for the channel', async () => {
  const { deps, calls, log, settle } = setup({ held: ['edit_roster'] }, [ok(), ok()]);
  await handle(await signed(sub('officer', 'invite')), deps);
  await settle();
  assert(log.includes(`db:hasTeamPermission:${OFFICER}:1:edit_roster`));
  // Discord takes the first follow-up after "thinking" as an edit of it, still
  // only the caller's, so the edit has to come first.
  assertEquals(
    calls.map((c) => `${c.method} ${c.url.replace(API, '')}`),
    [`PATCH /webhooks/${APP}/interaction-token/messages/@original`, `POST /webhooks/${APP}/interaction-token`]
  );
  assertEquals(JSON.parse(calls[0].body!).content, INVITE_POSTED('Phoenix'));
  const post = JSON.parse(calls[1].body!);
  assertEquals(post.content, 'Join **Phoenix** on Raid Hub: https://site.test/join/phoenix-abc123');
  // Not "only you": the channel sees it.
  assertEquals(post.flags, undefined);
  assertEquals(post.allowed_mentions, { parse: [] });
});

Deno.test('/officer invite from someone who cannot edit the roster posts nothing', async () => {
  const { body, calls, log } = await answer(sub('officer', 'invite'), { held: ['manage_loot', 'view_loot'] });
  assertEquals(calls.length, 1);
  assertEquals(body.content, INVITE_NOT_ALLOWED('Phoenix'));
  assert(!log.includes('db:inviteCode:1'));
});

Deno.test('/officer invite with no member on the interaction posts nothing', async () => {
  const { body, calls } = await answer(sub('officer', 'invite', { member: undefined }), { held: ['edit_roster'] });
  assertEquals(calls.length, 1);
  assertEquals(body.content, INVITE_NOT_ALLOWED('Phoenix'));
});

Deno.test('/officer invite with no live link says where to make one', async () => {
  const { body, calls } = await answer(sub('officer', 'invite'), { held: ['edit_roster'], invite: null });
  assertEquals(calls.length, 1);
  assertEquals(body.content, NO_INVITE('Phoenix'));
});

Deno.test('/officer invite: a post Discord refuses is not reported as posted', async () => {
  const { body, calls } = await answer(sub('officer', 'invite'), { held: ['edit_roster'] }, [
    ok(),
    new Response('{}', { status: 403 }),
    ok()
  ]);
  assertEquals(calls.length, 3);
  assertEquals(body.content, BROKE);
});

// -- /officer post lineup (#1709) ------------------------------------------------------------

const postLineup = (options: unknown[] = []) =>
  command('officer', {}, [{ type: 2, name: 'post', options: [{ type: 1, name: 'lineup', options }] }]);
const lineupDb = (): LineupDb => ({
  allLineups: () => Promise.resolve([]),
  teamLineup: () =>
    Promise.resolve({
      team: { id: 1, name: 'Phoenix', slug: 'phoenix', serverId: SERVER, quietHours: null, afterRaid: 'finish' },
      setting: { channelId: CHANNEL, pingRoleId: null, weekday: 3, time: '18:00:00', timezone: 'America/New_York' }
    }),
  night: () => Promise.resolve(RAID),
  roster: () => Promise.resolve([]),
  bosses: () => Promise.resolve([{ name: "Nek'zali", position: 1, playerIds: [] }]),
  postedLineup: () => Promise.resolve(null),
  saveLineup: () => Promise.resolve(true),
  updateLineup: () => Promise.resolve(),
  previousWeek: () => Promise.resolve(null),
  markPosted: () => Promise.resolve(),
  unfinishedWeeks: () => Promise.resolve([]),
  finishLineup: () => Promise.resolve()
});

Deno.test('/officer post lineup from someone who cannot edit the schedule posts nothing', async () => {
  const { body, calls, log } = await answer(postLineup(), { held: ['edit_roster'] });
  assert(log.includes(`db:hasTeamPermission:${OFFICER}:1:edit_schedule`));
  assertEquals(calls.length, 1);
  assertEquals(body.content, LINEUP_NOT_ALLOWED('Phoenix'));
});

Deno.test('/officer post lineup refuses a date it cannot read', async () => {
  const { body } = await answer(postLineup([{ name: 'date', value: '2026-02-31' }]), { held: ['edit_schedule'] });
  assertEquals(body.content, LINEUP_BAD_DATE);
});

Deno.test('/officer post lineup posts the night given to the lineup channel, then says so', async () => {
  const s = setup({ held: ['edit_schedule'] }, [ok({ id: CHANNEL, guild_id: SERVER }), ok({ id: 'm1' }), ok()]);
  s.deps.lineups = lineupDb();
  await handle(await signed(postLineup([{ name: 'date', value: '2026-11-05' }])), s.deps);
  await s.settle();
  assertEquals(
    s.calls.map((c) => `${c.method} ${c.url.replace(API, '')}`),
    [
      `GET /channels/${CHANNEL}`,
      `POST /channels/${CHANNEL}/messages`,
      `PATCH /webhooks/${APP}/interaction-token/messages/@original`
    ]
  );
  assertEquals(JSON.parse(s.calls[2].body!).content, LINEUP_POSTED('Phoenix', 'Thursday, November 5'));
});

// -- /help -------------------------------------------------------------------------------

Deno.test("/help lists the server's teams, where their posts go, and only the caller's commands", async () => {
  const { body } = await answer(command('help'), {
    held: ['edit_roster'],
    posts: [{ kind: 'officer_requests', channelId: '800000000000000008' }]
  });
  const [embed] = body.embeds;
  assertEquals(
    embed.fields[0].value,
    `**Phoenix**\n- Raid night posts: <#${CHANNEL}>\n- Officer requests: <#800000000000000008>`
  );
  assertEquals(
    embed.fields[1].value,
    [
      '`/help` -- this message',
      '`/raider me` -- your wishlist, sims, season signup and items received',
      '`/raider schedule` -- your next raid nights and your RSVP for each',
      '`/raider leave` -- set, change or end your leave',
      '`/raider sim` -- add a Raidbots or QE Live sim',
      '`/raider received` -- mark an item you got outside a guild raid as received',
      '`/boe found` -- report a BoE you found',
      '`/mplus start` -- start an M+ group',
      '`/mplus find` -- find an M+ group and ask to join',
      "`/officer invite` -- post the team's invite link"
    ].join('\n')
  );
  assertEquals(embed.footer.text, `The bot was last updated in Raid Hub release ${VERSION}.`);
});

Deno.test("/help shows a team's channels only to people on it, its name to anyone", async () => {
  const { body, log } = await answer(command('help'), {
    teams: [HELLFIRE, PHOENIX],
    member: { ...KAT, onTeam: false },
    posts: [{ kind: 'officer_requests', channelId: '800000000000000008' }]
  });
  assertEquals(body.embeds[0].fields[0].value, '**Hellfire Rollers**\n\n**Phoenix**');
  assert(!log.some((l) => l.startsWith('db:posts')));
});

Deno.test('/help shows /officer nudge-missing only with both loot permissions', async () => {
  const { body } = await answer(command('help'), { member: { ...KAT, onTeam: false } });
  assertEquals(
    body.embeds[0].fields[1].value,
    '`/help` -- this message\n`/officer nudge-missing` -- DM raiders whose loot setup is missing something'
  );
});

Deno.test('/help for a Discord account on no profile lists only /help', async () => {
  const { body, log } = await answer(command('help'), { member: null });
  assertEquals(body.embeds[0].fields[1].value, '`/help` -- this message');
  assert(!log.some((l) => l.startsWith('db:hasTeamPermission')));
});

Deno.test('/help in a server no team has set says so', async () => {
  const { body } = await answer(command('help'), { teams: [] });
  assertEquals(body.embeds[0].fields[0].value, 'No team has set this Discord server on Settings › Discord yet.');
});

// -- /officer missing-signups (#990) ------------------------------------------------------

const person = (nameRealm: string, role: string | null, discordId: string | null, signedUp = false) => ({
  nameRealm,
  role,
  discordId,
  signedUp
});
// 3 of 5 missing: a tank, a healer and a DPS; the two who signed up are left out.
const MID3 = {
  seasonName: 'Midnight Season 3',
  roster: [
    person('Tanky-Stormrage', 'Tank', '510000000000000001'),
    person('Healy-Stormrage', 'Heal', '510000000000000002'),
    person('Stabby-Stormrage', 'Melee', '510000000000000003'),
    person('Done-Stormrage', 'Ranged', '510000000000000004', true),
    person('Also-Stormrage', 'Tank', '510000000000000005', true)
  ]
};
const MANAGE = { held: ['manage_signups'], missing: MID3 };
const missingCmd = (options: unknown[] = []) => sub('officer', 'missing-signups', {}, options);
const remindButton = (teamId = 1) => ({
  ...command('officer'),
  type: 3,
  data: { custom_id: 'missing-signups-remind:' + teamId }
});

Deno.test('/officer missing-signups lists who is missing by role, with the counts and the Signups link', async () => {
  const { body, log } = await answer(missingCmd(), MANAGE);
  assert(log.includes(`db:hasTeamPermission:${OFFICER}:1:manage_signups`));
  const [embed] = body.embeds;
  assertEquals(embed.title, 'Phoenix: 3 not signed up for Midnight Season 3');
  assert(embed.description.startsWith('2 of 5 signed up'));
  assert(embed.description.includes('https://site.test/officer.html?tab=signups'));
  assertEquals(
    embed.fields.map((f: { name: string; value: string }) => [f.name, f.value]),
    [
      ['Tanks (1)', 'Tanky-Stormrage'],
      ['Healers (1)', 'Healy-Stormrage'],
      ['DPS (1)', 'Stabby-Stormrage']
    ]
  );
  assertEquals(body.components[0].components[0].custom_id, 'missing-signups-remind:1');
});

Deno.test('/officer missing-signups with everyone signed up has no reminder button', async () => {
  const roster = MID3.roster.map((r) => ({ ...r, signedUp: true }));
  const { body } = await answer(missingCmd(), { held: ['manage_signups'], missing: { ...MID3, roster } });
  assertEquals(body.embeds[0].title, 'Phoenix: everyone has signed up for Midnight Season 3');
  assertEquals(body.components, []);
});

Deno.test('/officer missing-signups when signups are not open says so and lists nobody', async () => {
  const { body } = await answer(missingCmd(), { held: ['manage_signups'], missing: null });
  assert(body.content.includes("aren't open"));
  assertEquals(body.embeds, undefined);
});

Deno.test('/officer missing-signups without Manage signups is refused before reading the roster', async () => {
  const { body, log } = await answer(missingCmd(), { held: ['manage_loot', 'view_loot'], missing: MID3 });
  assertEquals(body.content, MISSING_NOT_ALLOWED('Phoenix'));
  assert(!log.includes('db:missingSignups:1'));
});

Deno.test("/officer missing-signups for another server's team is refused", async () => {
  const { body, log } = await answer(missingCmd([{ name: 'team', value: '9' }]), MANAGE);
  assertEquals(body.content, UNKNOWN_TEAM);
  assert(!log.some((l) => l.startsWith('db:hasTeamPermission') || l.startsWith('db:missingSignups')));
});

Deno.test('/help lists /officer missing-signups only for Manage signups', async () => {
  const yes = await answer(command('help'), { member: { ...KAT, onTeam: false }, held: ['manage_signups'] });
  assert(yes.body.embeds[0].fields[1].value.includes('/officer missing-signups'));
  const no = await answer(command('help'), { member: { ...KAT, onTeam: false }, held: [] });
  assert(!no.body.embeds[0].fields[1].value.includes('/officer missing-signups'));
});

// The button.

async function pressRemind(state: State, discord: Response[], interaction: unknown = remindButton()) {
  const s = setup(state, discord);
  const res = await handle(await signed(interaction), s.deps);
  assertEquals(await res.json(), { type: 5, data: { flags: 64 } });
  await s.settle();
  const last = s.calls[s.calls.length - 1];
  return { ...s, body: JSON.parse(last.body!) };
}

const dmsTo = (calls: { url: string }[]) => calls.filter((c) => c.url.endsWith('/users/@me/channels')).length;

Deno.test('the reminder button DMs each missing raider, records after each DM, and reports who', async () => {
  const { calls, recorded, log, body } = await pressRemind(MANAGE, [
    dmChannel(),
    ok(),
    dmChannel(),
    ok(),
    dmChannel(),
    ok(),
    ok()
  ]);
  const dms = calls.filter((c) => c.url.endsWith('/messages') && !c.url.includes('webhooks'));
  assertEquals(dms.length, 3);
  const embed = JSON.parse(dms[0].body!).embeds[0];
  assertEquals(embed.title, 'Phoenix -- Signup Reminder');
  assert(embed.description.includes('Midnight Season 3'));
  assertEquals(embed.fields[0].value, 'https://site.test/#signup');
  assertEquals(
    recorded.map((r) => [r.discordId, r.categories]),
    [
      ['510000000000000001', ['signup-reminder']],
      ['510000000000000002', ['signup-reminder']],
      ['510000000000000003', ['signup-reminder']]
    ]
  );
  // The record follows its DM, not the other way round.
  assert(
    log.indexOf('db:recordNudge:510000000000000001') > log.indexOf('fetch:POST /channels/600000000000000006/messages')
  );
  assertEquals(body.embeds[0].fields[0].name, 'Reminded (3)');
});

Deno.test('the reminder button skips a raider reminded in the last day', async () => {
  const { calls, recorded, body } = await pressRemind(
    { ...MANAGE, recent: [{ discordId: '510000000000000001', category: 'signup-reminder' }] },
    [dmChannel(), ok(), dmChannel(), ok(), ok()]
  );
  assertEquals(
    recorded.map((r) => r.discordId),
    ['510000000000000002', '510000000000000003']
  );
  assertEquals(dmsTo(calls), 2);
  assertEquals(body.embeds[0].fields[1], { name: 'Skipped -- reminded in last 24h (1)', value: 'Tanky-Stormrage' });
});

Deno.test('a wishlist nudge does not count as a signup reminder', async () => {
  const { recorded } = await pressRemind(
    { ...MANAGE, recent: [{ discordId: '510000000000000001', category: 'no-wishlist' }] },
    [dmChannel(), ok(), dmChannel(), ok(), dmChannel(), ok(), ok()]
  );
  assertEquals(recorded.length, 3);
});

Deno.test('a DM that fails is reported as closed and does not use up the day', async () => {
  const { recorded, body } = await pressRemind(MANAGE, [
    new Response('{}', { status: 403 }),
    dmChannel(),
    ok(),
    dmChannel(),
    ok(),
    ok()
  ]);
  assertEquals(
    recorded.map((r) => r.discordId),
    ['510000000000000002', '510000000000000003']
  );
  assertEquals(body.embeds[0].fields[2], { name: "Couldn't DM -- DMs closed? (1)", value: 'Tanky-Stormrage' });
});

Deno.test('a missing raider with no Discord account is listed, not DMed', async () => {
  const roster = [person('Ghost-Stormrage', 'Tank', null), person('Real-Stormrage', 'Heal', '510000000000000009')];
  const { calls, body } = await pressRemind({ held: ['manage_signups'], missing: { ...MID3, roster } }, [
    dmChannel(),
    ok(),
    ok()
  ]);
  assertEquals(dmsTo(calls), 1);
  assertEquals(body.embeds[0].fields.at(-1), { name: 'No Discord account on Raid Hub (1)', value: 'Ghost-Stormrage' });
});

Deno.test('one person with two missing characters gets one DM', async () => {
  const roster = [
    person('Main-Stormrage', 'Tank', '510000000000000009'),
    person('Alt-Stormrage', 'Heal', '510000000000000009')
  ];
  const { calls, recorded } = await pressRemind({ held: ['manage_signups'], missing: { ...MID3, roster } }, [
    dmChannel(),
    ok(),
    ok()
  ]);
  assertEquals(dmsTo(calls), 1);
  assertEquals(recorded.length, 1);
});

Deno.test('the reminder button checks Manage signups again, so someone without it DMs nobody', async () => {
  const { calls, recorded, body } = await pressRemind({ held: [], missing: MID3 }, [ok()]);
  assertEquals(calls.length, 1);
  assertEquals(recorded, []);
  assertEquals(body.content, MISSING_NOT_ALLOWED('Phoenix'));
});

Deno.test("the reminder button for another server's team DMs nobody", async () => {
  const { calls, recorded, body } = await pressRemind(MANAGE, [ok()], remindButton(9));
  assertEquals(calls.length, 1);
  assertEquals(recorded, []);
  assertEquals(body.content, UNKNOWN_TEAM);
});

Deno.test('the reminder button after signups closed DMs nobody', async () => {
  const { calls, recorded, body } = await pressRemind({ held: ['manage_signups'], missing: null }, [ok()]);
  assertEquals(calls.length, 1);
  assertEquals(recorded, []);
  assert(body.content.includes("aren't open"));
});

// -- /raider leave (#1985) ---------------------------------------------------------------

// NOW is Nov 2 in Eastern time.
const button = (customId: string, over: Record<string, unknown> = {}) => ({
  ...command('x'),
  type: 3,
  member: { user: { id: KAT_DISCORD } },
  data: { custom_id: customId },
  ...over
});
const KAT_DISCORD = '500000000000000005';
const popUp = (fields: Record<string, string>) => ({
  ...command('x'),
  type: 5,
  member: { user: { id: KAT_DISCORD } },
  data: {
    custom_id: 'raider-leave-save:1',
    components: Object.entries(fields).map(([custom_id, value]) => ({ type: 1, components: [{ custom_id, value }] }))
  }
});
const ON_LEAVE: Leave = { startsOn: '2026-10-30', endsOn: '2026-11-20', reason: 'Surgery' };

Deno.test('readDay reads the ways a raider types a date, and the nearest year when none is given', () => {
  const today = '2026-12-01';
  assertEquals(readDay('2026-12-03', today), '2026-12-03');
  assertEquals(readDay('12/3', today), '2026-12-03');
  assertEquals(readDay('12/3/27', today), '2027-12-03');
  assertEquals(readDay('Dec 3', today), '2026-12-03');
  assertEquals(readDay('december 3rd', today), '2026-12-03');
  assertEquals(readDay('Dec 3, 2026', today), '2026-12-03');
  assertEquals(readDay('Jan 5', today), '2027-01-05');
  assertEquals(readDay('Nov 28', today), '2026-11-28');
  // An end date takes the first match on or after the start: a long deployment.
  assertEquals(readDay('Jul 1', today, '2026-12-03'), '2027-07-01');
  assertEquals(readDay('Dec 20', today, '2026-12-03'), '2026-12-20');
  for (const bad of ['next tuesday', 'Decmber 3', '2/30', '13/1', '', 'Dec']) assertEquals(readDay(bad, today), null);
});

Deno.test('/raider leave, not on leave: says so, with Set leave', async () => {
  const { body, log } = await answer(sub('raider', 'leave'));
  assert(log.includes('db:leave:3:1'));
  assert(body.content.includes("You're not on leave with **Phoenix**"));
  assertEquals(body.components[0].components[0].custom_id, 'raider-leave-set:1');
});

Deno.test('/raider leave, on leave: the dates and why, with Change dates and End leave now', async () => {
  const { body } = await answer(sub('raider', 'leave'), { leave: ON_LEAVE });
  assertEquals(body.embeds[0].title, 'On Extended Leave with Phoenix');
  assertEquals(
    body.embeds[0].fields.map((f: { value: string }) => f.value),
    ['Oct 30 to Nov 20', 'Surgery']
  );
  assertEquals(
    body.components[0].components.map((c: { label: string; custom_id: string }) => [c.label, c.custom_id]),
    [
      ['Change dates', 'raider-leave-edit:1:2026-10-30:2026-11-20'],
      ['End leave now', 'raider-leave-end:1']
    ]
  );
});

Deno.test('/raider leave, leave that ended: reads as none', async () => {
  const { body } = await answer(sub('raider', 'leave'), { leave: { ...ON_LEAVE, endsOn: '2026-11-01' } });
  assertEquals(body.components[0].components[0].label, 'Set leave');
});

Deno.test('Set leave opens the pop-up at once, with no read', async () => {
  const { deps, log } = setup();
  const res = await handle(await signed(button('raider-leave-set:1')), deps);
  const json = await res.json();
  assertEquals(json.type, 9);
  assertEquals(json.data.custom_id, 'raider-leave-save:1');
  assertEquals(
    json.data.components.map((r: { components: { custom_id: string; required: boolean }[] }) => [
      r.components[0].custom_id,
      r.components[0].required
    ]),
    [
      ['from', true],
      ['until', false],
      ['why', true]
    ]
  );
  assertEquals(log, []);
});

Deno.test('Change dates fills the pop-up from the button and the message it sits on', async () => {
  const { deps } = setup();
  const message = {
    id: 'm1',
    embeds: [
      {
        fields: [
          { name: 'Away', value: 'x' },
          { name: 'Why', value: 'Surgery' }
        ]
      }
    ]
  };
  const res = await handle(await signed(button('raider-leave-edit:1:2026-10-30:', { message })), deps);
  const values = (await res.json()).data.components.map(
    (r: { components: { value?: string }[] }) => r.components[0].value
  );
  assertEquals(values, ['2026-10-30', undefined, 'Surgery']);
});

Deno.test('the pop-up saves the leave as typed, for the account that sent it, and shows it', async () => {
  const { body, saved } = await answer(popUp({ from: 'Nov 5', until: '12/1', why: 'Moving' }), { leave: ON_LEAVE });
  assertEquals(saved, [[KAT_DISCORD, 1, '2026-11-05', '2026-12-01', 'Moving']]);
  assertEquals(body.content, LEAVE_SAVED);
  assertEquals(body.embeds[0].title, 'On Extended Leave with Phoenix');
});

Deno.test('the pop-up with a date it cannot read asks again and saves nothing', async () => {
  const { body, log } = await answer(popUp({ from: 'next tuesday', until: '', why: 'Moving' }));
  assertEquals(body.content, BAD_DAY('next tuesday'));
  assert(!log.includes('db:setLeave'));
  assertEquals(body.components[0].components[0].custom_id, 'raider-leave-set:1');
});

Deno.test("the database's refusal reaches the raider in its own words", async () => {
  const refusal = 'Leave you set yourself can start at most 7 days ago. Ask an officer to set an earlier start.';
  const { body } = await answer(popUp({ from: 'Oct 1', until: '', why: 'Moving' }), { leaveRefusal: refusal });
  assertEquals(body.content, refusal);
});

Deno.test('a raider with no character on the roster is refused, with nothing saved', async () => {
  const noCharacter = { member: { ...KAT, players: [{ id: 1, nameRealm: 'Katorrí-Stormrage', archived: true }] } };
  const shown = await answer(sub('raider', 'leave'), noCharacter);
  assertEquals(shown.body.content, NO_CHARACTER);
  const saved = await answer(popUp({ from: 'Nov 5', until: '', why: 'Moving' }), noCharacter);
  assertEquals(saved.body.content, NO_CHARACTER);
  assert(!saved.log.includes('db:setLeave'));
});

Deno.test('saved, but reading it back fails: still says saved, never "try again"', async () => {
  const s = setup({}, [ok()]);
  let reads = 0;
  const member = s.deps.db.member;
  s.deps.db.member = (...args) => (++reads > 1 ? Promise.reject(new Error('read failed')) : member(...args));
  await handle(await signed(popUp({ from: 'Nov 5', until: '', why: 'Moving' })), s.deps);
  await s.settle();
  assertEquals(JSON.parse(s.calls[s.calls.length - 1].body!).content, LEAVE_SAVED);
});

Deno.test('End leave now ends it and says so', async () => {
  const { body, saved } = await answer(button('raider-leave-end:1'));
  assertEquals(saved, [[KAT_DISCORD, 1]]);
  assert(body.content.startsWith(LEAVE_ENDED));
});

Deno.test("a leave button for a team that is not this server's is refused", async () => {
  const { body, log } = await answer(button('raider-leave-end:2'));
  assertEquals(body.content, UNKNOWN_TEAM);
  assert(!log.includes('db:endLeave'));
});

// -- /raider received (#1744) --------------------------------------------------------------

const GRIPS: ReceivedItem = {
  itemName: 'Voidwoven Idol',
  shownName: 'Voidwrought Grips',
  slot: 'Hands',
  placeholder: false
};
const receivedOptions = (over: Record<string, string> = {}) =>
  Object.entries({ item: 'Voidwoven Idol', from: 'Great Vault', track: 'Hero', ...over }).map(([name, value]) => ({
    name,
    value
  }));
// The item box, focused, with what is typed so far.
async function itemBox(state: State, typed = '', options: unknown[] = []) {
  const s = setup(state);
  const res = await handle(
    await signed({
      ...sub('raider', 'received', {}, [{ name: 'item', value: typed, focused: true }, ...options]),
      type: 4
    }),
    s.deps
  );
  const { type, data } = await res.json();
  assertEquals(type, 8);
  return { choices: data.choices, log: s.log };
}

Deno.test(
  "/raider received: the item box lists the caller's own items on their team, tier under its piece",
  async () => {
    const { choices, log } = await itemBox({
      items: [GRIPS, { itemName: 'Crafted', shownName: 'Crafted', slot: 'Wrist', placeholder: true }]
    });
    assertEquals(choices, [
      { name: 'Voidwrought Grips (Hands)', value: 'Voidwoven Idol' },
      { name: 'Crafted (Wrist)', value: 'Crafted|Wrist' }
    ]);
    assert(log.includes(`db:receivedItems:${OFFICER}:1:`));
  }
);

Deno.test('/raider received: what is typed is searched, and no match lists nothing', async () => {
  const { choices, log } = await itemBox({}, ' grips ');
  assertEquals(choices, []);
  assert(log.includes(`db:receivedItems:${OFFICER}:1:grips`));
});

Deno.test('/raider received: an empty wishlist shows the search prompt', async () => {
  assertEquals((await itemBox({})).choices, TYPE_TO_SEARCH);
});

Deno.test('/raider received: in a server with two teams the item box reads the one the caller is on', async () => {
  const { choices, log } = await itemBox({ teams: [HELLFIRE, PHOENIX], onTeams: [1], items: [GRIPS] });
  assertEquals(choices.length, 1);
  assert(log.includes(`db:receivedItems:${OFFICER}:1:`));
});

Deno.test('/raider received: someone on two teams is asked for the team, then gets its items', async () => {
  const two = { teams: [HELLFIRE, PHOENIX], onTeams: [1, 2], items: [GRIPS] };
  assertEquals((await itemBox(two)).choices, TEAM_FIRST);
  const { log } = await itemBox(two, '', [{ name: 'team', value: '2' }]);
  assert(log.includes(`db:receivedItems:${OFFICER}:2:`));
});

Deno.test('/raider received: a failed item read answers an empty list, not an error', async () => {
  assertEquals((await itemBox({ itemsFail: true })).choices, []);
});

Deno.test('/raider received: the team box still lists teams', async () => {
  const { deps } = setup({ teams: [HELLFIRE, PHOENIX] });
  const res = await handle(
    await signed({
      ...sub('raider', 'received', {}, [
        { name: 'item', value: 'x' },
        { name: 'team', value: 'pho', focused: true }
      ]),
      type: 4
    }),
    deps
  );
  assertEquals((await res.json()).data.choices, [{ name: 'Phoenix', value: '1' }]);
});

Deno.test('/raider received saves the report for the caller and says it counts', async () => {
  const { body, saved } = await answer(sub('raider', 'received', {}, receivedOptions({ note: '  ' })));
  const report: ReceivedReport = {
    item: 'Voidwoven Idol',
    slot: null,
    track: 'Hero',
    mythTop: false,
    source: 'Great Vault',
    note: null
  };
  assertEquals(saved, [[OFFICER, 1, report]]);
  assertEquals(
    body.content,
    "Marked received on Phoenix: **Voidwrought Grips** (Hands, Heroic) from Great Vault. It counts now, and it's on your profile."
  );
});

Deno.test('/raider received: a report officers review says so', async () => {
  const { body } = await answer(sub('raider', 'received', {}, receivedOptions({ from: 'Other', note: 'traded' })), {
    received: { ok: true, item: 'Voidwrought Grips', slot: 'Hands', autoApproved: false }
  });
  assertEquals(
    body.content,
    "Saved for Phoenix's officers to review: **Voidwrought Grips** (Hands, Heroic) from Other. It counts once they approve it, and then it's on your profile."
  );
});

Deno.test('/raider received: a stand-in keeps its slot, and Mythic 9/6 is a Mythic copy', async () => {
  const { body, saved } = await answer(
    sub('raider', 'received', {}, receivedOptions({ item: 'Crafted|Wrist', track: 'Myth 9/6' }))
  );
  const report = saved[0][2] as ReceivedReport;
  assertEquals([report.item, report.slot, report.track, report.mythTop], ['Crafted', 'Wrist', 'Myth', true]);
  assert(body.content.includes('(Hands, Mythic 9/6)'));
});

Deno.test("/raider received: the database's refusal is told as it is worded", async () => {
  const message = 'This item is already marked received at Heroic for this character.';
  const { body } = await answer(sub('raider', 'received', {}, receivedOptions()), { received: { ok: false, message } });
  assertEquals(body.content, message);
});

Deno.test('/raider received: on the team with no character says so', async () => {
  const { body } = await answer(sub('raider', 'received', {}, receivedOptions()), {
    received: { ok: false, message: 'No active roster character found for this team.' }
  });
  assertEquals(body.content, NO_CHARACTER);
});

Deno.test('/raider me with no team picked uses the only one of the server the caller is on', async () => {
  const { body } = await answer(sub('raider', 'me'), { teams: [HELLFIRE, PHOENIX], onTeams: [2] });
  assertEquals(body.embeds[0].title, 'Hellfire Rollers -- Your loot setup');
});

// -- /boe found (#1745) --------------------------------------------------------------------

const boeOptions = (over: Record<string, string> = {}) =>
  Object.entries({ item: 'Shroud of the Sundered Veil', track: 'Hero', rank: '2/6', ...over }).map(([name, value]) => ({
    name,
    value
  }));
async function boeBox(name: string, typed: string, state: State = {}) {
  const s = setup(state);
  const res = await handle(
    await signed({ ...sub('boe', 'found', {}, [{ name, value: typed, focused: true }]), type: 4 }),
    s.deps
  );
  const { type, data } = await res.json();
  assertEquals(type, 8);
  return { names: data.choices.map((c: { name: string }) => c.name), log: s.log };
}

Deno.test("/boe found: the item box lists this season's BoEs, filtered by what is typed", async () => {
  assertEquals((await boeBox('item', '')).names, ["Bound Serpent's Jade Eye", 'Shroud of the Sundered Veil']);
  assertEquals((await boeBox('item', 'shroud')).names, ['Shroud of the Sundered Veil']);
});

Deno.test("/boe found: the character box lists the caller's own, accents or not", async () => {
  const all = await boeBox('character', '');
  assertEquals(all.names, ['Katorrí-Stormrage', 'Katalt-Illidan']);
  assert(all.log.includes(`db:boeCharacters:${OFFICER}:1`));
  assertEquals((await boeBox('character', 'katorri')).names, ['Katorrí-Stormrage']);
});

Deno.test('/boe found: someone on two teams is asked for the team before their characters', async () => {
  const { names } = await boeBox('character', '', { teams: [HELLFIRE, PHOENIX], onTeams: [1, 2] });
  assertEquals(names, [TEAM_FIRST[0].name]);
});

Deno.test('/boe found saves the find for the caller, tells them, and has it posted', async () => {
  const { body, saved, log } = await answer(sub('boe', 'found', {}, boeOptions({ note: ' second boss ' })));
  const report: BoeReport = {
    item: 'Shroud of the Sundered Veil',
    track: 'Hero',
    rank: '2/6',
    character: null,
    note: 'second boss',
    donate: false
  };
  assertEquals(saved, [[OFFICER, 1, report]]);
  assertEquals(
    body.content,
    "Reported for Phoenix: **Shroud of the Sundered Veil** (Hero 2/6), found by Katorrí-Stormrage. It's on the BoE page now. You get your cut when it sells."
  );
  assert(log.includes('db:announceBoe:41'));
});

Deno.test('/boe found: another of their characters, and a cut given to the guild', async () => {
  const { body, saved } = await answer(
    sub('boe', 'found', {}, boeOptions({ character: 'Katalt-Illidan', donate: 'yes' }))
  );
  const report = saved[0][2] as BoeReport;
  assertEquals([report.character, report.donate], ['Katalt-Illidan', true]);
  assert(body.content.endsWith('Your cut goes to the guild when it sells.'));
});

Deno.test('/boe found: a refusal is told as it is worded, and nothing is posted', async () => {
  const message = 'That is not one of your characters. Click the character box and pick one from the list.';
  const { body, log } = await answer(sub('boe', 'found', {}, boeOptions()), { boe: { ok: false, message } });
  assertEquals(body.content, message);
  assert(!log.some((l) => l.startsWith('db:announceBoe')));
});

Deno.test('/boe found: a save that breaks off says to check the page, not to try again', async () => {
  const { body, log } = await answer(sub('boe', 'found', {}, boeOptions()), { boeSaveBreaks: true });
  assertEquals(body.content, BOE_UNSURE);
  assert(!log.some((l) => l.startsWith('db:announceBoe')));
});

Deno.test('/boe found: a post that fails still tells the raider the find is saved, never to try again', async () => {
  const { body, calls } = await answer(sub('boe', 'found', {}, boeOptions()), { boePostFails: true });
  assert(body.content.startsWith('Reported for Phoenix'));
  assertEquals(calls.length, 1);
});

// -- /raider sim (#1891) -----------------------------------------------------------------

const RAIDBOTS_LINK = 'https://www.raidbots.com/simbot/report/abc123';
const QE_LINK = 'https://questionablyepic.com/live/upgradereport/ecdqdqpmpfzx';
const addSim = (link = RAIDBOTS_LINK) => sub('raider', 'sim', {}, [{ name: 'link', type: 3, value: link }]);
// The fixture was simmed on 2026-11-24, after NOW: a sim from "today".
const RESTO: State = {
  roster: { className: 'Shaman', spec: 'Restoration' },
  member: { ...KAT, players: [{ id: 5, nameRealm: 'Katorria-Stormrage', archived: false }] }
};

Deno.test('/raider sim reads the Raidbots report, saves it for the caller and lists the biggest upgrades', async () => {
  const { body, calls, saved } = await answer(addSim(`<${RAIDBOTS_LINK}>`), {}, [ok(raidbotsReport), ok()]);
  assertEquals(calls[0].url, 'https://www.raidbots.com/reports/abc123/data.json');
  assertEquals(saved.length, 1);
  const [discordId, teamId, playerId, specId, report] = saved[0] as [string, number, number, number, ParsedReport];
  assertEquals([discordId, teamId, playerId, specId], [OFFICER, 1, 1, 30]);
  assertEquals([report.reportId, report.sims.map((s) => s.difficulty)], ['abc123', ['mythic']]);
  const [embed] = body.embeds;
  assertEquals(embed.title, 'Sim saved for Katorrí-Stormrage');
  assert(embed.description.startsWith('Raidbots, Affliction Warlock: Mythic, '));
  const until = Date.parse(report.simmedAt) / 1000 + 14 * 24 * 60 * 60;
  assert(embed.description.includes(`It counts until <t:${until}:D>, or until your gear goes up 3 item levels.`));
  assertEquals(embed.fields[0].name, 'Biggest Mythic upgrades');
  const lines = embed.fields[0].value.split('\n');
  assert(lines.length <= 3);
  for (const line of lines) assert(/^\*\*.+\*\* \(.+\): \+\d+\.\d\d%$/.test(line), line);
});

Deno.test(
  '/raider sim: a QE Live report names its items from the hub, and by number when that read fails',
  async () => {
    const first = await answer(addSim(QE_LINK), RESTO, [ok(qeLiveReport), ok()]);
    const report = first.saved[0][4] as ParsedReport;
    const best = [...report.sims[0].results].sort((a, b) => b.pct_gain - a.pct_gain)[0].wow_item_id;
    const named = await answer(
      addSim(QE_LINK),
      { ...RESTO, simItems: [{ wowId: best, name: 'Voidwrought Grips', slot: 'Hands' }] },
      [ok(qeLiveReport), ok()]
    );
    assert(named.body.embeds[0].fields[0].value.startsWith('**Voidwrought Grips** (Hands): +'));
    const failed = await answer(addSim(QE_LINK), { ...RESTO, simItems: 'fails' }, [ok(qeLiveReport), ok()]);
    assert(failed.body.embeds[0].fields[0].value.startsWith(`**Item ${best}**: +`));
  }
);

Deno.test('/raider sim: another spec of theirs is saved, saying loot goes by the roster spec', async () => {
  const { body, saved } = await answer(addSim(), { roster: { className: 'Warlock', spec: 'Demonology' } }, [
    ok(raidbotsReport),
    ok()
  ]);
  assertEquals(saved.length, 1);
  assert(body.embeds[0].description.includes('Loot goes by your roster spec, Demonology'));
});

Deno.test('/raider sim: with two characters on the team, it goes to the one the report names', async () => {
  const { saved } = await answer(
    addSim(),
    {
      member: {
        ...KAT,
        players: [
          { id: 7, nameRealm: 'Katalt-Illidan', archived: false },
          { id: 1, nameRealm: 'Katorrí-Stormrage', archived: false }
        ]
      }
    },
    [ok(raidbotsReport), ok()]
  );
  assertEquals(saved[0][2], 1);
});

const SIM_REFUSED: [string, string, State, Response[], RegExp][] = [
  ['a link to somewhere else', 'https://www.wowhead.com/item=1', {}, [], /^Only Raidbots/],
  [
    'a link that only looks like Raidbots',
    'https://raidbots.com.evil.test/simbot/report/abc',
    {},
    [],
    /^Only Raidbots/
  ],
  ['a report that is gone', RAIDBOTS_LINK, {}, [new Response('', { status: 404 })], /doesn’t exist/],
  [
    "someone else's report",
    RAIDBOTS_LINK,
    { member: { ...KAT, players: [{ id: 7, nameRealm: 'Katalt-Illidan', archived: false }] } },
    [ok(raidbotsReport)],
    /^That report is for Katorrí-stormrage\. Paste one run on Katalt-Illidan/
  ],
  [
    'a character that left the roster',
    RAIDBOTS_LINK,
    { member: { ...KAT, players: [{ id: 1, nameRealm: 'Katorrí-Stormrage', archived: true }] } },
    [],
    new RegExp('^' + NO_CHARACTER.slice(0, 20))
  ],
  ['no spec on the roster', RAIDBOTS_LINK, { roster: null }, [ok(raidbotsReport)], /has no spec on the roster yet/],
  [
    "a setup that isn't the team's",
    RAIDBOTS_LINK,
    { config: { simSetups: [{ fightStyle: 'DungeonSlice', targets: 5, minutes: 6 }] } },
    [ok(raidbotsReport)],
    /^The team’s sim settings turn this one away/
  ],
  ['a team that switched loot off', RAIDBOTS_LINK, { config: { features: { loot: false } } }, [], /doesn't use sims/]
];
for (const [what, link, state, responses, reply] of SIM_REFUSED) {
  Deno.test(`/raider sim: ${what} saves nothing and says why`, async () => {
    const { body, saved, calls } = await answer(addSim(link), state, [...responses, ok()]);
    assertEquals(saved, []);
    // The report's own read, when it got that far, then the answer.
    assertEquals(calls.length, responses.length + 1);
    assert(reply.test(body.content), body.content);
  });
}

Deno.test("/raider sim: the database's refusal is told as it is worded", async () => {
  const message = 'This character already has ten sims at this difficulty and spec; remove one first.';
  const { body } = await answer(addSim(), { simSaved: { ok: false, message } }, [ok(raidbotsReport), ok()]);
  assertEquals(body.content, message);
});

Deno.test('/raider me lists each sim and whether it still counts, and nothing on a team without sims', async () => {
  const saved: SavedSim = {
    player_id: 1,
    difficulty: 'heroic',
    source: 'raidbots',
    spec: 'Affliction',
    className: 'Warlock',
    simmed_at: '2026-10-30T14:00:00Z',
    fight_style: 'Patchwerk',
    target_count: 1,
    fight_length: 300,
    gear_item_level: 300,
    gear_now: 301
  };
  const sims = [
    saved,
    { ...saved, difficulty: 'mythic' as const, simmed_at: '2026-10-01T14:00:00Z' },
    { ...saved, spec: 'Demonology', target_count: 5 }
  ];
  const { body } = await answer(sub('raider', 'me'), { sims });
  const at = (iso: string) => `<t:${Date.parse(iso) / 1000}:R>`;
  assertEquals(body.embeds[0].fields[1], {
    name: 'Sims',
    value: [
      `**Mythic Affliction** (Raidbots): simmed ${at('2026-10-01T14:00:00Z')}, out of date.`,
      `**Heroic Affliction** (Raidbots): simmed ${at('2026-10-30T14:00:00Z')}, up to date.`,
      `**Heroic Demonology** (Raidbots): simmed ${at('2026-10-30T14:00:00Z')}, not one of the team's setups, so it doesn't count.`
    ].join('\n')
  });
  const off = await answer(sub('raider', 'me'), { sims, config: { features: { loot: false } } });
  assertEquals(
    off.body.embeds[0].fields.map((f: { name: string }) => f.name),
    ['Wishlist', 'Season signup', 'Items received']
  );

  // Two characters on the team: each sim names its own, theirs in order.
  const two = await answer(sub('raider', 'me'), {
    sims: [{ ...saved, player_id: 7 }, saved],
    member: { ...KAT, players: [...KAT.players, { id: 7, nameRealm: 'Katalt-Illidan', archived: false }] }
  });
  assertEquals(
    two.body.embeds[0].fields[1].value.split('\n').map((l: string) => l.split(':')[0]),
    ['Katorrí-Stormrage', 'Katalt-Illidan']
  );

  // Discord refuses a field over 1,024 characters, and with it the message.
  const many = await answer(sub('raider', 'me'), {
    sims: Array.from({ length: 20 }, () => ({ ...saved, target_count: 5 }))
  });
  const { value } = many.body.embeds[0].fields[1];
  const listed = value.split('\n');
  assert(value.length <= 1024, String(value.length));
  assertEquals(listed.at(-1), `And ${20 - (listed.length - 1)} more on your profile.`);

  const broke = await answer(sub('raider', 'me'), { sims: 'fails' });
  assertEquals(broke.body.embeds[0].fields.length, 4);
  assertEquals(broke.body.embeds[0].fields[1].value, "Couldn't read your sims just now.");
});

// -- Officer commands and the team left out (#2294) -----------------------------------------

const OFFICER_COMMANDS: [string, string[], (team: string) => string, string][] = [
  ['nudge-missing', ['manage_loot', 'view_loot'], NOT_ALLOWED, 'db:setupStatus:'],
  ['missing-signups', ['manage_signups'], MISSING_NOT_ALLOWED, 'db:missingSignups:'],
  ['invite', ['edit_roster'], INVITE_NOT_ALLOWED, 'db:inviteCode:'],
  ['post lineup', ['edit_schedule'], LINEUP_NOT_ALLOWED, '']
];
const officerCommand = (name: string, options: unknown[] = []) =>
  name === 'post lineup'
    ? command('officer', {}, [{ type: 2, name: 'post', options: [{ type: 1, name: 'lineup', options }] }])
    : sub('officer', name, {}, options);

for (const [name, held, notAllowed, read] of OFFICER_COMMANDS) {
  const teams = [PHOENIX, HELLFIRE];

  Deno.test(`/officer ${name} with no team picked uses the only one the caller may use it on`, async () => {
    const { body, log } = await answer(officerCommand(name), { teams, held, heldOn: [2], rows: [] });
    if (read) assert(log.includes(read + 2) && !log.includes(read + 1), log.join('\n'));
    else assertEquals(body.content, LINEUP_NO_NIGHT('Hellfire Rollers'));
  });

  Deno.test(`/officer ${name} with no team picked asks someone who may use it on two`, async () => {
    const { body, log } = await answer(officerCommand(name), { teams, held });
    assertEquals(body.content, PICK_TEAM);
    if (read) assert(!log.some((l) => l.startsWith(read)));
  });

  Deno.test(`/officer ${name} with no team picked refuses someone who may use it on none`, async () => {
    // Holding all but the last permission is not enough either.
    const { body, log } = await answer(officerCommand(name), { teams, held: held.slice(0, -1) });
    assertEquals(body.content, NO_TEAM_ALLOWED);
    if (read) assert(!log.some((l) => l.startsWith(read)));
  });

  Deno.test(`/officer ${name}: a team picked is the one checked, even when another would do`, async () => {
    const { body } = await answer(officerCommand(name, [{ name: 'team', value: '1' }]), { teams, held, heldOn: [2] });
    assertEquals(body.content, notAllowed('Phoenix'));
  });
}
