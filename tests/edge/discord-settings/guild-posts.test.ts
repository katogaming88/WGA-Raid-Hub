// A guild's BoE post channels (#1087): the database's gate, the servers its
// teams use with their channels, and the test message staying inside them.
import { assertEquals } from 'jsr:@std/assert@1';
import { API, handle, NOT_SET_UP, type SettingsDb } from '../../../supabase/functions/discord-settings/handler.ts';
import { CANT_POST, type GuildSettings, NOT_YOURS } from '../../../supabase/functions/discord-settings/guild-posts.ts';
import { GUILD } from './discord.test.ts';

const SERVER = GUILD.id;
const GONE = '100000000000000777';
const BOT = '200000000000000002';
const CHANNEL = '500000000000000005';
const POSTS = [{ kind: 'boe_found', server_id: SERVER, channel_id: CHANNEL }];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ROUTES: Record<string, () => Response> = {
  'GET /users/@me': () => json({ id: BOT }),
  [`GET /guilds/${SERVER}`]: () => json(GUILD),
  [`GET /guilds/${SERVER}/channels`]: () => json([{ id: CHANNEL, name: 'boe-finds', type: 0, position: 0 }]),
  [`GET /guilds/${SERVER}/members/${BOT}`]: () => json({ roles: [] }),
  [`GET /channels/${CHANNEL}`]: () => json({ guild_id: SERVER }),
  [`POST /channels/${CHANNEL}/messages`]: () => json({ id: '1' })
};

async function run(
  body: Record<string, unknown>,
  opts: { settings?: GuildSettings | 'forbidden'; routes?: typeof ROUTES; signedIn?: boolean; botToken?: string } = {}
) {
  const calls: { key: string; body: string }[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const key = `${req.method} ${req.url.replace(API, '')}`;
    calls.push({ key, body: await req.text() });
    return (opts.routes ?? ROUTES)[key]?.() ?? new Response('', { status: 404 });
  };
  const asked: unknown[] = [];
  const res = await handle(
    new Request('http://edge.test', {
      method: 'POST',
      headers: { Authorization: 'Bearer caller' },
      body: JSON.stringify(body)
    }),
    {
      fetch: fetch as typeof globalThis.fetch,
      // Only getUser is the team pages' db's; anything else here would throw.
      db: { getUser: () => Promise.resolve(opts.signedIn === false ? null : { id: 'u1' }) } as unknown as SettingsDb,
      botToken: 'botToken' in opts ? opts.botToken : 'bot-token',
      guildPosts: {
        settings: (...args) => {
          asked.push(args);
          return Promise.resolve(opts.settings ?? { posts: POSTS, server_ids: [SERVER] });
        }
      }
    }
  );
  return { status: res.status, body: await res.json(), calls, asked };
}

Deno.test('guild_load: the saved channels and each server with its channels, read as the caller', async () => {
  const { status, body, asked } = await run({ guildId: 1, action: 'guild_load' });
  assertEquals(status, 200);
  assertEquals(body.posts, POSTS);
  assertEquals(body.servers.length, 1);
  assertEquals(body.servers[0].name, GUILD.name);
  assertEquals(body.servers[0].channels[0].name, 'boe-finds');
  assertEquals(asked, [['Bearer caller', 1]]);
});

Deno.test('guild_load: a server the bot was removed from is left out, and no server asks Discord nothing', async () => {
  const gone = await run({ guildId: 1, action: 'guild_load' }, { settings: { posts: [], server_ids: [GONE, SERVER] } });
  assertEquals(
    gone.body.servers.map((s: { id: string }) => s.id),
    [SERVER]
  );
  const none = await run({ guildId: 1, action: 'guild_load' }, { settings: { posts: [], server_ids: [] } });
  assertEquals(none.body, { success: true, posts: [], servers: [] });
  assertEquals(none.calls, []);
});

Deno.test('refused before Discord is asked: signed out, not allowed, no guild, no bot', async () => {
  for (const action of ['guild_load', 'guild_test']) {
    const body = { guildId: 1, action, kind: 'boe_found', channelId: CHANNEL };
    const signedOut = await run(body, { signedIn: false });
    assertEquals([signedOut.status, signedOut.calls], [401, []]);
    const forbidden = await run(body, { settings: 'forbidden' });
    assertEquals([forbidden.status, forbidden.calls], [403, []]);
    assertEquals((await run({ ...body, guildId: '1' })).status, 400);
    assertEquals((await run(body, { botToken: undefined })).body.error, NOT_SET_UP);
  }
});

Deno.test("guild_test: posts in a channel of the guild's own servers, pinging nobody", async () => {
  const { status, calls } = await run({ guildId: 1, action: 'guild_test', kind: 'boe_sold', channelId: CHANNEL });
  assertEquals(status, 200);
  assertEquals(JSON.parse(calls.at(-1)!.body), {
    content: 'Test message from WGA Raid Hub: BoE sales will post here.',
    allowed_mentions: { parse: [] }
  });
});

Deno.test(
  "guild_test: another server's channel, a channel the bot can't post in, and a bad kind get no post",
  async () => {
    const test = { guildId: 1, action: 'guild_test', kind: 'boe_sold', channelId: CHANNEL };
    const elsewhere = await run(test, {
      routes: { ...ROUTES, [`GET /channels/${CHANNEL}`]: () => json({ guild_id: GONE }) }
    });
    assertEquals([elsewhere.status, elsewhere.body.error, elsewhere.calls.length], [404, NOT_YOURS, 1]);
    const noAccess = await run(test, {
      routes: { ...ROUTES, [`POST /channels/${CHANNEL}/messages`]: () => new Response('', { status: 403 }) }
    });
    assertEquals([noAccess.status, noAccess.body.error], [409, CANT_POST]);
    assertEquals((await run({ ...test, kind: 'toString' })).status, 400);
    assertEquals((await run({ ...test, channelId: 'general' })).status, 400);
  }
);
