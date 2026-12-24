// #1744: /raider received. The bot runs on the service role and names the
// raider by their Discord account, so the functions decide whose character a
// report is for, which items it can name, and whether it counts at once, by
// the same rules as submit_self_received().
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedPlayer, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const MEMBER = 3; // RAIDER_T1's membership on team 1.
const NAME = 'Discordmark-Illidan';

// A character for RAIDER_T1, a Warlock, in a season of this test's own: a raid
// item, a token with its Warlock and Mage pieces, a dungeon item, a crafted
// one, and an item from another season's raid.
async function fixture(q) {
  const { rows } = await q(
    'select p.discord_id from public.people p join public.team_members tm on tm.person_id = p.id where tm.id = $1',
    [MEMBER]
  );
  await q('update public.players set archived_at = now() where team_member_id = $1', [MEMBER]);
  const playerId = await seedPlayer(q, { memberId: MEMBER, nameRealm: NAME });
  await q(
    `insert into public.classes_specs (class, spec, role) values ('Warlock', 'Demonology', 'Ranged')
     on conflict (class, spec) do nothing`
  );
  await q(
    `update public.players set class_spec_id =
       (select id from public.classes_specs where class = 'Warlock' and spec = 'Demonology') where id = $1`,
    [playerId]
  );
  const season = (await q('select public.current_season() as code')).rows[0].code;
  await q("update public.seasons set expansion = 'Test expansion' where code = $1", [season]);
  await q("insert into public.seasons (code, display_name) values ('TST9', 'Test Season 9')");
  await q(
    `insert into public.raid_zones (wcl_zone_id, name, season)
     values (990001, 'This raid', $1), (990002, 'Other raid', 'TST9')`,
    [season]
  );
  const item = async (name, slot, over = {}) =>
    (
      await q(
        `insert into public.items (name, slot, source, wcl_zone_id, expansion, is_placeholder, drops_myth_top)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [
          name,
          slot,
          over.source ?? 'raid',
          over.zone ?? null,
          over.expansion ?? null,
          !!over.placeholder,
          !!over.mythTop
        ]
      )
    ).rows[0].id;
  const ids = {
    ring: await item("Zz Kel'dar Ring", 'Finger', { zone: 990001, mythTop: true }),
    token: await item('Zz Voidwoven Idol', 'Hands', { zone: 990001 }),
    grips: await item('Zz Voidwrought Grips', 'Hands', { zone: 990001 }),
    gloves: await item('Zz Arcane Gloves', 'Hands', { zone: 990001 }),
    dungeon: await item('Zz Dungeon Cloak', 'Back', { source: 'dungeon' }),
    crafted: await item('Zz Crafted Belt', 'Waist', { source: 'crafted', expansion: 'Test expansion' }),
    old: await item('Zz Old Helm', 'Head', { zone: 990002 }),
    standin: await item('Zz Standin', 'Placeholder', { placeholder: true })
  };
  await q('insert into public.item_seasons (item_id, season) values ($1, $2)', [ids.dungeon, season]);
  await q(
    `insert into public.tier_token_map (token_item_id, class, resolved_item_id, season)
     values ($1, 'Warlock', $2, $4), ($1, 'Mage', $3, $4)`,
    [ids.token, ids.grips, ids.gloves, season]
  );
  const wish = (itemId, status, slot = null) =>
    q(
      `insert into public.item_preferences (team_id, player_id, item_id, status, slot, season)
       values (1, $1, $2, $3, $4, $5)`,
      [playerId, itemId, status, slot, season]
    );
  return { discord: rows[0].discord_id, playerId, ids, wish };
}

const list = async (call, discord, search = null, team = 1) =>
  (await call('select * from public.discord_received_items($1, $2, $3)', [discord, team, search])).rows;
const report = (call, discord, item, over = {}) =>
  call('select * from public.discord_submit_self_received($1, $2, $3, $4, $5, $6, $7, $8)', [
    discord,
    over.team ?? 1,
    item,
    over.track ?? 'Hero',
    over.source ?? 'Great Vault',
    over.note ?? null,
    over.slot ?? null,
    over.mythTop ?? false
  ]);
const saved = async (q, playerId) =>
  (
    await q(
      `select i.name, r.slot, r.track, r.myth_top, r.source, r.note, r.status
       from public.self_received_requests r join public.items i on i.id = r.self_item_id
       where r.player_id = $1 order by r.id`,
      [playerId]
    )
  ).rows;

describe('discord_received_items()', () => {
  it("lists the raider's BiS then sidegrades before typing, never a pass, and nothing on an empty wishlist", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord, ids, wish } = await fixture(q);
      expect(await list(service, discord)).toEqual([]);
      await wish(ids.crafted, 'pass');
      await wish(ids.dungeon, 'ok');
      await wish(ids.ring, 'bis', 'Finger 1');
      await wish(ids.token, 'bis');
      await wish(ids.standin, 'bis', 'Wrist');
      await wish(ids.old, 'bis');
      expect(await list(service, discord)).toEqual([
        { item_name: 'Zz Standin', shown_name: 'Zz Standin', slot: 'Wrist', is_placeholder: true },
        { item_name: 'Zz Voidwoven Idol', shown_name: 'Zz Voidwrought Grips', slot: 'Hands', is_placeholder: false },
        { item_name: "Zz Kel'dar Ring", shown_name: "Zz Kel'dar Ring", slot: 'Finger', is_placeholder: false },
        { item_name: 'Zz Dungeon Cloak', shown_name: 'Zz Dungeon Cloak', slot: 'Back', is_placeholder: false }
      ]);
    });
  });

  it("searches the season's items, without other seasons or other classes' tier", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord } = await fixture(q);
      const names = async (search) => (await list(service, discord, search)).map((r) => r.shown_name);
      expect((await names('zz')).sort()).toEqual([
        'Zz Crafted Belt',
        'Zz Dungeon Cloak',
        "Zz Kel'dar Ring",
        'Zz Voidwrought Grips'
      ]);
      expect(await names('KELDAR ri')).toEqual(["Zz Kel'dar Ring"]);
      // By the token's own name too.
      expect(await names('voidwoven idol')).toEqual(['Zz Voidwrought Grips']);
    });
  });

  it('lists nothing for an unknown account or a team the raider is not on', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord } = await fixture(q);
      expect(await list(service, 'nobody', 'zz')).toEqual([]);
      expect(await list(service, discord, 'zz', 2)).toEqual([]);
    });
  });
});

describe('discord_submit_self_received()', () => {
  it("counts at once for the raider's own character, with the audit row naming them", async () => {
    await withTxn(async ({ q, asRole }) => {
      const { discord, playerId } = await fixture(q);
      const res = await report(asRole('service_role', null), discord, 'zz voidwrought grips');
      expect(res.rows).toEqual([{ item: 'Zz Voidwrought Grips', slot: 'Hands', auto_approved: true }]);
      // Saved as the token, which is what the wishlist and priority lists hold.
      expect(await saved(q, playerId)).toEqual([
        {
          name: 'Zz Voidwoven Idol',
          slot: 'Hands',
          track: 'Hero',
          myth_top: false,
          source: 'Great Vault',
          note: null,
          status: 'approved'
        }
      ]);
      const audit = await q(
        "select actor_id from public.audit_log where action = 'Self-Received Auto-Approved' and target_id = $1",
        [playerId]
      );
      expect(audit.rows).toEqual([{ actor_id: RAIDER_T1 }]);
    });
  });

  it("sends Other, and a note about a raid, to the officers' review and their Discord notice", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord, playerId } = await fixture(q);
      await q(
        `insert into public.team_discord_config (team_id, guild_id) values (1, '800000000000000001')
         on conflict (team_id) do nothing`
      );
      await q(
        `insert into public.team_discord_posts (team_id, kind, channel_id)
         values (1, 'officer_requests', '800000000000000008')
         on conflict (team_id, kind) do update set channel_id = excluded.channel_id`
      );
      await expect(report(service, discord, 'Zz Dungeon Cloak', { source: 'Other' })).rejects.toThrow(
        /Say where the item came from/
      );
      const other = await report(service, discord, 'Zz Dungeon Cloak', { source: 'Other', note: 'traded' });
      const raid = await report(service, discord, 'Zz Crafted Belt', { note: 'from the raid' });
      expect([other.rows[0].auto_approved, raid.rows[0].auto_approved]).toEqual([false, false]);
      expect((await saved(q, playerId)).map((r) => r.status)).toEqual(['pending', 'pending']);
      const queued = await q(
        "select payload from public.discord_post_queue where action = 'selfreceived' and payload->>'player' = $1",
        [NAME]
      );
      expect(queued.rows.map((r) => r.payload.item)).toEqual(['Zz Dungeon Cloak', 'Zz Crafted Belt']);
    });
  });

  it('refuses an item outside the season, a second report, and 9/6 on an item that has none', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord, playerId } = await fixture(q);
      for (const item of ['Zz Old Helm', 'Zz Arcane Gloves', 'Zz Standin', '?', '']) {
        await expect(report(service, discord, item)).rejects.toThrow(/not one of this season's items/);
      }
      await expect(report(service, discord, 'Zz Dungeon Cloak', { track: 'Myth', mythTop: true })).rejects.toThrow(
        /9\/6/
      );
      await report(service, discord, "Zz Kel'dar Ring", { track: 'Myth', mythTop: true });
      await expect(report(service, discord, "Zz Kel'dar Ring", { track: 'Myth', mythTop: true })).rejects.toThrow(
        /already marked received at Mythic 9\/6/
      );
      expect((await saved(q, playerId)).length).toBe(1);
    });
  });

  it('takes a stand-in only in a slot the raider picked it for', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord, playerId, ids, wish } = await fixture(q);
      await wish(ids.standin, 'bis', 'Wrist');
      await expect(report(service, discord, 'Zz Standin', { slot: 'Head' })).rejects.toThrow(/not one of/);
      await report(service, discord, 'Zz Standin', { slot: 'Wrist', source: 'Crafted' });
      expect((await saved(q, playerId)).map((r) => [r.name, r.slot])).toEqual([['Zz Standin', 'Wrist']]);
    });
  });

  it('refuses an unknown account, a team they are not on, and a team with reports off', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { discord } = await fixture(q);
      await expect(report(service, 'nobody', 'Zz Dungeon Cloak')).rejects.toThrow(/No Raid Hub profile/);
      await expect(report(service, discord, 'Zz Dungeon Cloak', { team: 2 })).rejects.toThrow(/No active roster/);
      await q(
        `insert into public.team_settings (team_id, config) values (1, '{"features":{"requests":false}}')
         on conflict (team_id) do update set config = excluded.config`
      );
      await expect(report(service, discord, 'Zz Dungeon Cloak')).rejects.toThrow(/turned off/);
    });
  });
});

describe('who may call them', () => {
  it('no signed-in or signed-out client', async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      for (const sql of [
        "select * from public.discord_submit_self_received('x', 1, 'x', 'Hero', 'M+')",
        "select * from public.discord_received_items('x', 1, null)",
        "select public.discord_character('x', 1)",
        'select * from public.self_received_choices(1)',
        "select * from public.record_self_received(1, 'x', 'x', 'Hero', 'M+', null, null, false, 3, null)"
      ]) {
        await expect(asUser(RAIDER_T1, sql)).rejects.toThrow(/permission denied/);
        await expect(asAnon(sql)).rejects.toThrow(/permission denied/);
      }
    });
  });
});
