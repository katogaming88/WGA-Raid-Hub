// Sim gains in the Sync export (#1991): build_rclc_sim_gains(), added to each
// track by build_rclc_sync_export(). Its numbers are checked against the
// Priority page's own rules, trackGains() in app/src/sims/sims.ts, on a seeded
// team with two weighted setups, an out-of-date sim and a tier token.
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, seedTeam, seedPlayer } from './helpers.js';
import { trackGains } from '../../app/src/sims/sims.ts';
import { asSimSettings, gearLevels } from '../../app/src/sims/simSettings.ts';

afterAll(() => pool.end());

const name = (first) => `${first}${randomUUID().slice(0, 6)}-Stormrage`;
const ITEM = { id: 9190, wow: 919001 }; // a ring
const PIECE = { id: 9191, wow: 919002 }; // the helm the token becomes for spec 1's class
const TOKEN = { id: 9192, wow: 919003 }; // the token

// Another spec, of spec 1's class unless given: the seed has only the one.
const addSpec = async (q, spec, className = null) =>
  (
    await q(
      `insert into public.classes_specs (class, spec)
       values (coalesce($2, (select class from public.classes_specs where id = 1)), $1) returning id, spec`,
      [spec, className]
    )
  ).rows[0];

async function seedSims(q, lootSystem) {
  const team = await seedTeam(q);
  const season = (await q('select public.current_season() as s')).rows[0].s;
  const config = {
    ...(lootSystem ? { lootSystem } : {}),
    simSetups: [
      { id: 'st', name: 'Single target', fightStyle: 'Patchwerk', targets: 1, minutes: 5, weight: 70 },
      { id: 'aoe', name: 'Several targets', fightStyle: 'Patchwerk', targets: 5, minutes: 5, weight: 30 }
    ],
    simStaleDays: 14
  };
  await q('update public.team_settings set config = $2 where team_id = $1', [team.teamId, config]);
  await q(
    `insert into public.items (id, wow_item_id, name, slot, is_placeholder) values
       ($1, $2, 'Sim Test Ring', 'Finger', false),
       ($3, $4, 'Sim Test Helm', 'Head', false),
       ($5, $6, 'Sim Test Token', 'Curio', false)`,
    [ITEM.id, ITEM.wow, PIECE.id, PIECE.wow, TOKEN.id, TOKEN.wow]
  );
  // Spec 1 is every seeded character's; the token becomes the helm for its class.
  await q(
    `insert into public.tier_token_map (token_item_id, class, resolved_item_id, season)
     values ($1, (select class from public.classes_specs where id = 1), $2, $3)`,
    [TOKEN.id, PIECE.id, season]
  );
  const kat = await seedPlayer(q, { teamId: team.teamId, nameRealm: name('Katorri') });
  const old = await seedPlayer(q, { teamId: team.teamId, nameRealm: name('Oldsim') });
  const none = await seedPlayer(q, { teamId: team.teamId, nameRealm: name('Nosim') });

  const sim = async (playerId, targets, daysAgo, results, specId = 1) => {
    const { rows } = await q(
      `insert into public.character_sims
         (team_id, player_id, difficulty, source, report_id, simmed_at, fight_style, target_count, fight_length, class_spec_id)
       values ($1, $2, 'mythic', 'raidbots', 'r' || $3::text, now() - make_interval(days => $4), 'Patchwerk', $3::integer, 300, $5)
       returning id`,
      [team.teamId, playerId, targets, daysAgo, specId]
    );
    for (const [wow, level, pct] of results) {
      await q(
        'insert into public.character_sim_results (sim_id, wow_item_id, item_level, pct_gain) values ($1, $2, $3, $4)',
        [rows[0].id, wow, level, pct]
      );
    }
  };
  // Single target +1.0% fully upgraded (+0.5% as it drops), Several targets
  // +2.0%: the issue's example, +1.3%. The helm, only in Single target, +4.0%.
  await sim(kat, 1, 1, [
    [ITEM.wow, 289, 1.0],
    [ITEM.wow, 276, 0.5],
    [PIECE.wow, 289, 4.0]
  ]);
  await sim(kat, 5, 1, [[ITEM.wow, 289, 2.0]]);
  // Only an out-of-date Single target sim: it still gives the gain, greyed.
  await sim(old, 1, 30, [[ITEM.wow, 289, 3.0]]);
  return { team, season, config, sim, players: { kat, old, none } };
}

const exportOf = async (asUser, s) =>
  (await asUser(s.team.officer.uid, 'select public.build_rclc_sync_export($1, $2) as e', [s.team.teamId, s.season]))
    .rows[0].e;

// What the Priority page shows for each raider and item on the Myth track.
async function pageGains(q, s, onlyRanked) {
  const players = (
    await q(
      `select p.id, p.name_realm, cs.class, cs.spec from public.players p
         join public.classes_specs cs on cs.id = p.class_spec_id where p.team_id = $1`,
      [s.team.teamId]
    )
  ).rows;
  const sims = (
    await q(
      `select s.*, cs.class, cs.spec from public.character_sims s
         join public.classes_specs cs on cs.id = s.class_spec_id where s.team_id = $1 order by s.id`,
      [s.team.teamId]
    )
  ).rows;
  const results = (
    await q('select * from public.character_sim_results where sim_id = any($1) order by id', [sims.map((x) => x.id)])
  ).rows;
  const gearNow = gearLevels(
    (
      await q('select player_id, equipment_slot, item_level from public.player_equipped_gear where team_id = $1', [
        s.team.teamId
      ])
    ).rows
  );
  const teamSims = sims.map((x) => ({
    ...x,
    simmed_at: x.simmed_at.toISOString(),
    spec: x.spec,
    className: x.class,
    gear_now: gearNow.get(x.player_id) ?? null,
    character_sim_results: results
      .filter((r) => r.sim_id === x.id)
      .map((r) => ({ ...r, pct_gain: Number(r.pct_gain), dps_gain: null }))
  }));
  const byId = new Map(players.map((p) => [p.id, p]));
  const specOneClass = (await q('select class from public.classes_specs where id = 1')).rows[0].class;
  const wowOf = { [ITEM.id]: ITEM.wow, [PIECE.id]: PIECE.wow, [TOKEN.id]: TOKEN.wow };
  const gainOf = trackGains(
    teamSims,
    asSimSettings(s.config),
    (id) => ({ className: byId.get(id).class, spec: byId.get(id).spec }),
    (id, itemId) => (itemId === TOKEN.id && byId.get(id).class === specOneClass ? PIECE.wow : wowOf[itemId])
  );
  const gains = {};
  const outOfDate = new Set();
  const otherSpecs = {};
  const otherStale = {};
  for (const p of players) {
    for (const item of [ITEM, PIECE, TOKEN]) {
      if (onlyRanked && !onlyRanked.some(([pid, iid]) => pid === p.id && iid === item.id)) continue;
      const g = gainOf(p.id, item.id, 'Myth');
      for (const o of g.others) {
        const names = (otherSpecs[item.wow] = otherSpecs[item.wow] || {});
        names[p.name_realm] = { ...names[p.name_realm], [o.spec]: o.pct };
        if (o.stale) otherStale[p.name_realm] = (otherStale[p.name_realm] || new Set()).add(o.spec);
      }
      if (!g.sim || g.pct === null) continue;
      gains[item.wow] = { ...gains[item.wow], [p.name_realm]: g.pct };
      if (g.stale) outOfDate.add(p.name_realm);
    }
  }
  return {
    gains,
    outOfDate: [...outOfDate].sort(),
    otherSpecs,
    otherSpecsOutOfDate: Object.fromEntries(Object.entries(otherStale).map(([n, specs]) => [n, [...specs].sort()]))
  };
}

describe('build_rclc_sim_gains', () => {
  it('on Council with sims, gives every raider with a sim the same gain as the Priority page', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, 'sims');
      const e = await exportOf(asUser, s);
      const katName = (await q('select name_realm from public.players where id = $1', [s.players.kat])).rows[0]
        .name_realm;

      const myth = e.tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, null));
      // The issue's example, the token as the helm it becomes, and the
      // out-of-date raider greyed; the raider with no sim carries nothing.
      expect(myth.gains[ITEM.wow][katName]).toBe(1.3);
      expect(myth.gains[TOKEN.wow][katName]).toBe(2.8);
      expect(myth.outOfDate).toHaveLength(1);
      expect(Object.keys(myth.gains[ITEM.wow])).toHaveLength(2);
      // No Heroic sims.
      expect(e.tracks.Hero.sims).toEqual({ gains: {}, outOfDate: [], otherSpecs: {}, otherSpecsOutOfDate: {} });
      expect(e.formatVersion).toBe(1);
    });
  });

  it('matches the page on the gear-rise rule and a QE Live sim standing in for every setup (fresh-agent review)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, 'sims');
      // Katorri's sims were run at 280; her gear is 284 now, past the default rise of 3.
      await q('update public.character_sims set gear_item_level = 280 where player_id = $1', [s.players.kat]);
      await q(
        `insert into public.player_equipped_gear (player_id, team_id, equipment_slot, item_level) values
           ($1, $2, 'HEAD', 284), ($1, $2, 'CHEST', 284), ($1, $2, 'SHIRT', 1)`,
        [s.players.kat, s.team.teamId]
      );
      // A QE Live sim, no setup of its own: it fills both setups at full weight.
      const { rows } = await q(
        `insert into public.character_sims
           (team_id, player_id, difficulty, source, report_id, simmed_at, class_spec_id)
         values ($1, $2, 'mythic', 'qe_live', 'qe1', now() - interval '1 day', 1) returning id`,
        [s.team.teamId, s.players.none]
      );
      await q(
        `insert into public.character_sim_results (sim_id, wow_item_id, item_level, pct_gain) values
           ($1, $2, 289, 2.5), ($1, $2, 276, 1.5)`,
        [rows[0].id, ITEM.wow]
      );
      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, null));
      expect(myth.outOfDate).toHaveLength(2);
      expect(Object.values(myth.gains[ITEM.wow])).toContain(2.5);
    });
  });

  it('sends every other spec’s gains apart, by the page’s rules, and leaves the roster spec’s alone (#2288)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, 'sims');
      const before = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(before.otherSpecs).toEqual({});
      const specs = [await addSpec(q, 'Test Spec A'), await addSpec(q, 'Test Spec B')];
      const foreign = await addSpec(q, 'Test Spec C', 'Test Class');
      const nameOf = async (id) =>
        (await q('select name_realm from public.players where id = $1', [id])).rows[0].name_realm;
      const [kat, none] = [await nameOf(s.players.kat), await nameOf(s.players.none)];
      // Katorri's other spec: both setups, one out of date, so only the fresh one counts.
      await s.sim(
        s.players.kat,
        1,
        1,
        [
          [ITEM.wow, 289, 5.0],
          [PIECE.wow, 289, 1.0]
        ],
        specs[0].id
      );
      await s.sim(s.players.kat, 5, 40, [[ITEM.wow, 289, 9.0]], specs[0].id);
      // A third spec with only an old sim: out of date, though her others are fresh.
      await s.sim(s.players.kat, 1, 40, [[ITEM.wow, 289, 3.0]], specs[1].id);
      // A raider whose only sim is another spec's, out of date.
      await s.sim(s.players.none, 1, 40, [[ITEM.wow, 289, 2.0]], specs[1].id);

      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, null));
      expect([myth.gains, myth.outOfDate]).toEqual([before.gains, before.outOfDate]);
      expect(myth.otherSpecs[ITEM.wow]).toEqual({
        [kat]: { [specs[0].spec]: 3.5, [specs[1].spec]: 2.1 },
        [none]: { [specs[1].spec]: 1.4 }
      });
      expect(myth.otherSpecs[TOKEN.wow][kat]).toEqual({ [specs[0].spec]: 0.7 });
      expect(myth.otherSpecsOutOfDate).toEqual({ [kat]: [specs[1].spec], [none]: [specs[1].spec] });

      // Another class's sim, left over from a character that changed, is not sent.
      await s.sim(s.players.old, 1, 1, [[ITEM.wow, 289, 8.0]], foreign.id);
      expect((await exportOf(asUser, s)).tracks.Myth.sims).toEqual(myth);
    });
  });

  it('on the Priority system, sends another spec’s gain only for a raider ranked on the item (#2288)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, null);
      const other = (await addSpec(q, 'Test Spec A')).id;
      for (const id of [s.players.none, s.players.old]) await s.sim(id, 1, 1, [[ITEM.wow, 289, 2.0]], other);
      await q(
        `insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
         values ($1, $2, $3, 'Myth', 1, $4)`,
        [s.team.teamId, s.season, ITEM.id, s.players.none]
      );
      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, [[s.players.none, ITEM.id]]));
      expect(Object.keys(myth.otherSpecs[ITEM.wow])).toHaveLength(1);
      expect(myth.gains).toEqual({});
    });
  });

  it('on the Priority system, also gives a raider the gains of items they marked Sidegrade (#2289)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, null);
      const { kat, old, none } = s.players;
      await s.sim(none, 1, 1, [[ITEM.wow, 289, 2.0]], (await addSpec(q, 'Test Spec A')).id);
      const mark = (playerId, item, status, season = s.season, slot = null) =>
        q(
          `insert into public.item_preferences (team_id, player_id, item_id, season, status, slot)
           values ($1, $2, $3, $4, $5, $6)`,
          [s.team.teamId, playerId, item.id, season, status, slot]
        );
      await q(
        `insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
         values ($1, $2, $3, 'Myth', 1, $4)`,
        [s.team.teamId, s.season, ITEM.id, kat]
      );
      const ranked = [[kat, ITEM.id]];
      const before = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(before).toEqual(await pageGains(q, s, ranked));

      // None of these is a Sidegrade mark this season: nothing more is sent.
      await mark(kat, PIECE, 'bis');
      // BiS in one ring slot and Sidegrade in the other is BiS.
      await mark(none, ITEM, 'bis', s.season, 'Finger 1');
      await mark(none, ITEM, 'ok', s.season, 'Finger 2');
      await mark(old, ITEM, 'pass');
      await q("insert into public.seasons (code, display_name) values ('ZZ-T1', 'Sim Test Season')");
      await mark(kat, TOKEN, 'ok', 'ZZ-T1');
      expect((await exportOf(asUser, s)).tracks.Myth.sims).toEqual(before);

      // A tier token, an out-of-date sim, and a sim for another spec only.
      await q('delete from public.item_preferences where player_id = any($1)', [[kat, old, none]]);
      await mark(kat, TOKEN, 'ok');
      await mark(old, ITEM, 'ok');
      await mark(none, ITEM, 'ok');
      const after = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(after).toEqual(await pageGains(q, s, [...ranked, [kat, TOKEN.id], [old, ITEM.id], [none, ITEM.id]]));
      expect(Object.values(after.gains[TOKEN.wow])).toEqual([2.8]);
      expect(Object.keys(after.gains[ITEM.wow])).toHaveLength(2);
      expect(after.outOfDate).toHaveLength(1);
      expect(Object.keys(after.otherSpecs[ITEM.wow])).toHaveLength(1);
    });
  });

  it('drops out-of-date sims for a team that hides them', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, 'sims');
      s.config = { ...s.config, simStaleThen: 'hide' };
      await q('update public.team_settings set config = $2 where team_id = $1', [s.team.teamId, s.config]);
      const other = await addSpec(q, 'Test Spec A');
      await s.sim(s.players.kat, 1, 40, [[ITEM.wow, 289, 3.0]], other.id);
      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, null));
      expect([myth.otherSpecs, myth.otherSpecsOutOfDate]).toEqual([{}, {}]);
      expect(myth.outOfDate).toEqual([]);
      expect(Object.keys(myth.gains[ITEM.wow])).toHaveLength(1);
    });
  });

  it('on the Priority system, gives only raiders ranked on the item', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, null);
      const ranked = [
        [s.players.kat, ITEM.id],
        [s.players.none, ITEM.id]
      ];
      for (const [i, [playerId, itemId]] of ranked.entries()) {
        await q(
          `insert into public.priority_order (team_id, season, item_id, track, rank, player_id)
           values ($1, $2, $3, 'Myth', $4, $5)`,
          [s.team.teamId, s.season, itemId, i + 1, playerId]
        );
      }
      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, ranked));
      expect(Object.keys(myth.gains)).toEqual([String(ITEM.wow)]);
    });
  });

  it('carries no sims on Loot council or Wishlist', async () => {
    for (const system of ['council', 'wishlist']) {
      await withTxn(async ({ q, asUser }) => {
        const s = await seedSims(q, system);
        const e = await exportOf(asUser, s);
        expect(e.tracks.Myth.sims).toBeUndefined();
        expect(e.tracks.Hero.sims).toBeUndefined();
      });
    }
  });

  it('reads a day count saved as 40.0 the way the Priority page does (CodeRabbit on PR #2284)', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await seedSims(q, 'sims');
      await q(`update public.team_settings set config = config || '{"simStaleDays": 40.0}'::jsonb where team_id = $1`, [
        s.team.teamId
      ]);
      s.config = (
        await q('select config from public.team_settings where team_id = $1', [s.team.teamId])
      ).rows[0].config;
      const myth = (await exportOf(asUser, s)).tracks.Myth.sims;
      expect(myth).toEqual(await pageGains(q, s, null));
      // The 30-day-old sim is now up to date.
      expect(myth.outOfDate).toEqual([]);
    });
  });

  it('lets the team officer call it, and refuses a raider, another team and a signed-out visitor', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const s = await seedSims(q, 'sims');
      const other = await seedTeam(q);
      const call = "select public.build_rclc_sim_gains($1, $2, 'Myth') as g";
      const args = [s.team.teamId, s.season];
      expect((await asUser(s.team.officer.uid, call, args)).rows[0].g.sims).toBeDefined();
      for (const uid of [s.team.raider.uid, other.officer.uid]) {
        await expect(asUser(uid, call, args)).rejects.toThrow(/Not authorized/);
      }
      await expect(asAnon(call, args)).rejects.toThrow(/permission denied/);
    });
  });
});
