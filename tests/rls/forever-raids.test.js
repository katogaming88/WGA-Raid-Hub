// #2002: a WoW: Forever raid night names its raid, and its size follows
// (20261205160029_forever_raids.sql). Each test runs in one rolled-back
// transaction; a refused write is the last statement or goes through
// asUser/asAnon, which roll back to a savepoint.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, OFFICER_T1, OFFICER_T2, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const FOREVER_OFFICER = '00000000-0000-0000-0000-000000000017';
const FOREVER_RAIDER = '00000000-0000-0000-0000-000000000019';
// A refused write: no permission on the table, or no row-level rule letting it.
const DENIED = /row-level security|permission denied/;
const ONYXIA = 249;
const ZUL_GURUB = 309;

const foreverId = async (q) => (await q("select id from public.teams where slug = 'forever'")).rows[0].id;

const addWeekly = (as, uid, teamId, raidId, size = null, weekday = 2) =>
  as(
    uid,
    `insert into public.raid_schedule (team_id, weekday, start_time, forever_raid_id, raid_size)
     values ($1, $2, '20:00', $3, $4) returning forever_raid_id, raid_size`,
    [teamId, weekday, raidId, size]
  );

describe('Forever raids (#2002)', () => {
  it('lists the raids from the game files, readable signed out, written by the sync alone', async () => {
    await withTxn(async ({ q, asAnon, asUser }) => {
      const { rows } = await asAnon(
        'select id, name, max_players from public.forever_raids where id in (249, 309) order by id'
      );
      expect(rows).toEqual([
        { id: ONYXIA, name: "Onyxia's Lair", max_players: 40 },
        { id: ZUL_GURUB, name: "Zul'Gurub", max_players: 20 }
      ]);
      // The sync's upsert, as the service role: a rename and a new raid.
      await q('set local role service_role');
      await q(
        `insert into public.forever_raids (id, name, max_players) values (249, 'Onyxia''s Lair (Heroic)', 40), (77777, 'New Raid', 20)
         on conflict (id) do update set name = excluded.name, max_players = excluded.max_players`
      );
      await q('reset role');
      expect((await q('select name from public.forever_raids where id = 249')).rows[0].name).toBe(
        "Onyxia's Lair (Heroic)"
      );
      await expect(
        asUser(FOREVER_OFFICER, "insert into public.forever_raids (id, name, max_players) values (88888, 'Mine', 10)")
      ).rejects.toThrow(/permission denied/);
      await expect(asAnon('update public.forever_raids set max_players = 10 where id = 249')).rejects.toThrow(
        /permission denied/
      );
    });
  });

  it("lets the team's officer name the raid on a weekly night, at its own size or fewer", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const t = await foreverId(q);
      expect((await addWeekly(asUser, FOREVER_OFFICER, t, ONYXIA)).rows).toEqual([
        { forever_raid_id: ONYXIA, raid_size: null }
      ]);
      expect((await addWeekly(asUser, FOREVER_OFFICER, t, ONYXIA, 25, 4)).rows[0].raid_size).toBe(25);
      // Zul'Gurub takes 20.
      await expect(addWeekly(asUser, FOREVER_OFFICER, t, ZUL_GURUB, 25, 5)).rejects.toThrow(
        /Zul'Gurub takes at most 20 players/
      );
      // A raider, another team's officer and a signed-out caller write no schedule.
      await expect(addWeekly(asUser, FOREVER_RAIDER, t, ONYXIA, null, 6)).rejects.toThrow(DENIED);
      await expect(addWeekly(asUser, OFFICER_T2, t, ONYXIA, null, 6)).rejects.toThrow(DENIED);
      await expect(
        asAnon(
          "insert into public.raid_schedule (team_id, weekday, start_time, forever_raid_id) values ($1, 6, '20:00', 249)",
          [t]
        )
      ).rejects.toThrow(DENIED);
    });
  });

  it('says so plainly when the raid is not on the list', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverId(q);
      await expect(addWeekly(asUser, FOREVER_OFFICER, t, 424242)).rejects.toThrow(
        /That raid isn't in the WoW: Forever raid list/
      );
    });
  });

  it("lets a night saved before the sync lowered its raid's size still be edited, but not grown", async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverId(q);
      const { rows } = await addWeekly(asUser, FOREVER_OFFICER, t, ONYXIA, 30);
      await q('update public.forever_raids set max_players = 20 where id = 249');
      const moved = await asUser(
        FOREVER_OFFICER,
        "update public.raid_schedule set start_time = '21:00' where team_id = $1 and raid_size = 30 returning raid_size",
        [t]
      );
      expect(moved.rows).toEqual([{ raid_size: 30 }]);
      await expect(
        asUser(
          FOREVER_OFFICER,
          'update public.raid_schedule set raid_size = 25 where team_id = $1 and raid_size = 30',
          [t]
        )
      ).rejects.toThrow(/takes at most 20/);
      expect(rows).toHaveLength(1);
    });
  });

  it('holds an extra night to the same rule', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverId(q);
      const add = (raidId, size, date) =>
        asUser(
          FOREVER_OFFICER,
          `insert into public.raid_schedule_exceptions (team_id, raid_date, exception_type, start_time, forever_raid_id, raid_size)
           values ($1, $2, 'added', '20:00', $3, $4) returning raid_size`,
          [t, date, raidId, size]
        );
      expect((await add(ZUL_GURUB, 15, '2026-12-12')).rows[0].raid_size).toBe(15);
      await expect(add(ZUL_GURUB, 21, '2026-12-13')).rejects.toThrow(/takes at most 20/);
      await expect(add(null, 10, '2026-12-14')).rejects.toThrow(/size comes with its raid/);
    });
  });

  it('refuses an extra night from a raider, another team, or signed out', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const t = await foreverId(q);
      const sql = `insert into public.raid_schedule_exceptions (team_id, raid_date, exception_type, start_time, forever_raid_id)
                   values ($1, '2026-12-12', 'added', '20:00', 309)`;
      await expect(asUser(FOREVER_RAIDER, sql, [t])).rejects.toThrow(DENIED);
      await expect(asUser(OFFICER_T2, sql, [t])).rejects.toThrow(DENIED);
      await expect(asAnon(sql, [t])).rejects.toThrow(DENIED);
    });
  });

  it('keeps Forever raids off retail nights, including a night moved to a retail team', async () => {
    await withTxn(async ({ q, asUser }) => {
      await expect(addWeekly(asUser, OFFICER_T1, 1, ONYXIA)).rejects.toThrow(/Only a WoW: Forever team/);
      // A retail night with no raid is untouched by the rule.
      const retail = await asUser(
        OFFICER_T1,
        "insert into public.raid_schedule (team_id, weekday, start_time, difficulty) values (1, 6, '19:00', 'mythic') returning id"
      );
      expect(retail.rowCount).toBe(1);
      const t = await foreverId(q);
      const { rows } = await q(
        "insert into public.raid_schedule (team_id, weekday, start_time, forever_raid_id) values ($1, 3, '20:00', 249) returning id",
        [t]
      );
      await expect(q('update public.raid_schedule set team_id = 1 where id = $1', [rows[0].id])).rejects.toThrow(
        /Only a WoW: Forever team/
      );
    });
  });

  it('refuses a retail raider any write, whatever the raid', async () => {
    await withTxn(async ({ q, asUser }) => {
      const t = await foreverId(q);
      await expect(addWeekly(asUser, RAIDER_T1, t, ONYXIA)).rejects.toThrow(DENIED);
    });
  });
});
