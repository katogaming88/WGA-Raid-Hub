// Whether the caller's own Discord is in the guild's server (#2358).
import { assertEquals } from 'jsr:@std/assert@1';
import { API, handle, type SettingsDb } from '../../../supabase/functions/discord-settings/handler.ts';
import { type MembershipDb, serversFor } from '../../../supabase/functions/discord-settings/membership.ts';

const A = '100000000000000001';
const B = '100000000000000002';
const ME = '400000000000000004';

type State = { user?: null; discordId?: string | null; serverIds?: string[]; noGuild?: boolean };

async function ask(
  routes: Record<string, number>,
  state: State = {},
  body: unknown = { action: 'my_membership', guildKey: 'wga' }
) {
  const calls: string[] = [];
  const asked: unknown[] = [];
  const membership: MembershipDb = {
    discordId: () => Promise.resolve(state.discordId === undefined ? ME : state.discordId),
    guild: (_auth, which) => {
      asked.push(which);
      return Promise.resolve(state.noGuild ? null : { name: 'We Go Again', serverIds: state.serverIds ?? [A] });
    }
  };
  const res = await handle(
    new Request('http://edge.test/', {
      method: 'POST',
      headers: { Authorization: 'Bearer caller-jwt' },
      body: JSON.stringify(body)
    }),
    {
      fetch: ((input: string) => {
        const path = String(input).replace(API, '');
        calls.push(path);
        return Promise.resolve(new Response('{}', { status: routes[path] ?? 404 }));
      }) as unknown as typeof fetch,
      db: { getUser: () => Promise.resolve(state.user === null ? null : { id: 'u1' }) } as unknown as SettingsDb,
      botToken: 'bot-token',
      membership
    }
  );
  return { status: res.status, body: await res.json(), calls, asked };
}

const member = (server: string) => `/guilds/${server}/members/${ME}`;

Deno.test('my_membership: in the server, or in any one of several', async () => {
  assertEquals((await ask({ [member(A)]: 200 })).body, { success: true, inServer: true, guildName: 'We Go Again' });
  const two = await ask({ [`/guilds/${A}`]: 200, [member(B)]: 200 }, { serverIds: [A, B] });
  assertEquals(two.body.inServer, true);
});

Deno.test('my_membership: not in a server the bot can read is a no', async () => {
  const { body } = await ask({ [`/guilds/${A}`]: 200 });
  assertEquals(body, { success: true, inServer: false, guildName: 'We Go Again' });
});

Deno.test(
  "my_membership: can't tell when the bot is out of a server, Discord is down, or nothing is set up",
  async () => {
    assertEquals((await ask({})).body.inServer, null);
    assertEquals((await ask({ [`/guilds/${A}`]: 200 }, { serverIds: [A, B] })).body.inServer, null);
    const down = await ask({ [member(A)]: 503 });
    assertEquals([down.status, down.body.inServer], [200, null]);
    for (const state of [{ discordId: null }, { serverIds: [] }, { noGuild: true }]) {
      const { body, calls } = await ask({}, state);
      assertEquals([body.inServer, calls.length], [null, 0]);
    }
  }
);

Deno.test("my_membership: only ever the caller's own account, whatever the body says", async () => {
  const { calls, asked } = await ask(
    {},
    {},
    {
      action: 'my_membership',
      inviteCode: 'phoenix-abc',
      discordId: '999999999999999999'
    }
  );
  assertEquals(calls, [member(A), `/guilds/${A}`]);
  assertEquals(asked, [{ inviteCode: 'phoenix-abc' }]);
});

Deno.test("serversFor: listed teams' servers once each, and an unlisted team's only for its own invite", () => {
  const team = (id: number, unlisted: boolean, guild_id: string) => ({
    id,
    unlisted,
    team_discord_config: { guild_id }
  });
  const teams = [team(1, false, A), team(2, false, A), team(5, true, B)];
  assertEquals(serversFor(teams, null), [A]);
  assertEquals(serversFor(teams, 1), [A]);
  assertEquals(serversFor(teams, 5), [A, B]);
});

Deno.test('my_membership: signed out, or no guild named, is refused before Discord', async () => {
  const out = await ask({}, { user: null });
  assertEquals([out.status, out.calls.length], [401, 0]);
  const none = await ask({}, {}, { action: 'my_membership' });
  assertEquals([none.status, none.calls.length], [400, 0]);
});
