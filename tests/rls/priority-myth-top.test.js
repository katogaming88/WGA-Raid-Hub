// #2086 (20261208203017_items_drops_myth_top.sql): The Coiled Altar and
// Ula'tek drop their items at Myth 9/6 on a Mythic kill, and a lower, regular
// Mythic version exists too. On an item with items.drops_myth_top, only the
// 9/6 copy takes a raider off the Mythic list; the regular one counts as
// Heroic. A 9/6 copy is a Mythic award that is not a bonus roll, a Mark Received marked 9/6,
// or gear worn at or above the season's Myth 9 step. Other items are
// unchanged. Each test runs in one rolled-back transaction.
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn as withSharedTxn,
  OFFICER_T1,
  OFFICER_T2,
  RAIDER_T1,
  seedKill,
  seedPlayer,
  seedSeason
} from './helpers.js';

afterAll(() => pool.end());

const SEASON = 'myth-top-test';
const TOP = 89500;
const TOP_WOW = 295000;
const PLAIN = 89501;
const PLAIN_WOW = 295010;

// Two raiders who both marked both items BiS, with scores, so both are
// candidates on both until something takes one out.
async function withTxn(fn) {
  return withSharedTxn(async (t) => {
    await seedSeason(t.q, SEASON);
    await t.q(
      `insert into public.season_track_steps (season, track, rank, item_level) values
         ($1, 'Myth', 6, 334), ($1, 'Myth', 9, 344)`,
      [SEASON]
    );
    await t.q(
      `insert into public.items (id, wow_item_id, name, slot, drops_myth_top) values
         ($1, $2, 'Seed Top Cowl', 'Head', true), ($3, $4, 'Seed Plain Cowl', 'Head', false)`,
      [TOP, TOP_WOW, PLAIN, PLAIN_WOW]
    );
    const a = await seedPlayer(t.q, { teamId: 1, nameRealm: 'Seedtopa-Illidan' });
    const b = await seedPlayer(t.q, { teamId: 1, nameRealm: 'Seedtopb-Illidan' });
    for (const player of [a, b]) {
      await t.q(
        'insert into public.scoring (player_id, team_id, season, performance_score, attendance_score) values ($1, 1, $2, 100, 100)',
        [player, SEASON]
      );
      for (const item of [TOP, PLAIN]) {
        await t.q(
          "insert into public.item_preferences (team_id, player_id, item_id, status, season) values (1, $1, $2, 'bis', $3)",
          [player, item, SEASON]
        );
      }
    }
    return fn({ ...t, a, b });
  });
}

const suggested = async (asUser, item, track) =>
  (
    await asUser(OFFICER_T1, 'select player_id from public.generate_priority_order(1, $1, $2, $3)', [
      SEASON,
      item,
      track
    ])
  ).rows.map((r) => r.player_id);

const receipt = (q, player, item, mythTop) =>
  q(
    `insert into public.self_received_requests (team_id, player_id, self_item_id, track, myth_top, status)
     values (1, $1, $2, 'Myth', $3, 'approved')`,
    [player, item, mythTop]
  );

const award = (q, player, item, response) =>
  q(
    `insert into public.rclc_loot (team_id, player_id, item_id, track, season, response, awarded_at)
     values (1, $1, $2, 'Myth', $3, $4, '2026-09-01T02:00:00Z')`,
    [player, item, SEASON, response]
  );

// A team button list without Bonus Loot, which then reads as hidden (#1561).
const saveList = (q) =>
  q(
    `insert into public.team_settings (team_id, config)
     values (1, jsonb_build_object('lootResponses', '{"buttons":[{"text":"Upgrade","countsAs":"main"}]}'::jsonb))
     on conflict (team_id) do update set config = public.team_settings.config || excluded.config`
  );

const wear = (q, player, wowItemId, itemLevel) =>
  q(
    `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, wow_item_id, item_level, track)
     values ($1, 1, 'HEAD', $2, $3, 'Myth')`,
    [player, wowItemId, itemLevel]
  );

describe('generate_priority_order on an item that drops at 9/6', () => {
  it('a regular Mythic Mark Received keeps the raider on the Mythic list, off the Heroic one', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await receipt(q, a, TOP, false);
      await receipt(q, b, TOP, true);
      expect(await suggested(asUser, TOP, 'Myth')).toEqual([a]);
      expect(await suggested(asUser, TOP, 'Hero')).toEqual([]);
    });
  });

  it('worn below the 9/6 step keeps the raider on the Mythic list; at it, takes them off', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await wear(q, a, TOP_WOW, 334);
      await wear(q, b, TOP_WOW, 344);
      expect(await suggested(asUser, TOP, 'Myth')).toEqual([a]);
    });
  });

  it('a Mythic bonus roll keeps the raider on the Mythic list, off the Heroic one', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await award(q, a, TOP, 'Bonus Loot');
      expect((await suggested(asUser, TOP, 'Myth')).sort()).toEqual([a, b].sort());
      expect(await suggested(asUser, TOP, 'Hero')).toEqual([b]);
      await saveList(q);
      expect(await suggested(asUser, TOP, 'Hero')).toEqual([b]);
    });
  });

  it('refuses another team and a signed-out caller', async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      const call = 'select * from public.generate_priority_order(1, $1, $2, $3)';
      await expect(asUser(OFFICER_T2, call, [SEASON, TOP, 'Myth'])).rejects.toThrow();
      await expect(asAnon(call, [SEASON, TOP, 'Myth'])).rejects.toThrow();
    });
  });

  it('on any other item, a Mythic copy still takes the raider off both lists', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await receipt(q, a, PLAIN, false);
      expect(await suggested(asUser, PLAIN, 'Myth')).toEqual([b]);
      expect(await suggested(asUser, PLAIN, 'Hero')).toEqual([b]);
    });
  });
});

describe('build_rclc_export on an item that drops at 9/6', () => {
  const exported = async (q, asUser, item, wowId, track, players) => {
    await q(
      `insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
       select 1, $1, $2, $3, n, p from unnest($4::int[]) with ordinality as x(p, n)`,
      [SEASON, item, track, players]
    );
    const res = await asUser(OFFICER_T1, 'select public.build_rclc_export(1, $1, $2) as payload', [SEASON, track]);
    return res.rows[0].payload.priority[String(wowId)]?.[track === 'Myth' ? 'M' : 'H'] ?? [];
  };
  it('a Mythic bonus roll keeps the raider on the Mythic list; a Mythic win takes them off', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await award(q, a, TOP, 'Bonus Loot');
      await award(q, b, TOP, 'Upgrade');
      expect(await exported(q, asUser, TOP, TOP_WOW, 'Myth', [a, b])).toEqual(['Seedtopa-Illidan']);
    });
  });

  it('a Mythic bonus roll takes the raider off the Heroic list', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await award(q, a, TOP, 'Bonus Loot');
      expect(await exported(q, asUser, TOP, TOP_WOW, 'Hero', [a, b])).toEqual(['Seedtopb-Illidan']);
    });
  });

  it('with a button list saved, a Mythic bonus roll still takes the raider off the Heroic list', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await saveList(q);
      await award(q, a, TOP, 'Bonus Loot');
      expect(await exported(q, asUser, TOP, TOP_WOW, 'Hero', [a, b])).toEqual(['Seedtopb-Illidan']);
    });
  });

  it('with no button list, an off-spec Mythic award still takes the raider off the Mythic list (as before)', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await award(q, a, TOP, 'OS');
      expect(await exported(q, asUser, TOP, TOP_WOW, 'Myth', [a, b])).toEqual(['Seedtopb-Illidan']);
    });
  });

  it('on any other item, a Mythic bonus roll still takes the raider off the Mythic list (as before)', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await award(q, a, PLAIN, 'Bonus Loot');
      expect(await exported(q, asUser, PLAIN, PLAIN_WOW, 'Myth', [a, b])).toEqual(['Seedtopb-Illidan']);
    });
  });
});

describe('Mark Received 9/6', () => {
  const submit = (asUser, item, track, mythTop) =>
    asUser(OFFICER_T1, 'select * from public.submit_self_received(1, $1, $2, $3, $4, null, null, $5)', [
      'Seedtopa-Illidan',
      item,
      track,
      'Bonus Roll',
      mythTop
    ]);

  it('saves 9/6 on a Mythic copy of an item that drops at 9/6, beside a regular one', async () => {
    await withTxn(async ({ q, asUser, a }) => {
      await submit(asUser, 'Seed Top Cowl', 'Myth', false);
      await submit(asUser, 'Seed Top Cowl', 'Myth', true);
      const { rows } = await q(
        'select track, myth_top, status from public.self_received_requests where player_id = $1 order by id',
        [a]
      );
      // Not linked to the caller, so an officer reviews both.
      expect(rows).toEqual([
        { track: 'Myth', myth_top: false, status: 'pending' },
        { track: 'Myth', myth_top: true, status: 'pending' }
      ]);
    });
  });

  it("approves the caller's own 9/6 report", async () => {
    await withTxn(async ({ q, asUser }) => {
      // team_members id 3 is RAIDER_T1's row.
      const own = await seedPlayer(q, { memberId: 3, nameRealm: 'Seedtopown-Illidan' });
      await asUser(RAIDER_T1, 'select * from public.submit_self_received(1, $1, $2, $3, $4, null, null, $5)', [
        'Seedtopown-Illidan',
        'Seed Top Cowl',
        'Myth',
        'Bonus Roll',
        true
      ]);
      const { rows } = await q('select myth_top, status from public.self_received_requests where player_id = $1', [
        own
      ]);
      expect(rows).toEqual([{ myth_top: true, status: 'approved' }]);
    });
  });

  it('refuses 9/6 on another item or another track', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(submit(asUser, 'Seed Plain Cowl', 'Myth', true)).rejects.toThrow(/9\/6/);
      await expect(submit(asUser, 'Seed Top Cowl', 'Hero', true)).rejects.toThrow(/9\/6/);
    });
  });
});

describe('the gear sync marks a worn 9/6 copy as 9/6', () => {
  it('a 9/6 copy worn after a regular one adds a 9/6 receipt', async () => {
    await withTxn(async ({ q, a }) => {
      // The trigger reads the current season's steps and wishlist.
      await q(
        `insert into public.season_track_steps (season, track, rank, item_level)
         values (public.current_season(), 'Myth', 9, 344) on conflict do nothing`
      );
      await q(
        `insert into public.item_preferences (team_id, player_id, item_id, status, season)
         values (1, $1, $2, 'bis', public.current_season()) on conflict do nothing`,
        [a, TOP]
      );
      await wear(q, a, TOP_WOW, 334);
      // The sync's upsert writes item_level and track together.
      await q("update public.player_equipped_gear set item_level = 344, track = 'Myth' where player_id = $1", [a]);
      const { rows } = await q(
        "select track, myth_top from public.self_received_requests where player_id = $1 and source = 'Gear sync' order by id",
        [a]
      );
      expect(rows).toEqual([
        { track: 'Myth', myth_top: false },
        { track: 'Myth', myth_top: true }
      ]);
    });
  });
});

// #2098: a bonus roll on a Mythic kill of these bosses is the 9/6 copy. The
// awards above land at 2026-09-01 02:00 UTC, the raid night of 2026-08-31.
describe('a Mythic bonus roll from a Mythic kill is the 9/6 copy', () => {
  const NIGHT = '2026-08-31';
  // The cowl's boss, and a kill of it that night at each difficulty given.
  const killed = async (q, difficulties) => {
    await q("insert into public.item_bosses (item_id, boss) values ($1, 'The Coiled Altar')", [TOP]);
    await q(
      "insert into public.raid_zones (id, wcl_zone_id, name, season, sort_index) values (9801, 99801, 'T', $1, 0)",
      [SEASON]
    );
    await q(
      "insert into public.raid_encounters (id, zone_id, wcl_encounter_id, name, sort_index) values (9802, 9801, 99802, 'The Coiled Altar', 1)"
    );
    for (const [n, difficulty] of difficulties.entries()) {
      await seedKill(q, { encounter: 9802, difficulty, report: `myth-top-${n}`, date: NIGHT });
    }
  };
  // As Phoenix's officer: the classifier answers only callers who see the loot.
  const fromMythicKill = async (asUser, awardedAt) =>
    (
      await asUser(
        OFFICER_T1,
        `select public.from_mythic_kill(l) as m from public.rclc_loot l
          where l.team_id = 1 and l.item_id = $1 and l.awarded_at = $2`,
        [TOP, awardedAt]
      )
    ).rows[0].m;

  it('takes the raider off the Mythic list in Suggest order and the export, whatever the button list', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await killed(q, ['mythic']);
      await award(q, a, TOP, 'Bonus Loot');
      expect(await suggested(asUser, TOP, 'Myth')).toEqual([b]);
      expect(await suggested(asUser, TOP, 'Hero')).toEqual([b]);
      await saveList(q);
      expect(await suggested(asUser, TOP, 'Myth')).toEqual([b]);
      await q(
        `insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
         values (1, $1, $2, 'Myth', 1, $3), (1, $1, $2, 'Myth', 2, $4)`,
        [SEASON, TOP, a, b]
      );
      const res = await asUser(OFFICER_T1, 'select public.build_rclc_export(1, $1, $2) as payload', [SEASON, 'Myth']);
      expect(res.rows[0].payload.priority[String(TOP_WOW)].M).toEqual(['Seedtopb-Illidan']);
    });
  });

  it('stays the regular copy on a night with both a Heroic and a Mythic kill', async () => {
    await withTxn(async ({ q, asUser, a, b }) => {
      await killed(q, ['heroic', 'mythic']);
      await award(q, a, TOP, 'Bonus Loot');
      expect((await suggested(asUser, TOP, 'Myth')).sort()).toEqual([a, b].sort());
      expect(await suggested(asUser, TOP, 'Hero')).toEqual([b]);
    });
  });

  it('counts an award just after midnight toward the night before', async () => {
    await withTxn(async ({ q, asUser, a }) => {
      await killed(q, ['mythic']);
      // 00:30 Eastern on Sept 1, and 07:00 Eastern the same day.
      for (const at of ['2026-09-01T04:30:00Z', '2026-09-01T11:00:00Z']) {
        await q(
          `insert into public.rclc_loot (team_id, player_id, item_id, track, season, response, awarded_at)
           values (1, $1, $2, 'Myth', $3, 'Bonus Loot', $4)`,
          [a, TOP, SEASON, at]
        );
      }
      expect(await fromMythicKill(asUser, '2026-09-01T04:30:00Z')).toBe(true);
      expect(await fromMythicKill(asUser, '2026-09-01T11:00:00Z')).toBe(false);
    });
  });

  it("ignores an alt group's kill", async () => {
    await withTxn(async ({ q, asUser, a }) => {
      await killed(q, []);
      await seedKill(q, { encounter: 9802, difficulty: 'mythic', report: 'myth-top-alt', date: NIGHT, kind: 'alt' });
      await award(q, a, TOP, 'Bonus Loot');
      expect(await fromMythicKill(asUser, '2026-09-01T02:00:00Z')).toBe(false);
    });
  });

  // The classifier as the app calls it: the same award and kill for each caller.
  const classifyAs = (call) =>
    call(`select public.from_mythic_kill(l) as m from public.rclc_loot l where l.team_id = 1 and l.item_id = $1`, [
      TOP
    ]).then((res) => res.rows[0]?.m);

  it('gives everyone who sees the loot the same answer, even without report access', async () => {
    await withTxn(async ({ q, asUser, a }) => {
      await killed(q, ['mythic']);
      await award(q, a, TOP, 'Bonus Loot');
      await q("insert into public.team_rank_permissions (team_id, rank, permission) values (1, 'raider', 'view_loot')");
      const asRaider = (text, params) => asUser(RAIDER_T1, text, params);
      expect(
        (await asRaider('select count(*)::int as n from public.team_raid_kills where team_id = 1')).rows[0].n
      ).toBe(0);
      expect(await classifyAs(asRaider)).toBe(true);
      expect(await classifyAs((text, params) => asUser(OFFICER_T1, text, params))).toBe(true);
    });
  });

  it('gives a caller from another team no positive answer and refuses a signed-out caller', async () => {
    await withTxn(async ({ q, asUser, asAnon, a }) => {
      await killed(q, ['mythic']);
      await award(q, a, TOP, 'Bonus Loot');
      // Team 2 cannot read the award, so it passes the row in by hand.
      const [row] = (await q('select l from public.rclc_loot l where l.team_id = 1 and l.item_id = $1', [TOP])).rows;
      expect(
        (await asUser(OFFICER_T2, 'select public.from_mythic_kill($1::public.rclc_loot) as m', [row.l])).rows[0].m
      ).toBe(false);
      await expect(asAnon('select public.from_mythic_kill($1::public.rclc_loot) as m', [row.l])).rejects.toThrow(
        /permission denied/
      );
    });
  });

  it('answers from the stored award, not a made-up row, and only for a Mythic bonus roll', async () => {
    await withTxn(async ({ q, asUser, a }) => {
      await killed(q, ['mythic']);
      // A bonus roll on the plain cowl that night: never the 9/6 copy.
      await award(q, a, PLAIN, 'Bonus Loot');
      const [row] = (await q('select l from public.rclc_loot l where l.team_id = 1 and l.item_id = $1', [PLAIN])).rows;
      // The same award with the item swapped for the 9/6 one.
      const forged = row.l.replace(`,${PLAIN},`, `,${TOP},`);
      expect(forged).not.toBe(row.l);
      const asOfficer = (v) => asUser(OFFICER_T1, 'select public.from_mythic_kill($1::public.rclc_loot) as m', [v]);
      expect((await asOfficer(forged)).rows[0].m).toBe(false);
      // A Main Spec win on the 9/6 item is not a bonus roll.
      await award(q, a, TOP, 'Main Spec');
      expect(
        (
          await asUser(
            OFFICER_T1,
            'select public.from_mythic_kill(l) as m from public.rclc_loot l where l.team_id = 1 and l.item_id = $1',
            [TOP]
          )
        ).rows[0].m
      ).toBe(false);
    });
  });

  it('refuses Suggest order to a team member without loot access', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(RAIDER_T1, 'select * from public.generate_priority_order(1, $1, $2, $3)', [SEASON, TOP, 'Myth'])
      ).rejects.toThrow(/Not authorized/);
    });
  });
});
