// #1514 part 1 (20261210185200_viserio_link_tables.sql): a team's Viserio key,
// its member links and its roster queue. No site role reads or writes the
// three tables; the key itself is in Vault, for the service role only;
// team_viserio_settings() shows its last four characters only, to
// change_viserio_settings holders; a Member's change is queued only for a
// team with a key, a removed Member keeps their Viserio id for 30 days, and a
// character moved between Members queues both.
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn,
  seedMember,
  seedPlayer,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  SITE_ADMIN,
  RLS_DENIED
} from './helpers.js';

afterAll(() => pool.end());

const KEY = 'test-viserio-key-abcd1234';
const GROUP = '0123456789abcdef01234567';

const connect = (q, team = 1, key = KEY) =>
  q("select public.save_team_viserio_key($1, $2, $3, 'Test group', null)", [team, key, GROUP]);
const secrets = async (q) =>
  (await q("select count(*)::int as n from vault.secrets where name like 'viserio_key_team_%'")).rows[0].n;
const queue = async (q, team = 1) =>
  (
    await q('select team_member_id, viserio_member_id from public.viserio_roster_queue where team_id = $1 order by 1', [
      team
    ])
  ).rows;
const settings = (asUser, uid, team = 1) =>
  asUser(uid, 'select public.team_viserio_settings($1) as s', [team]).then((r) => r.rows[0].s);

describe('the Viserio tables', () => {
  it('are closed to every site role, signed in or not', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await connect(q);
      for (const table of [
        'team_viserio_keys',
        'viserio_member_links',
        'viserio_roster_queue',
        'viserio_lineup_setups'
      ]) {
        await expect(asAnon(`select * from public.${table}`)).rejects.toMatchObject({ code: RLS_DENIED });
        await expect(asUser(OFFICER_T1, `select * from public.${table}`)).rejects.toMatchObject({ code: RLS_DENIED });
        await expect(asUser(SITE_ADMIN, `delete from public.${table}`)).rejects.toMatchObject({ code: RLS_DENIED });
      }
      await expect(
        asUser(
          OFFICER_T1,
          "insert into public.team_viserio_keys (team_id, key_secret_id, key_hint, group_id, group_name) values (2, gen_random_uuid(), 'abcd', $1, 'g')",
          [GROUP]
        )
      ).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });
});

describe('the key', () => {
  it('is kept in Vault, readable by the service role only, and leaves with the row', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await connect(q);
      const row = await q('select to_jsonb(k) as k from public.team_viserio_keys k where team_id = 1');
      expect(JSON.stringify(row.rows[0].k)).not.toContain(KEY);
      expect((await q("select public.viserio_connection(1) ->> 'api_key' as k")).rows[0].k).toBe(KEY);
      await connect(q, 1, 'a-second-key-wxyz');
      expect((await q("select public.viserio_connection(1) ->> 'api_key' as k")).rows[0].k).toBe('a-second-key-wxyz');
      expect(await secrets(q)).toBe(1);
      for (const call of [
        'select public.viserio_connection(1)',
        "select public.save_team_viserio_key(1, 'k', 'g', 'g', null)"
      ]) {
        await expect(asAnon(call)).rejects.toMatchObject({ code: RLS_DENIED });
        await expect(asUser(OFFICER_T1, call)).rejects.toMatchObject({ code: RLS_DENIED });
      }
      await q('delete from public.team_viserio_keys where team_id = 1');
      expect(await secrets(q)).toBe(0);
    });
  });
});

describe('save_team_viserio_key()', () => {
  it('makes a new secret when Vault lost the old one, as after a restore', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      await q("delete from vault.secrets where name like 'viserio_key_team_%'");
      await connect(q, 1, 'restored-key-wxyz');
      expect((await q("select public.viserio_connection(1) ->> 'api_key' as k")).rows[0].k).toBe('restored-key-wxyz');
      // The row is gone but its secret stays (a truncate skips the trigger).
      await q('alter table public.team_viserio_keys disable trigger trg_team_viserio_keys_delete_secret');
      await q('delete from public.team_viserio_keys');
      await q('alter table public.team_viserio_keys enable trigger trg_team_viserio_keys_delete_secret');
      await connect(q, 1, 'third-key-mnop');
      expect((await q("select public.viserio_connection(1) ->> 'api_key' as k")).rows[0].k).toBe('third-key-mnop');
      expect(await secrets(q)).toBe(1);
    });
  });

  it("drops the old group's links and queued ids when the key is for another group", async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const a = (await seedMember(q, { teamId: 1 })).memberId;
      const b = (await seedMember(q, { teamId: 1 })).memberId;
      await q(
        "insert into public.viserio_member_links (team_id, team_member_id, viserio_member_id, viserio_name, matched_by) values (1, $1, 'vm-a', 'A', 'character'), (1, $2, 'vm-b', 'B', 'character')",
        [a, b]
      );
      await q('update public.team_viserio_keys set last_sent_at = now() where team_id = 1');
      await q('delete from public.viserio_roster_queue');
      await q('delete from public.team_members where id = $1', [a]);
      // Same group: nothing is dropped.
      await connect(q, 1, 'same-group-key-1111');
      expect(await queue(q)).toEqual([{ team_member_id: a, viserio_member_id: 'vm-a' }]);
      await q(
        "select public.save_team_viserio_key(1, 'other-group-key-2222', 'fedcba9876543210fedcba98', 'Other group', null)"
      );
      const links = await q('select count(*)::int as n from public.viserio_member_links where team_id = 1');
      expect(links.rows[0].n).toBe(0);
      expect(await queue(q)).toEqual([{ team_member_id: a, viserio_member_id: null }]);
      const key = await q('select last_sent_at from public.team_viserio_keys where team_id = 1');
      expect(key.rows[0].last_sent_at).toBeNull();
    });
  });
});

describe('team_viserio_settings()', () => {
  it('shows an officer the last four characters of the key, never the key', async () => {
    await withTxn(async ({ q, asUser }) => {
      expect(await settings(asUser, OFFICER_T1)).toEqual({ connected: false });
      await connect(q);
      const s = await settings(asUser, OFFICER_T1);
      expect(s).toMatchObject({ connected: true, key_hint: '1234', group_name: 'Test group', waiting: 0 });
      expect(JSON.stringify(s)).not.toContain(KEY);
      expect(s.members.length).toBeGreaterThan(0);
      expect(s.members.every((m) => m.viserio_member_id === null)).toBe(true);
      expect(await settings(asUser, SITE_ADMIN)).toMatchObject({ connected: true });
    });
  });

  it("refuses a raider, another team's officer and a caller with no session", async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      await expect(settings(asUser, RAIDER_T1)).rejects.toThrow(/Not authorized/);
      await expect(settings(asUser, OFFICER_T2)).rejects.toThrow(/Not authorized/);
      await expect(settings(asUser, null)).rejects.toThrow(/Not signed in/);
      await expect(asAnon('select public.team_viserio_settings(1)')).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });
});

describe('the roster queue', () => {
  it('queues nothing for a team with no key', async () => {
    await withTxn(async ({ q }) => {
      const { memberId } = await seedMember(q, { teamId: 1 });
      await seedPlayer(q, { memberId, nameRealm: 'Queueless-Illidan' });
      expect(await queue(q)).toEqual([]);
    });
  });

  it('queues a Member once when they or their character change, for a team with a key', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      const player = await seedPlayer(q, { memberId, nameRealm: 'Queued-Illidan' });
      await q('update public.players set nickname = $1 where id = $2', ['Q', player]);
      await q("update public.team_members set rank = 'officer' where id = $1", [memberId]);
      expect(await queue(q)).toEqual([{ team_member_id: memberId, viserio_member_id: null }]);
      expect(await queue(q, 2)).toEqual([]);
    });
  });

  it('keeps the Viserio id of a Member removed outright, whose link goes with them', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      await q(
        "insert into public.viserio_member_links (team_id, team_member_id, viserio_member_id, viserio_name, matched_by) values (1, $1, 'vm-1', 'Viserio name', 'character')",
        [memberId]
      );
      await q('delete from public.viserio_roster_queue');
      await q('delete from public.team_members where id = $1', [memberId]);
      expect(await queue(q)).toEqual([{ team_member_id: memberId, viserio_member_id: 'vm-1' }]);
      const links = await q('select count(*)::int as n from public.viserio_member_links where team_member_id = $1', [
        memberId
      ]);
      expect(links.rows[0].n).toBe(0);
    });
  });

  it('queues both Members when a character moves from one to the other', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const a = (await seedMember(q, { teamId: 1 })).memberId;
      const b = (await seedMember(q, { teamId: 1 })).memberId;
      const player = await seedPlayer(q, { memberId: a, nameRealm: 'Moved-Illidan' });
      await q('delete from public.viserio_roster_queue');
      await q('update public.players set team_member_id = $1 where id = $2', [b, player]);
      expect((await queue(q)).map((r) => r.team_member_id)).toEqual([a, b].sort((x, y) => x - y));
    });
  });

  it("queues a Member when their Name's label changes", async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      await q("insert into public.names (team_id, label, team_member_id) values (1, 'Renamed Raider', $1)", [memberId]);
      await q('delete from public.viserio_roster_queue');
      await q("update public.names set label = 'Renamed Again' where team_member_id = $1", [memberId]);
      expect(await queue(q)).toEqual([{ team_member_id: memberId, viserio_member_id: null }]);
    });
  });

  it('removing the key removes the links and the queue', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      await q(
        "insert into public.viserio_member_links (team_id, team_member_id, viserio_member_id, viserio_name, matched_by) values (1, $1, 'vm-2', 'V', 'officer')",
        [memberId]
      );
      await q('delete from public.team_viserio_keys where team_id = 1');
      const left = await q(
        'select (select count(*) from public.viserio_member_links) + (select count(*) from public.viserio_roster_queue) as n'
      );
      expect(left.rows[0].n).toBe('0');
    });
  });
});

describe('remove-stale-viserio-links', () => {
  it('removes a link past 29 days, so none is kept 30 between daily runs, and keeps a younger one', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const a = (await seedMember(q, { teamId: 1 })).memberId;
      const b = (await seedMember(q, { teamId: 1 })).memberId;
      await q(
        `insert into public.viserio_member_links (team_id, team_member_id, viserio_member_id, viserio_name, matched_by, fetched_at)
         values (1, $1, 'old', 'Old', 'character', now() - interval '29 days 1 hour'), (1, $2, 'new', 'New', 'character', now() - interval '28 days 23 hours')`,
        [a, b]
      );
      const job = await q("select command from cron.job where jobname = 'remove-stale-viserio-links'");
      await q(job.rows[0].command);
      const kept = await q('select viserio_member_id from public.viserio_member_links order by 1');
      expect(kept.rows.map((r) => r.viserio_member_id)).toEqual(['new']);
    });
  });

  it('clears a queued Viserio id past 29 days and keeps the removal queued, with its characters', async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const a = (await seedMember(q, { teamId: 1 })).memberId;
      const b = (await seedMember(q, { teamId: 1 })).memberId;
      await q(
        `insert into public.viserio_member_links (team_id, team_member_id, viserio_member_id, viserio_name, matched_by, fetched_at)
         values (1, $1, 'old', 'Old', 'character', now() - interval '29 days 1 hour'), (1, $2, 'new', 'New', 'character', now() - interval '28 days 23 hours')`,
        [a, b]
      );
      await seedPlayer(q, { memberId: a, nameRealm: 'Gone-Illidan' });
      await seedPlayer(q, { memberId: a, nameRealm: 'Alt-Illidan' });
      // Both removed outright: the queue holds their ids, with each link's date.
      await q('delete from public.team_members where id in ($1, $2)', [a, b]);
      const job = await q("select command from cron.job where jobname = 'remove-stale-viserio-links'");
      await q(job.rows[0].command);
      expect(await queue(q)).toEqual(
        [
          { team_member_id: a, viserio_member_id: null },
          { team_member_id: b, viserio_member_id: 'new' }
        ].sort((x, y) => x.team_member_id - y.team_member_id)
      );
      const kept = await q('select removed_characters from public.viserio_roster_queue where team_member_id = $1', [a]);
      expect(kept.rows[0].removed_characters).toEqual(['Alt-Illidan', 'Gone-Illidan']);
    });
  });
});

// #1514 part 2a (20261210202840_viserio_sender.sql): what the viserio Edge
// Function reads, and the first send's queue.
describe('viserio_pending() and viserio_queue_team()', () => {
  it('give the sender each queued Member as Viserio needs them, to the service role only', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      await seedPlayer(q, { memberId, nameRealm: 'Pending-Illidan' });
      await q("update public.team_members set rank = 'officer' where id = $1", [memberId]);
      const gone = (await seedMember(q, { teamId: 1 })).memberId;
      await seedPlayer(q, { memberId: gone, nameRealm: 'Leaver-Illidan' });
      await q('delete from public.team_members where id = $1', [gone]);

      const rows = (await q('select public.viserio_pending(1) as p')).rows[0].p;
      const mine = rows.find((r) => r.team_member_id === memberId);
      expect(mine).toMatchObject({
        on_roster: true,
        name: 'Pending',
        rank: 'officer',
        trial: false,
        characters: ['Pending-Illidan'],
        removed_characters: []
      });
      expect(rows.find((r) => r.team_member_id === gone)).toMatchObject({
        on_roster: false,
        characters: [],
        removed_characters: ['Leaver-Illidan']
      });

      for (const call of ['select public.viserio_pending(1)', 'select public.viserio_queue_team(1)']) {
        await expect(asAnon(call)).rejects.toMatchObject({ code: RLS_DENIED });
        await expect(asUser(OFFICER_T1, call)).rejects.toMatchObject({ code: RLS_DENIED });
      }
    });
  });

  it('queue_team queues every current Member of a team with a key, and nothing for one without', async () => {
    await withTxn(async ({ q }) => {
      await q('select public.viserio_queue_team(1)');
      expect(await queue(q)).toEqual([]);
      await connect(q);
      await q('delete from public.viserio_roster_queue');
      await q('select public.viserio_queue_team(1)');
      const members = await q(
        'select count(*)::int as n from public.team_members where team_id = 1 and archived_at is null'
      );
      expect((await queue(q)).length).toBe(members.rows[0].n);
    });
  });
});

describe('viserio_connection() and viserio_claim_send()', () => {
  it('give the key and group from one read, and one send per team, never before Retry-After', async () => {
    await withTxn(async ({ q, asUser }) => {
      expect((await q('select public.viserio_connection(1) as c')).rows[0].c).toBeNull();
      expect((await q('select public.viserio_claim_send(1) as ok')).rows[0].ok).toBeNull();
      await connect(q);
      expect((await q('select public.viserio_connection(1) as c')).rows[0].c).toEqual({
        api_key: KEY,
        group_id: GROUP,
        blocked_until: null,
        sending: false
      });
      const claim = async () => (await q('select public.viserio_claim_send(1) as ok')).rows[0].ok !== null;
      expect(await claim()).toBe(true);
      expect((await q("select public.viserio_connection(1) ->> 'sending' as s")).rows[0].s).toBe('true');
      expect(await claim()).toBe(false);
      // A send that died frees the team after its 5 minutes.
      await q("update public.team_viserio_keys set sending_until = now() - interval '1 second' where team_id = 1");
      expect(await claim()).toBe(true);
      await q(
        "update public.team_viserio_keys set sending_until = null, blocked_until = now() + interval '1 hour' where team_id = 1"
      );
      expect(await claim()).toBe(false);
      for (const call of ['select public.viserio_connection(1)', 'select public.viserio_claim_send(1)']) {
        await expect(asUser(OFFICER_T1, call)).rejects.toMatchObject({ code: RLS_DENIED });
      }
    });
  });

  it("viserio_pending() gives an archived Member's archived characters, apart from the ones sent", async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      await seedPlayer(q, { memberId, nameRealm: 'Shelved-Illidan', archivedAt: new Date().toISOString() });
      await seedPlayer(q, { memberId, nameRealm: 'Current-Illidan' });
      const rows = (await q('select public.viserio_pending(1) as p')).rows[0].p;
      expect(rows.find((r) => r.team_member_id === memberId)).toMatchObject({
        characters: ['Current-Illidan'],
        former_characters: ['Shelved-Illidan']
      });
    });
  });
});

describe('viserio_finish_send(), viserio_block() and viserio_replace_key()', () => {
  const blocked = async (q) =>
    (await q('select blocked_until from public.team_viserio_keys where team_id = 1')).rows[0].blocked_until;

  it("keep the later of two waits, and finish only the claim's own send", async () => {
    await withTxn(async ({ q }) => {
      await connect(q);
      const claim = (await q('select public.viserio_claim_send(1) as c')).rows[0].c;
      await q("select public.viserio_block(1, now() + interval '1 hour')");
      await q("select public.viserio_block(1, now() + interval '1 minute')");
      const hour = await blocked(q);
      expect(hour.getTime() - Date.now()).toBeGreaterThan(50 * 60 * 1000);
      // Another claim's finish changes nothing.
      await q("select public.viserio_finish_send(1, gen_random_uuid(), 'other', null)");
      const row = async () =>
        (await q('select send_claim, last_error from public.team_viserio_keys where team_id = 1')).rows[0];
      expect(await row()).toEqual({ send_claim: claim, last_error: null });
      await q("select public.viserio_finish_send(1, $1, 'busy', now() + interval '1 minute')", [claim]);
      expect(await row()).toEqual({ send_claim: null, last_error: 'busy' });
      expect((await blocked(q)).getTime()).toBe(hour.getTime());
    });
  });

  it('saves a key and queues every Member, but not while a send holds the team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const replace = async (key) =>
        (await q("select public.viserio_replace_key(1, $1, $2, 'Test group', null) as ok", [key, GROUP])).rows[0].ok;
      expect(await replace(KEY)).toBe(true);
      expect((await queue(q)).length).toBeGreaterThan(0);
      await q('select public.viserio_claim_send(1)');
      expect(await replace('another-key-5678')).toBe(false);
      expect((await q("select public.viserio_connection(1) ->> 'api_key' as k")).rows[0].k).toBe(KEY);
      for (const call of [
        'select public.viserio_block(1, now())',
        'select public.viserio_finish_send(1, gen_random_uuid(), null, null)',
        "select public.viserio_replace_key(1, 'k', 'g', 'g', null)"
      ]) {
        await expect(asUser(OFFICER_T1, call)).rejects.toMatchObject({ code: RLS_DENIED });
      }
    });
  });
});

// #1514 part 3 (20261211151922_viserio_lineup_setups.sql): where Send to
// Viserio puts a lineup, and who sees the button.
describe('set_viserio_lineup_setups() and team_sends_lineups_to_viserio()', () => {
  it('let an officer pick where lineups go, kept when the key is replaced', async () => {
    await withTxn(async ({ q, asUser }) => {
      await expect(asUser(OFFICER_T1, "select public.set_viserio_lineup_setups(1, 'difficulty')")).rejects.toThrow(
        /key first/
      );
      await connect(q);
      expect((await settings(asUser, OFFICER_T1)).lineup_setups).toBe('night');
      await asUser(OFFICER_T1, "select public.set_viserio_lineup_setups(1, 'difficulty')");
      await connect(q, 1, 'a-second-key-wxyz');
      expect((await settings(asUser, OFFICER_T1)).lineup_setups).toBe('difficulty');
      await expect(asUser(OFFICER_T1, "select public.set_viserio_lineup_setups(1, 'week')")).rejects.toThrow(/Pick/);
      const audit = await q(
        "select detail from public.audit_log where team_id = 1 and action = 'Viserio Lineup Setups Changed'"
      );
      expect(audit.rows.map((r) => r.detail)).toEqual([{ lineup_setups: 'difficulty' }]);
    });
  });

  it("refuse a raider, another team's officer and a caller with no session", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await connect(q);
      const call = "select public.set_viserio_lineup_setups(1, 'difficulty')";
      await expect(asUser(RAIDER_T1, call)).rejects.toThrow(/Not authorized/);
      await expect(asUser(OFFICER_T2, call)).rejects.toThrow(/Not authorized/);
      await expect(asAnon(call)).rejects.toMatchObject({ code: RLS_DENIED });
      expect(
        (await q('select lineup_setups from public.team_viserio_keys where team_id = 1')).rows[0].lineup_setups
      ).toBe('night');
    });
  });

  it('show the button to whoever may save the lineup on a team with a key, and say false to anyone else', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const sends = (uid) =>
        asUser(uid, 'select public.team_sends_lineups_to_viserio(1) as s').then((r) => r.rows[0].s);
      expect(await sends(OFFICER_T1)).toBe(false);
      await connect(q);
      expect(await sends(OFFICER_T1)).toBe(true);
      expect(await sends(SITE_ADMIN)).toBe(true);
      expect(await sends(RAIDER_T1)).toBe(false);
      expect(await sends(OFFICER_T2)).toBe(false);
      await expect(asAnon('select public.team_sends_lineups_to_viserio(1)')).rejects.toMatchObject({
        code: RLS_DENIED
      });
    });
  });
});
