// #1744: /raider received. The bot runs on the service role and names the
// raider by their Discord account, so the functions decide whose character a
// report is for, which items it can name, and whether it counts at once, by
// the same rules as submit_self_received().
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, seedPlayer, seedTeam, RAIDER_T1 } from './helpers.js';

afterAll(() => pool.end());

const NAME = 'Discordmark-Illidan';

// A team of the test's own whose raider has one character, a Warlock, and in
// the live season: a raid item, a token with its Warlock and Mage pieces, a
// dungeon item, a crafted one, and an item from another season's raid.
async function fixture(q) {
  const { teamId, raider } = await seedTeam(q);
  const playerId = await seedPlayer(q, { memberId: raider.memberId, nameRealm: NAME });
  await q(
    `insert into public.classes_specs (class, spec, role) values ('Warlock', 'Demonology', 'Ranged')
     on conflict (class, spec) do nothing`
  );
  await q(
    `update public.players set class_spec_id =
       (select id from public.classes_specs where class = 'Warlock' and spec = 'Demonology') where id = $1`,
    [playerId]
  );
  const { code: season, expansion } = (
    await q('select code, expansion from public.seasons where code = public.current_season()')
  ).rows[0];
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
    crafted: await item('Zz Crafted Belt', 'Waist', { source: 'crafted', expansion }),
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
       values ($1, $2, $3, $4, $5, $6)`,
      [teamId, playerId, itemId, status, slot, season]
    );
  return { teamId, raider, discord: raider.discordId, playerId, ids, wish };
}

const list = async (call, { discord, teamId }, search = null) =>
  (await call('select * from public.discord_received_items($1, $2, $3)', [discord, teamId, search])).rows;
const report = (call, { discord, teamId }, item, over = {}) =>
  call('select * from public.discord_submit_self_received($1, $2, $3, $4, $5, $6, $7, $8)', [
    discord,
    teamId,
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
      const own = await fixture(q);
      const { ids, wish } = own;
      expect(await list(service, own)).toEqual([]);
      await wish(ids.crafted, 'pass');
      await wish(ids.dungeon, 'ok');
      await wish(ids.ring, 'bis', 'Finger 1');
      await wish(ids.token, 'bis');
      await wish(ids.standin, 'bis', 'Wrist');
      await wish(ids.old, 'bis');
      expect(await list(service, own)).toEqual([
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
      const own = await fixture(q);
      const names = async (search) => (await list(service, own, search)).map((r) => r.shown_name);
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
      const own = await fixture(q);
      expect(await list(service, { ...own, discord: 'nobody' }, 'zz')).toEqual([]);
      expect(await list(service, { ...own, teamId: 2 }, 'zz')).toEqual([]);
    });
  });
});

describe('discord_submit_self_received()', () => {
  it("counts at once for the raider's own character, with the audit row naming them", async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      const { playerId } = own;
      const res = await report(asRole('service_role', null), own, 'zz voidwrought grips');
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
      expect(audit.rows).toEqual([{ actor_id: own.raider.uid }]);
    });
  });

  it("sends Other, and a note about a raid, to the officers' review and their Discord notice", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      const { playerId } = own;
      await q("insert into public.team_discord_config (team_id, guild_id) values ($1, '800000000000000001')", [
        own.teamId
      ]);
      await q(
        "insert into public.team_discord_posts (team_id, kind, channel_id) values ($1, 'officer_requests', '800000000000000008')",
        [own.teamId]
      );
      await expect(report(service, own, 'Zz Dungeon Cloak', { source: 'Other' })).rejects.toThrow(
        /Say where the item came from/
      );
      const other = await report(service, own, 'Zz Dungeon Cloak', { source: 'Other', note: 'traded' });
      const raid = await report(service, own, 'Zz Crafted Belt', { note: 'from the raid' });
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
      const own = await fixture(q);
      const { playerId } = own;
      for (const item of ['Zz Old Helm', 'Zz Arcane Gloves', 'Zz Standin', '?', '']) {
        await expect(report(service, own, item)).rejects.toThrow(/not one of this season's items/);
      }
      await expect(report(service, own, 'Zz Dungeon Cloak', { track: 'Myth', mythTop: true })).rejects.toThrow(/9\/6/);
      await report(service, own, "Zz Kel'dar Ring", { track: 'Myth', mythTop: true });
      await expect(report(service, own, "Zz Kel'dar Ring", { track: 'Myth', mythTop: true })).rejects.toThrow(
        /already marked received at Mythic 9\/6/
      );
      expect((await saved(q, playerId)).length).toBe(1);
    });
  });

  it('takes a stand-in only in a slot the raider picked it for', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      const { playerId, ids, wish } = own;
      await wish(ids.standin, 'bis', 'Wrist');
      await expect(report(service, own, 'Zz Standin', { slot: 'Head' })).rejects.toThrow(/not one of/);
      await report(service, own, 'Zz Standin', { slot: 'Wrist', source: 'Crafted' });
      expect((await saved(q, playerId)).map((r) => [r.name, r.slot])).toEqual([['Zz Standin', 'Wrist']]);
    });
  });

  it('names the person in the audit row when they have never signed in to the site', async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      const { playerId } = own;
      const person = await q('update public.people set auth_user_id = null where discord_id = $1 returning id', [
        own.discord
      ]);
      const res = await report(asRole('service_role', null), own, 'Zz Dungeon Cloak');
      expect(res.rows[0].auto_approved).toBe(true);
      const audit = await q(
        "select actor_id, detail->'person_id' as person from public.audit_log where action = 'Self-Received Auto-Approved' and target_id = $1",
        [playerId]
      );
      expect(audit.rows).toEqual([{ actor_id: null, person: person.rows[0].id }]);
    });
  });

  it('refuses someone with two characters on the team, saving nothing', async () => {
    await withTxn(async ({ q, asRole }) => {
      const own = await fixture(q);
      const { playerId } = own;
      await seedPlayer(q, { memberId: own.raider.memberId, nameRealm: 'Discordmarktwo-Illidan' });
      await expect(report(asRole('service_role', null), own, 'Zz Dungeon Cloak')).rejects.toThrow(
        /more than one character/
      );
      expect(await saved(q, playerId)).toEqual([]);
    });
  });

  it('refuses an unknown account, a team they are not on, and a team with reports off', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const own = await fixture(q);
      await expect(report(service, { ...own, discord: 'nobody' }, 'Zz Dungeon Cloak')).rejects.toThrow(
        /No Raid Hub profile/
      );
      await expect(report(service, { ...own, teamId: 2 }, 'Zz Dungeon Cloak')).rejects.toThrow(/No active roster/);
      await q(`update public.team_settings set config = '{"features":{"requests":false}}' where team_id = $1`, [
        own.teamId
      ]);
      await expect(report(service, own, 'Zz Dungeon Cloak')).rejects.toThrow(/turned off/);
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
