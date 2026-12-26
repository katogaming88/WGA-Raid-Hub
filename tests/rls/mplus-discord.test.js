// #1889: M+ Groups in Discord. Who gets a reminder and when, the post a new
// group queues, and the bot's own functions, which run on the service role and
// name the raider by Discord id. Everything runs inside the shared withTxn and
// is rolled back (#1021).
import { describe, it, expect } from 'vitest';
import { withTxn, seedMember, seedPlayer, OFFICER_T1 } from './helpers.js';

const CHANNEL = '222222222222222222';

async function raider(q, teamId = 1) {
  const { memberId, uid, discordId } = await seedMember(q, { teamId });
  const pid = await seedPlayer(q, { teamId, memberId });
  return { uid, pid, discordId, memberId };
}

const START = 'select public.create_mplus_group($1, $2, $3, null, 10, 12, 0, 1, 2, null, null, $4) as id';
const inMinutes = (n) => new Date(Date.now() + n * 60000).toISOString();
const start = async (asUser, lead, minutes, remind = null) =>
  (await asUser(lead.uid, START, [lead.pid, 'Tank', inMinutes(minutes), remind])).rows[0].id;
const ask = (asUser, who, gid, remind = null) =>
  asUser(who.uid, "select public.request_mplus_join($1, $2, 'DPS', $3)", [gid, who.pid, remind]);
const answer = (asUser, lead, gid, who, yes) =>
  asUser(lead.uid, 'select public.answer_mplus_request($1, $2, $3)', [gid, who.pid, yes]);
const remind = (asUser, who, gid, minutes) =>
  asUser(who.uid, 'select public.set_mplus_reminder($1, $2, $3)', [gid, who.pid, minutes]);
// Who the bot would DM now, as the service role.
const due = async (asRole, gid) =>
  (await asRole('service_role', null)('select * from public.claim_mplus_reminders(100)')).rows.filter(
    (r) => r.group_id === gid
  );

describe('who gets an M+ group reminder', () => {
  it('gives back only the try that took it, never one after the raider picked a new time', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const gid = await start(asUser, lead, 20, 30);
      const [taken] = await due(asRole, gid);
      const giveBack = (at) =>
        asRole('service_role', null)(
          'update public.mplus_group_members set reminded_at = null where group_id = $1 and player_id = $2 and reminded_at = $3::timestamptz',
          [gid, lead.pid, at]
        );
      expect((await giveBack(new Date(taken.claimed_at.getTime() - 60000).toISOString())).rowCount).toBe(0);
      expect(await due(asRole, gid)).toEqual([]);
      const exact = (
        await q('select reminded_at::text as at from public.mplus_group_members where group_id = $1', [gid])
      ).rows[0].at;
      expect((await giveBack(exact)).rowCount).toBe(1);
      expect(await due(asRole, gid)).toHaveLength(1);
    });
  });

  it('a team that turns M+ off refuses a request to join a group it already had', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const other = await raider(q);
      const gid = await start(asUser, lead, 60);
      await q(
        `update public.team_settings set config = config || '{"features":{"mplus":false}}'::jsonb where team_id = 1`
      );
      await expect(ask(asUser, other, gid)).rejects.toThrow(/M\+ turned off/);
    });
  });

  it('goes to members at the time each picked, once, with the time, the keys and who is in the group', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const soon = await raider(q);
      const later = await raider(q);
      const none = await raider(q);
      const gid = await start(asUser, lead, 50, 60);
      for (const [who, minutes] of [
        [soon, 120],
        [later, 30],
        [none, null]
      ]) {
        await ask(asUser, who, gid, minutes);
        await answer(asUser, lead, gid, who, true);
      }
      const rows = await due(asRole, gid);
      expect(rows.map((r) => r.discord_id).sort()).toEqual([lead.discordId, soon.discordId].sort());
      expect(rows[0]).toMatchObject({ dungeon: null, key_min: 10, key_max: 12 });
      expect(rows[0].path).toMatch(new RegExp(`^/g/wga/t/[a-z-]+/calendar/mplus#group-${gid}$`));
      expect(rows[0].members).toHaveLength(4);
      expect(rows[0].members[0]).toMatch(/\(Tank\)$/);
      expect(await due(asRole, gid)).toEqual([]);
    });
  });

  it('never goes to someone waiting, declined or removed; someone accepted late gets it at once', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const [waiting, declined, removed] = [await raider(q), await raider(q), await raider(q)];
      const gid = await start(asUser, lead, 10);
      for (const who of [waiting, declined, removed]) await ask(asUser, who, gid, 30);
      await answer(asUser, lead, gid, declined, false);
      await answer(asUser, lead, gid, removed, true);
      await asUser(lead.uid, 'select public.remove_mplus_member($1, $2)', [gid, removed.pid]);
      expect(await due(asRole, gid)).toEqual([]);
      await answer(asUser, lead, gid, waiting, true);
      expect((await due(asRole, gid)).map((r) => r.discord_id)).toEqual([waiting.discordId]);
    });
  });

  it('does not go out once the group has started, to an archived character, or on a team with M+ off', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const gid = await start(asUser, lead, 10, 30);
      const put = (sql, params = [gid]) => q(sql, params);
      await q('savepoint fresh');
      await put("update public.mplus_groups set starts_at = now() - interval '1 minute' where id = $1");
      expect(await due(asRole, gid)).toEqual([]);
      await q('rollback to savepoint fresh');
      await put('update public.players set archived_at = now() where id = $1', [lead.pid]);
      expect(await due(asRole, gid)).toEqual([]);
      await q('rollback to savepoint fresh');
      await q(
        `update public.team_settings set config = config || '{"features":{"mplus":false}}'::jsonb where team_id = 1`
      );
      expect(await due(asRole, gid)).toEqual([]);
      await expect(start(asUser, lead, 60)).rejects.toThrow(/M\+ turned off/);
    });
  });

  it('can be turned on, off or moved by the raider, and one already sent goes again only if its new time is to come', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const gid = await start(asUser, lead, 50);
      await remind(asUser, lead, gid, 60);
      await remind(asUser, lead, gid, null);
      expect(await due(asRole, gid)).toEqual([]);
      await remind(asUser, lead, gid, 60);
      expect(await due(asRole, gid)).toHaveLength(1);
      await remind(asUser, lead, gid, 120);
      expect(await due(asRole, gid)).toEqual([]);
      await remind(asUser, lead, gid, 15);
      await q("update public.mplus_groups set starts_at = now() + interval '14 minutes' where id = $1", [gid]);
      expect(await due(asRole, gid)).toHaveLength(1);
    });
  });

  it("refuses someone else's reminder, a time that is not on the list, and a raider who is not in the group", async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const other = await raider(q);
      const gid = await start(asUser, lead, 50);
      await expect(remind(asUser, { ...lead, uid: other.uid }, gid, 30)).rejects.toThrow(/Not authorized/);
      await expect(remind(asUser, other, gid, 30)).rejects.toThrow(/not in the group/);
      await expect(remind(asUser, lead, gid, 45)).rejects.toThrow(/Choose a reminder/);
      await expect(start(asUser, lead, 50, 45)).rejects.toThrow(/Choose a reminder/);
      await expect(ask(asUser, other, gid, 45)).rejects.toThrow(/Choose a reminder/);
    });
  });
});

describe('my_discord_dm_state()', () => {
  it("says whether the bot's last message got through, for the caller alone", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const me = await raider(q);
      const state = async () => (await asUser(me.uid, 'select public.my_discord_dm_state() as s')).rows[0].s;
      expect(await state()).toBe('unknown');
      const save = (ok) =>
        asRole('service_role', null)(
          `insert into public.discord_dm_checks (discord_id, can_dm) values ($1, $2)
           on conflict (discord_id) do update set can_dm = excluded.can_dm`,
          [me.discordId, ok]
        );
      await save(false);
      expect(await state()).toBe('closed');
      await save(true);
      expect(await state()).toBe('open');
      await expect(asUser(me.uid, 'select * from public.discord_dm_checks')).rejects.toThrow(/permission denied/);
    });
  });
});

describe("the team's M+ groups post", () => {
  const channelOn = (asUser) =>
    asUser(OFFICER_T1, "select public.set_team_discord_post(1, 'mplus_groups', $1, null)", [CHANNEL]);
  const withServer = (q) =>
    q(
      "insert into public.team_discord_config (team_id, guild_id) values (1, '111111111111111111') on conflict (team_id) do nothing"
    );
  const posts = async (q, gid) =>
    (
      await q(
        "select kind, status, payload from public.discord_post_queue where action = 'mplusGroup' and payload->>'groupId' = $1",
        [String(gid)]
      )
    ).rows;

  it('is queued once per new group when the team has the channel, and not otherwise', async () => {
    await withTxn(async ({ q, asUser }) => {
      await withServer(q);
      await q("delete from public.team_discord_posts where team_id = 1 and kind = 'mplus_groups'");
      const lead = await raider(q);
      expect(await posts(q, await start(asUser, lead, 60))).toEqual([]);
      await channelOn(asUser);
      const gid = await start(asUser, lead, 90);
      const [row, ...rest] = await posts(q, gid);
      expect(rest).toEqual([]);
      expect(row).toMatchObject({
        kind: 'mplus_groups',
        status: 'queued',
        payload: { keyMin: 10, keyMax: 12, tank: 0, healer: 1, dps: 2, dungeon: null }
      });
    });
  });

  it('is dropped when the group is deleted before it posts', async () => {
    await withTxn(async ({ q, asUser }) => {
      await withServer(q);
      await channelOn(asUser);
      const lead = await raider(q);
      const gid = await start(asUser, lead, 90);
      const kept = await start(asUser, lead, 120);
      await asUser(lead.uid, 'select public.delete_mplus_group($1)', [gid]);
      expect((await posts(q, gid))[0].status).toBe('skipped');
      expect((await posts(q, kept))[0].status).toBe('queued');
    });
  });
});

describe("a group's card", () => {
  // Its card, up to date until the start; then whether something marked it due.
  const card = (q, gid) =>
    q(
      "insert into public.mplus_group_posts (group_id, channel_id, message_id, refresh_at) values ($1, $2, '9', 'infinity') on conflict (group_id) do update set refresh_at = 'infinity'",
      [gid, CHANNEL]
    );
  const isDue = async (q, gid) =>
    (await q('select refresh_at <= now() as due from public.mplus_group_posts where group_id = $1', [gid])).rows[0].due;

  it('is due when someone is accepted, added, leaves or is removed, and not for asking, declining or a reminder', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const [a, b, c] = [await raider(q), await raider(q), await raider(q)];
      const gid = await start(asUser, lead, 90);
      const other = await start(asUser, lead, 120);
      await card(q, other);
      const remove = (as, who) => asUser(as.uid, 'select public.remove_mplus_member($1, $2)', [gid, who.pid]);
      const steps = [
        ['asks', () => ask(asUser, a, gid), false],
        ['accepted', () => answer(asUser, lead, gid, a, true), true],
        ['reminder', () => remind(asUser, a, gid, 30), false],
        ['asks', () => ask(asUser, b, gid), false],
        ['declined', () => answer(asUser, lead, gid, b, false), false],
        ['asks', () => ask(asUser, b, gid), false],
        ['withdraws', () => remove(b, b), false],
        ['added', () => asUser(lead.uid, "select public.add_mplus_member($1, $2, 'DPS')", [gid, c.pid]), true],
        ['leaves', () => remove(a, a), true],
        ['removed', () => remove(lead, c), true]
      ];
      for (const [what, step, want] of steps) {
        await card(q, gid);
        await step();
        expect([what, await isDue(q, gid)]).toEqual([what, want]);
      }
      expect(await isDue(q, other)).toBe(false);
    });
  });

  it('outlives a deleted group and is due, whoever or whatever deleted it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const byHand = await start(asUser, lead, 90);
      const byCascade = await start(asUser, lead, 120);
      await card(q, byHand);
      await card(q, byCascade);
      await asUser(lead.uid, 'select public.delete_mplus_group($1)', [byHand]);
      expect([await isDue(q, byHand), await isDue(q, byCascade)]).toEqual([true, false]);
      await q('delete from public.players where id = $1', [lead.pid]);
      expect(await isDue(q, byCascade)).toBe(true);
    });
  });

  it('is kept by the service role, and closed to a raider and a signed-out visitor', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const gid = await start(asUser, lead, 90);
      const bot = asRole('service_role', null);
      await bot("insert into public.mplus_group_posts (group_id, channel_id, message_id) values ($1, $2, '9')", [
        gid,
        CHANNEL
      ]);
      expect(
        (await bot('update public.mplus_group_posts set refresh_at = null where group_id = $1', [gid])).rowCount
      ).toBe(1);
      for (const run of [(s, p) => asUser(lead.uid, s, p), asRole('anon', null)]) {
        await expect(run('select * from public.mplus_group_posts')).rejects.toThrow(/permission denied/);
        await expect(run('delete from public.mplus_group_posts where group_id = $1', [gid])).rejects.toThrow(
          /permission denied/
        );
      }
      expect((await bot('delete from public.mplus_group_posts where group_id = $1', [gid])).rowCount).toBe(1);
    });
  });
});

describe("the bot's functions", () => {
  const startAs = (run, discordId, pid) =>
    run(
      "select public.discord_start_mplus_group($1, $2, 'Healer', now() + interval '2 hours', null, 14, null, 1, 0, 3, 'Mail', 'Chill', 30) as id",
      [discordId, pid]
    );

  it('start and join the same groups as the page, for the raider behind the Discord account', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const bot = asRole('service_role', null);
      const lead = await raider(q);
      const other = await raider(q);
      const gid = (await startAs(bot, lead.discordId, lead.pid)).rows[0].id;
      await bot("select public.discord_request_mplus_join($1, $2, $3, 'DPS', 30)", [other.discordId, gid, other.pid]);
      await bot('select public.discord_set_mplus_reminder($1, $2, $3, 60)', [other.discordId, gid, other.pid]);
      await answer(asUser, lead, gid, other, true);
      const rows = (
        await q(
          'select player_id, role, status, remind_minutes from public.mplus_group_members where group_id = $1 order by player_id',
          [gid]
        )
      ).rows;
      expect(rows).toEqual([
        { player_id: lead.pid, role: 'Healer', status: 'member', remind_minutes: 30 },
        { player_id: other.pid, role: 'DPS', status: 'member', remind_minutes: 60 }
      ]);
    });
  });

  it("refuse someone else's character, an unknown Discord account, and none at all", async () => {
    await withTxn(async ({ q, asRole }) => {
      const bot = asRole('service_role', null);
      const lead = await raider(q);
      const other = await raider(q);
      for (const id of [other.discordId, 'nobody', null]) {
        await expect(startAs(bot, id, lead.pid)).rejects.toThrow(/Not authorized/);
      }
      const gid = (await startAs(bot, lead.discordId, lead.pid)).rows[0].id;
      await expect(
        bot("select public.discord_request_mplus_join($1, $2, $3, 'DPS', null)", [lead.discordId, gid, other.pid])
      ).rejects.toThrow(/Not authorized/);
      await expect(
        bot('select public.discord_set_mplus_reminder($1, $2, $3, 30)', [other.discordId, gid, lead.pid])
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('cannot be called by a signed-in raider or a signed-out visitor', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const me = await raider(q);
      const calls = [
        ['select public.discord_set_mplus_reminder($1, 1, 1, 30)', [me.discordId]],
        ["select public.discord_request_mplus_join($1, 1, 1, 'DPS', 30)", [me.discordId]],
        ['select public.save_mplus_reminder(1, 1, 1, $1)', [30]],
        ['select public.claim_mplus_reminders($1)', [1]]
      ];
      for (const [sql, params] of calls) {
        await expect(asUser(me.uid, sql, params)).rejects.toThrow(/permission denied/);
        await expect(asRole('anon', null)(sql, params)).rejects.toThrow(/permission denied/);
      }
      await expect(startAs((s, p) => asUser(me.uid, s, p), me.discordId, me.pid)).rejects.toThrow(/permission denied/);
    });
  });
});
