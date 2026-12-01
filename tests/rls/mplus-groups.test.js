// M+ Groups (#1529): who may start, join, answer, add, remove and delete, who
// may read, and the limits (five members, a start in the future). Everything
// runs inside the shared withTxn and is rolled back (#1021).
import { describe, it, expect } from 'vitest';
import {
  withTxn,
  seedMember,
  seedPlayer,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  RAIDER_T2,
  TEAM_LEADER_T1,
  SITE_ADMIN
} from './helpers.js';

const RAIDER_T1_MEMBER = 3;
const FUTURE = '2099-01-10T01:00:00Z';

// A raider on team 1 with a character: { uid, pid }.
async function raider(q, teamId = 1) {
  const { memberId, uid } = await seedMember(q, { teamId });
  const pid = await seedPlayer(q, { teamId, memberId });
  return { uid, pid };
}

// `over` replaces a default, and an explicit null stays null (so `??` would not do).
const create = (asUser, uid, pid, over = {}) => {
  const pick = (key, fallback) => (key in over ? over[key] : fallback);
  return asUser(uid, 'select public.create_mplus_group($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) as id', [
    pid,
    pick('role', 'Tank'),
    pick('startsAt', FUTURE),
    pick('dungeon', null),
    pick('keyMin', 10),
    pick('keyMax', 12),
    pick('tank', 0),
    pick('healer', 1),
    pick('dps', 2),
    pick('armor', 'Leather'),
    pick('note', 'Timing, not just completing')
  ]);
};
const idOf = (res) => res.rows[0].id;
const members = async (q, gid) =>
  (
    await q('select player_id, role, status from public.mplus_group_members where group_id = $1 order by player_id', [
      gid
    ])
  ).rows;

describe('create_mplus_group()', () => {
  it("starts a group for the caller's own character, and the leader is its first member", async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      const g = (await q('select * from public.mplus_groups where id = $1', [gid])).rows[0];
      expect([g.team_id, g.leader_player_id, g.key_min, g.key_max, g.need_healer, g.need_dps, g.armor_type]).toEqual([
        1,
        lead.pid,
        10,
        12,
        1,
        2,
        'Leather'
      ]);
      expect(await members(q, gid)).toEqual([{ player_id: lead.pid, role: 'Tank', status: 'member' }]);
    });
  });

  it("refuses someone else's character, a signed-out caller, and another raider on the same team", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const other = await raider(q);
      await expect(create(asUser, other.uid, lead.pid)).rejects.toThrow(/Not authorized/);
      await expect(
        asRole('anon', null)('select public.create_mplus_group($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)', [
          lead.pid,
          'Tank',
          FUTURE,
          null,
          10,
          null,
          0,
          1,
          2,
          null,
          null
        ])
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('refuses a start in the past, a backwards key range, too many places and an unknown role or armor type', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      await expect(create(asUser, lead.uid, lead.pid, { startsAt: '2020-01-01T00:00:00Z' })).rejects.toThrow(
        /in the future/
      );
      await expect(create(asUser, lead.uid, lead.pid, { keyMin: 12, keyMax: 10 })).rejects.toThrow(/key level/);
      await expect(create(asUser, lead.uid, lead.pid, { keyMin: 1 })).rejects.toThrow(/key level/);
      await expect(create(asUser, lead.uid, lead.pid, { tank: 2, healer: 2, dps: 1 })).rejects.toThrow(/4 places/);
      await expect(create(asUser, lead.uid, lead.pid, { role: 'Wizard' })).rejects.toThrow(/Tank, Healer or DPS/);
      await expect(create(asUser, lead.uid, lead.pid, { armor: 'Robe' })).rejects.toThrow(/Plate, Mail/);
    });
  });

  it('a key can be one level (no range), any dungeon, no armor type, no note', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid, { keyMax: null, armor: null, note: '  ' }));
      const g = (await q('select key_max, armor_type, note, dungeon_id from public.mplus_groups where id = $1', [gid]))
        .rows[0];
      expect(g).toEqual({ key_max: null, armor_type: null, note: null, dungeon_id: null });
    });
  });
});

describe('asking to join, and the leader answering', () => {
  it('a raider asks, the leader accepts, and the raider is a member; declining shows as declined and can be asked again', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const a = await raider(q);
      const b = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      const ask = (who, role) => asUser(who.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, who.pid, role]);
      const answer = (pid, yes) => asUser(lead.uid, 'select public.answer_mplus_request($1, $2, $3)', [gid, pid, yes]);

      await ask(a, 'DPS');
      await ask(b, 'Healer');
      await answer(a.pid, true);
      await answer(b.pid, false);
      expect(await members(q, gid)).toEqual(
        [
          { player_id: lead.pid, role: 'Tank', status: 'member' },
          { player_id: a.pid, role: 'DPS', status: 'member' },
          { player_id: b.pid, role: 'Healer', status: 'declined' }
        ].sort((x, y) => x.player_id - y.player_id)
      );
      await ask(b, 'DPS');
      expect((await members(q, gid)).find((m) => m.player_id === b.pid)).toEqual({
        player_id: b.pid,
        role: 'DPS',
        status: 'requested'
      });
    });
  });

  it("refuses a second request, a character that is not the caller's, a character on another team, and a group that has started", async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const a = await raider(q);
      const stranger = await raider(q, 2);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      const ask = (uid, pid) => asUser(uid, 'select public.request_mplus_join($1, $2, $3)', [gid, pid, 'DPS']);
      await ask(a.uid, a.pid);
      await expect(ask(a.uid, a.pid)).rejects.toThrow(/already in the group or has asked/);
      await expect(ask(lead.uid, a.pid)).rejects.toThrow(/Not authorized/);
      await expect(ask(stranger.uid, stranger.pid)).rejects.toThrow(/Not authorized/);
      await q("update public.mplus_groups set starts_at = now() - interval '1 minute' where id = $1", [gid]);
      const late = await raider(q);
      await expect(ask(late.uid, late.pid)).rejects.toThrow(/already started/);
    });
  });

  it('only the leader answers a request, and a request that is not waiting cannot be answered', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const a = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(a.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, a.pid, 'DPS']);
      const answer = (uid, pid, yes) => asUser(uid, 'select public.answer_mplus_request($1, $2, $3)', [gid, pid, yes]);
      await expect(answer(a.uid, a.pid, true)).rejects.toThrow(/Not authorized/);
      await expect(answer(OFFICER_T1, a.pid, true)).rejects.toThrow(/Not authorized/);
      await answer(lead.uid, a.pid, true);
      await expect(answer(lead.uid, a.pid, true)).rejects.toThrow(/no waiting request/);
    });
  });

  it('a sixth member is refused, whether accepted, asked for or added', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      const add = (pid, role = 'DPS') =>
        asUser(lead.uid, 'select public.add_mplus_member($1, $2, $3)', [gid, pid, role]);
      const waiting = await raider(q);
      await asUser(waiting.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, waiting.pid, 'DPS']);
      for (let i = 0; i < 4; i++) await add((await raider(q)).pid);
      await expect(
        asUser(lead.uid, 'select public.answer_mplus_request($1, $2, $3)', [gid, waiting.pid, true])
      ).rejects.toThrow(/full/);
      await expect(add((await raider(q)).pid)).rejects.toThrow(/full/);
      const late = await raider(q);
      await expect(
        asUser(late.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, late.pid, 'DPS'])
      ).rejects.toThrow(/full/);
      expect((await members(q, gid)).filter((m) => m.status === 'member')).toHaveLength(5);
    });
  });
});

describe('add_mplus_member() and remove_mplus_member()', () => {
  it('the leader adds an active character from the team, and removes it again', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const friend = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(lead.uid, 'select public.add_mplus_member($1, $2, $3)', [gid, friend.pid, 'Healer']);
      expect((await members(q, gid)).find((m) => m.player_id === friend.pid)).toEqual({
        player_id: friend.pid,
        role: 'Healer',
        status: 'member'
      });
      await asUser(lead.uid, 'select public.remove_mplus_member($1, $2)', [gid, friend.pid]);
      expect(await members(q, gid)).toHaveLength(1);
    });
  });

  it('refuses adding for someone who is not the leader, a character on another team, an archived one, and the same one twice', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const friend = await raider(q);
      const stranger = await raider(q, 2);
      const { memberId } = await seedMember(q, { teamId: 1 });
      const gone = await seedPlayer(q, { teamId: 1, memberId, archivedAt: new Date().toISOString() });
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      const add = (uid, pid) => asUser(uid, 'select public.add_mplus_member($1, $2, $3)', [gid, pid, 'DPS']);
      await expect(add(friend.uid, friend.pid)).rejects.toThrow(/Not authorized/);
      await expect(add(OFFICER_T1, friend.pid)).rejects.toThrow(/Not authorized/);
      await expect(add(lead.uid, stranger.pid)).rejects.toThrow(/not on this team/);
      await expect(add(lead.uid, gone)).rejects.toThrow(/not on this team/);
      await add(lead.uid, friend.pid);
      await expect(add(lead.uid, friend.pid)).rejects.toThrow(/already in the group/);
    });
  });

  it("a raider can withdraw their own request and leave, nobody else's; the leader's character stays", async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const a = await raider(q);
      const b = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      for (const who of [a, b])
        await asUser(who.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, who.pid, 'DPS']);
      const remove = (uid, pid) => asUser(uid, 'select public.remove_mplus_member($1, $2)', [gid, pid]);
      await expect(remove(b.uid, a.pid)).rejects.toThrow(/Not authorized/);
      await expect(remove(OFFICER_T1, a.pid)).rejects.toThrow(/Not authorized/);
      await remove(a.uid, a.pid);
      await expect(remove(a.uid, a.pid)).rejects.toThrow(/not in the group/);
      await expect(remove(lead.uid, lead.pid)).rejects.toThrow(/cannot leave their own group/);
      expect((await members(q, gid)).map((m) => m.player_id)).toEqual([lead.pid, b.pid].sort((x, y) => x - y));
    });
  });
});

describe('what the functions check beyond who is calling', () => {
  it('refuses a dungeon that is not on the list, in plain words', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      await expect(create(asUser, lead.uid, lead.pid, { dungeon: 999999 })).rejects.toThrow(/not on the list/);
    });
  });

  it('refuses a note over 200 characters in plain words, and trims one that fits', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      await expect(create(asUser, lead.uid, lead.pid, { note: 'x'.repeat(201) })).rejects.toThrow(/at most 200/);
      const gid = idOf(await create(asUser, lead.uid, lead.pid, { note: `  ${'x'.repeat(200)}  ` }));
      expect((await q('select char_length(note) as n from public.mplus_groups where id = $1', [gid])).rows[0].n).toBe(
        200
      );
    });
  });

  it('does not accept a request once the group has started, but still declines one', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      const asker = await seedPlayer(q, { teamId: 1, memberId });
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await q(
        "insert into public.mplus_group_members (group_id, player_id, role, status) values ($1, $2, 'DPS', 'requested')",
        [gid, asker]
      );
      await q("update public.mplus_groups set starts_at = now() - interval '1 minute' where id = $1", [gid]);
      await expect(asUser(lead.uid, 'select public.answer_mplus_request($1, $2, true)', [gid, asker])).rejects.toThrow(
        /already started/
      );
      await asUser(lead.uid, 'select public.answer_mplus_request($1, $2, false)', [gid, asker]);
      expect((await members(q, gid)).find((m) => m.player_id === asker).status).toBe('declined');
    });
  });

  it('an officer without Edit schedule cannot delete a group that is not theirs', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await q(
        "delete from public.team_rank_permissions where team_id = 1 and rank = 'officer' and permission = 'edit_schedule'"
      );
      await expect(asUser(OFFICER_T1, 'select public.delete_mplus_group($1)', [gid])).rejects.toThrow(/Not authorized/);
      expect((await q('select count(*)::int as n from public.mplus_groups where id = $1', [gid])).rows[0].n).toBe(1);
    });
  });

  it('does not take in a character archived since it asked', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const { memberId } = await seedMember(q, { teamId: 1 });
      const gone = await seedPlayer(q, { teamId: 1, memberId, archivedAt: new Date().toISOString() });
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await q(
        "insert into public.mplus_group_members (group_id, player_id, role, status) values ($1, $2, 'DPS', 'requested')",
        [gid, gone]
      );
      await expect(asUser(lead.uid, 'select public.answer_mplus_request($1, $2, true)', [gid, gone])).rejects.toThrow(
        /archived or no longer/
      );
      expect((await members(q, gid)).find((m) => m.player_id === gone).status).toBe('requested');
      // Declining one is still allowed.
      await asUser(lead.uid, 'select public.answer_mplus_request($1, $2, false)', [gid, gone]);
      expect((await members(q, gid)).find((m) => m.player_id === gone).status).toBe('declined');
    });
  });

  it("an officer's delete is written to the audit log with who did it, the leader's own is not, and an officer may delete the team leader's group", async () => {
    await withTxn(async ({ q, asUser }) => {
      const audit = async () =>
        (await q("select actor_id, target_id from public.audit_log where action = 'M+ Group Deleted'")).rows;
      const lead = await raider(q);
      const own = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(lead.uid, 'select public.delete_mplus_group($1)', [own]);
      expect(await audit()).toEqual([]);

      const theirs = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(OFFICER_T1, 'select public.delete_mplus_group($1)', [theirs]);
      expect(await audit()).toEqual([{ actor_id: OFFICER_T1, target_id: theirs }]);

      const teamLeaderPid = await seedPlayer(q, { memberId: 2 });
      const leaders = idOf(await create(asUser, TEAM_LEADER_T1, teamLeaderPid));
      await asUser(OFFICER_T1, 'select public.delete_mplus_group($1)', [leaders]);
      expect((await q('select count(*)::int as n from public.mplus_groups where id = $1', [leaders])).rows[0].n).toBe(
        0
      );
    });
  });
});

describe('the membership functions refuse the wrong caller, and leave the rows as they were', () => {
  it('a signed-out caller and a raider from another team can neither ask, answer, add nor remove', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const a = await raider(q);
      const friend = await raider(q);
      const outsider = await raider(q, 2);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(a.uid, 'select public.request_mplus_join($1, $2, $3)', [gid, a.pid, 'DPS']);
      await asUser(lead.uid, 'select public.add_mplus_member($1, $2, $3)', [gid, friend.pid, 'DPS']);
      const before = await members(q, gid);

      const anon = asRole('anon', null);
      for (const [sql, args] of [
        ['select public.request_mplus_join($1, $2, $3)', [gid, a.pid, 'DPS']],
        ['select public.answer_mplus_request($1, $2, true)', [gid, a.pid]],
        ['select public.add_mplus_member($1, $2, $3)', [gid, friend.pid, 'DPS']],
        ['select public.remove_mplus_member($1, $2)', [gid, friend.pid]]
      ]) {
        await expect(anon(sql, args)).rejects.toThrow(/permission denied/);
      }
      for (const [sql, args] of [
        ['select public.request_mplus_join($1, $2, $3)', [gid, outsider.pid, 'DPS']],
        ['select public.answer_mplus_request($1, $2, true)', [gid, a.pid]],
        ['select public.add_mplus_member($1, $2, $3)', [gid, outsider.pid, 'DPS']],
        ['select public.remove_mplus_member($1, $2)', [gid, friend.pid]]
      ]) {
        await expect(asUser(outsider.uid, sql, args)).rejects.toThrow(/Not authorized/);
      }
      expect(await members(q, gid)).toEqual(before);
    });
  });
});

describe('delete_mplus_group()', () => {
  it('the leader deletes it, and its members go with it', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await asUser(lead.uid, 'select public.delete_mplus_group($1)', [gid]);
      expect((await q('select count(*)::int as n from public.mplus_groups where id = $1', [gid])).rows[0].n).toBe(0);
      expect(await members(q, gid)).toEqual([]);
    });
  });

  it("the team's officers and a site admin can delete it; another raider, another team's officer and a signed-out caller cannot", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const other = await raider(q);
      const exists = async (gid) =>
        (await q('select count(*)::int as n from public.mplus_groups where id = $1', [gid])).rows[0].n;
      for (const [who, ok] of [
        [other.uid, false],
        [OFFICER_T2, false],
        [RAIDER_T2, false],
        [OFFICER_T1, true],
        [SITE_ADMIN, true]
      ]) {
        const gid = idOf(await create(asUser, lead.uid, lead.pid));
        const call = asUser(who, 'select public.delete_mplus_group($1)', [gid]);
        if (ok) {
          await call;
          expect(await exists(gid)).toBe(0);
        } else {
          await expect(call).rejects.toThrow(/Not authorized/);
          expect(await exists(gid)).toBe(1);
        }
      }
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await expect(asRole('anon', null)('select public.delete_mplus_group($1)', [gid])).rejects.toThrow(
        /permission denied/
      );
    });
  });
});

describe('who can read the groups', () => {
  it("the team's raiders and officers and a site admin read them; another team's raider and officer and an anonymous caller do not", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const seen = async (uid) =>
        (await asUser(uid, 'select count(*)::int as n from public.mplus_groups where id = $1', [gid])).rows[0].n;
      const seenMembers = async (uid) =>
        (await asUser(uid, 'select count(*)::int as n from public.mplus_group_members where group_id = $1', [gid]))
          .rows[0].n;
      for (const uid of [lead.uid, RAIDER_T1, OFFICER_T1, SITE_ADMIN]) {
        expect(await seen(uid), uid).toBe(1);
        expect(await seenMembers(uid), uid).toBe(1);
      }
      for (const uid of [RAIDER_T2, OFFICER_T2]) {
        expect(await seen(uid), uid).toBe(0);
        expect(await seenMembers(uid), uid).toBe(0);
      }
      await expect(asRole('anon', null)('select count(*) from public.mplus_groups')).rejects.toThrow(
        /permission denied/
      );
    });
  });

  it('nobody writes a group straight into the tables', async () => {
    await withTxn(async ({ q, asUser }) => {
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid));
      for (const sql of [
        "update public.mplus_groups set note = 'x' where id = $1",
        'delete from public.mplus_groups where id = $1',
        "update public.mplus_group_members set status = 'member' where group_id = $1",
        'delete from public.mplus_group_members where group_id = $1'
      ]) {
        await expect(asUser(lead.uid, sql, [gid])).rejects.toThrow(/permission denied/);
      }
    });
  });
});

describe('season_mplus_dungeons', () => {
  it("lists a season's dungeons for anyone, and a group can be for one of them", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const dungeons = (
        await asRole('anon', null)('select dungeon_id from public.season_mplus_dungeons where season = $1 order by 1', [
          'MID2'
        ])
      ).rows.map((r) => r.dungeon_id);
      expect(dungeons).toEqual([249, 250, 399, 584, 585, 586, 587, 588]);
      const lead = await raider(q);
      const gid = idOf(await create(asUser, lead.uid, lead.pid, { dungeon: dungeons[0] }));
      expect((await q('select dungeon_id from public.mplus_groups where id = $1', [gid])).rows[0].dungeon_id).toBe(249);
    });
  });
});
