// #1087: a guild's BoE post channels, read and changed on Guild settings.
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn,
  seedTeam,
  OFFICER_T1,
  BOE_MANAGER,
  RAIDER_T1,
  SITE_ADMIN,
  GUILD_OFFICER,
  RLS_DENIED
} from './helpers.js';

afterAll(() => pool.end());

const SERVER = '100000000000000001';
const OTHER_SERVER = '100000000000000002';
const FINDS = '200000000000000001';
const SALES = '200000000000000002';

const useServer = (q, team, server) =>
  q(
    `insert into public.team_discord_config (team_id, guild_id) values ($1, $2)
     on conflict (team_id) do update set guild_id = excluded.guild_id`,
    [team, server]
  );
// The seed gives no team a Discord server, so what a case sees is what it set.
const txn = (fn) =>
  withTxn(async (ctx) => {
    await useServer(ctx.q, 1, SERVER);
    return fn(ctx);
  });
const set = (asUser, uid, kind, channel, server = SERVER, guild = 1) =>
  asUser(uid, 'select public.set_guild_discord_post($1, $2, $3, $4)', [guild, kind, server, channel]);
const read = async (asUser, uid, guild = 1) =>
  (await asUser(uid, 'select public.guild_discord_settings($1) as s', [guild])).rows[0].s;

describe('guild_discord_posts (#1087)', () => {
  it('has no direct access for anyone on the site', async () => {
    await txn(async ({ asUser, asAnon }) => {
      for (const uid of [SITE_ADMIN, GUILD_OFFICER, OFFICER_T1]) {
        await expect(asUser(uid, 'select * from public.guild_discord_posts')).rejects.toMatchObject({
          code: RLS_DENIED
        });
        await expect(asUser(uid, 'delete from public.guild_discord_posts')).rejects.toMatchObject({ code: RLS_DENIED });
      }
      await expect(asAnon('select * from public.guild_discord_posts')).rejects.toMatchObject({ code: RLS_DENIED });
      for (const call of [
        'guild_discord_settings(1)',
        `set_guild_discord_post(1, 'boe_found', '${SERVER}', '${FINDS}')`,
        "guild_discord_post_channel(1, 'boe_found')"
      ]) {
        await expect(asAnon(`select public.${call}`)).rejects.toMatchObject({ code: RLS_DENIED });
      }
      await expect(
        asUser(SITE_ADMIN, "select public.guild_discord_post_channel(1, 'boe_found')")
      ).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });

  it('a guild officer picks, moves and turns off a channel, with one audit line per change', async () => {
    await txn(async ({ q, asUser }) => {
      await set(asUser, GUILD_OFFICER, 'boe_found', FINDS);
      await set(asUser, GUILD_OFFICER, 'boe_found', FINDS);
      await set(asUser, GUILD_OFFICER, 'boe_found', SALES);
      expect(await read(asUser, GUILD_OFFICER)).toEqual({
        posts: [{ kind: 'boe_found', server_id: SERVER, channel_id: SALES }],
        server_ids: [SERVER]
      });
      await set(asUser, GUILD_OFFICER, 'boe_found', null, null);
      await set(asUser, GUILD_OFFICER, 'boe_found', null, null);
      expect((await read(asUser, GUILD_OFFICER)).posts).toEqual([]);

      const { rows } = await q(
        "select actor_id, target_id, detail from public.audit_log where action = 'Guild Discord Post Set' order by id"
      );
      expect(rows).toEqual(
        [
          { from: null, to: FINDS },
          { from: FINDS, to: SALES },
          { from: SALES, to: null }
        ].map((c) => ({ actor_id: GUILD_OFFICER, target_id: 1, detail: { kind: 'boe_found', ...c } }))
      );
    });
  });

  it('a site admin may too; a team officer, a BoE manager and a raider may not read or change it', async () => {
    await txn(async ({ asUser }) => {
      await set(asUser, SITE_ADMIN, 'boe_sold', SALES);
      expect((await read(asUser, SITE_ADMIN)).posts).toHaveLength(1);
      for (const uid of [OFFICER_T1, BOE_MANAGER, RAIDER_T1]) {
        await expect(read(asUser, uid)).rejects.toThrow(/Not authorized/);
        await expect(set(asUser, uid, 'boe_sold', null, null)).rejects.toThrow(/Not authorized/);
      }
    });
  });

  it("only takes a channel in a server one of the guild's own current teams uses", async () => {
    await txn(async ({ q, asUser }) => {
      const other = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const { teamId: theirs } = await seedTeam(q, { name: 'Theirs' });
      await q('update public.teams set guild_id = $1 where id = $2', [other, theirs]);
      await useServer(q, theirs, OTHER_SERVER);
      const refused = /one of your teams uses/;
      await expect(set(asUser, GUILD_OFFICER, 'boe_found', FINDS, OTHER_SERVER)).rejects.toThrow(refused);
      await expect(set(asUser, GUILD_OFFICER, 'boe_found', FINDS, null)).rejects.toThrow(refused);
      await expect(set(asUser, GUILD_OFFICER, 'boe_found', FINDS, OTHER_SERVER, other)).rejects.toThrow(
        /Not authorized/
      );
      await expect(read(asUser, GUILD_OFFICER, other)).rejects.toThrow(/Not authorized/);
      await q('update public.teams set archived_at = now() where id = 1');
      await expect(set(asUser, GUILD_OFFICER, 'boe_found', FINDS)).rejects.toThrow(refused);
      expect((await read(asUser, GUILD_OFFICER)).server_ids).toEqual([]);
    });
  });

  it("posts go to the saved channel only while one of the guild's current teams uses its server", async () => {
    await txn(async ({ q, asUser }) => {
      const goesTo = async (kind = 'boe_found') => {
        await q('set local role service_role');
        const { rows } = await q('select * from public.guild_discord_post_channel(1, $1)', [kind]);
        await q('reset role');
        return rows;
      };
      const saved = [{ server_id: SERVER, channel_id: FINDS }];
      await set(asUser, GUILD_OFFICER, 'boe_found', FINDS);
      expect(await goesTo()).toEqual(saved);
      expect(await goesTo('boe_sold')).toEqual([]);

      // Another of the guild's teams still uses the server: nothing changes.
      const { teamId: second } = await seedTeam(q, { name: 'Second' });
      await useServer(q, second, SERVER);
      await useServer(q, 1, OTHER_SERVER);
      expect(await goesTo()).toEqual(saved);
      await q('update public.teams set archived_at = now() where id = $1', [second]);
      expect(await goesTo()).toEqual([]);

      // Another guild's team using it doesn't count.
      const other = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      await q('update public.teams set archived_at = null, guild_id = $1 where id = $2', [other, second]);
      expect(await goesTo()).toEqual([]);
    });
  });

  it('refuses a bad channel id, a bad kind and a guild that does not exist', async () => {
    await txn(async ({ asUser }) => {
      await expect(set(asUser, GUILD_OFFICER, 'boe_found', 'boe-finds')).rejects.toThrow(/not a Discord channel id/);
      await expect(set(asUser, GUILD_OFFICER, 'boe_paid', FINDS)).rejects.toThrow(/not a kind of post/);
      await expect(set(asUser, SITE_ADMIN, 'boe_found', FINDS, SERVER, 999999)).rejects.toThrow(/no such guild/);
    });
  });
});

describe('resolve_boe_finder_discord_id across guilds (#1695)', () => {
  it("never reaches someone whose only character is in another guild, nor lets them blur the find's own guild", async () => {
    await withTxn(async ({ q, asUser }) => {
      const other = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const { teamId: theirs } = await seedTeam(q, { name: 'Theirs' });
      await q('update public.teams set guild_id = $1 where id = $2', [other, theirs]);
      const character = (team, member) =>
        q("insert into public.players (team_id, name_realm, team_member_id) values ($1, 'Samename-Illidan', $2)", [
          team,
          member
        ]);
      const id = (
        await q(
          "insert into public.boe_items (team_id, item_name, finder_name) values (1, 'Test Find', 'Samename-Illidan') returning id"
        )
      ).rows[0].id;
      const resolve = async () =>
        (await asUser(SITE_ADMIN, 'select public.resolve_boe_finder_discord_id($1) as id', [id])).rows[0].id;

      await character(theirs, 4);
      expect(await resolve()).toBeNull();
      await character(1, 3);
      expect(await resolve()).toBe('discord-raider-1');
    });
  });
});
