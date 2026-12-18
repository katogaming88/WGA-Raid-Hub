// RLS and lifecycle assertions for the BoE tracker backend (#745, reshaped
// guild-wide in #766): boe_items / boe_listings / boe_managers. No public
// read; an ungranted officer reads their own team; a raider reads their own
// rows via is_own_player(); a boe_managers grantee reads and mutates every
// team, because BoEs are guild property. Every lifecycle mutation is gated on
// that grant (or site admin), never on plain officer role, except the settle
// pair (#888): boe_mark_paid and the paid-to-sold edge of boe_revert admit a
// team officer or leader for the row's own team via can_settle_boe(). The split formula
// tests encode the guild policy pinned in the #745 comment (floor 20000,
// pivot 100000, gross sale) as amended by #861: the game's 5% auction house
// fee comes off the top and the finder is capped at the net. A sale to a
// guild member (#1593) is recorded at the auction house price; the buyer pays
// the site's rate of it rounded down to the thousand, no fee is taken, and
// the cut is figured on the auction house price. Uses the shared
// withTxn from helpers.js, since these tests mix privileged setup with
// impersonated RPC calls and expected raises.
import { describe, it, expect, afterAll } from 'vitest';
import {
  pool,
  withTxn,
  insertDiscordUser,
  grantGuild,
  OFFICER_T1,
  TEAM_LEADER_T1,
  RAIDER_T1,
  SITE_ADMIN,
  OFFICER_T2,
  GUILD_OFFICER,
  RLS_DENIED,
  seedPlayer,
  seedTeam
} from './helpers.js';

// Seed player 1 (Seedraider-Illidan, team 1) ships unlinked (supabase/seed.sql)
// and stays that way: a case that needs RAIDER_T1 to own a find mints a
// player linked to team_members 3 and a find for it (#1123).
const RAIDER_T1_MEMBER = 3;

// Seeded BoE fixtures (supabase/seed.sql): boe_items 1 = found, player 1,
// team 1; boe_items 2 = sold, unresolved finder, team 1, split 150000 ->
// 30000 / 112500 with a 7500 fee (#861); boe_listings 1 hangs off item 2; boe_managers grants
// discord-officer-1 (OFFICER_T1) and discord-boe-manager (BOE_MANAGER, the
// persona, #1065). The team-1 leader stays ungranted on
// purpose. No team-2 BoE rows are seeded: the cross-team fixtures below are
// created inside the test transaction so no other suite's counts move.
const addTeam2Item = (q) =>
  q(
    "insert into public.boe_items (team_id, item_name, finder_name) values (2, 'Hellfire Find', 'Nobody-Illidan') returning id"
  ).then((res) => res.rows[0].id);

// A plain raider on team 1 with no officer role anywhere and no guild officer
// grant, so a boe_managers grant is the only authority they hold (#766).
const RAIDER_DISCORD = 'discord-raider-1';
const grantRaider = (q) => grantGuild(q, RAIDER_DISCORD, 'boe_manager');

describe('no public read; officer reads are team-scoped unless granted', () => {
  it('anon sees no rows in any of the three tables', async () => {
    await withTxn(async ({ asAnon }) => {
      expect((await asAnon('select id from public.boe_items')).rows.length).toBe(0);
      expect((await asAnon('select id from public.boe_listings')).rows.length).toBe(0);
      expect((await asAnon("select id from public.guild_grants where grant_type = 'boe_manager'")).rows.length).toBe(0);
    });
  });

  // A guild officer is an Admin (#1645), and the guild grid gives Admins
  // record_boe (#1647): every find in their guild, any team.
  it('a guild officer reads every find in their own guild, and none in another', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2Item(q);
      const guild = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const team = (
        await q("insert into public.teams (name, guild_id) values ('Other Team', $1) returning id", [guild])
      ).rows[0].id;
      const other = (
        await q("insert into public.boe_items (team_id, item_name) values ($1, 'Other Find') returning id", [team])
      ).rows[0].id;
      await q('insert into public.boe_listings (team_id, boe_item_id, price) values ($1, $2, 1)', [team, other]);

      const items = await asUser(GUILD_OFFICER, 'select id from public.boe_items order by id');
      expect(items.rows.map((r) => r.id)).toEqual([1, 2, id]);
      const listings = await asUser(GUILD_OFFICER, 'select id from public.boe_listings order by id');
      expect(listings.rows.map((r) => r.id)).toEqual([1]);
    });
  });

  it('an ungranted team 2 officer sees no team 1 rows', async () => {
    await withTxn(async ({ asUser }) => {
      expect((await asUser(OFFICER_T2, 'select id from public.boe_items')).rows.length).toBe(0);
      expect((await asUser(OFFICER_T2, 'select id from public.boe_listings')).rows.length).toBe(0);
    });
  });

  // The read half of the guild-wide grant (#766). Without is_boe_manager() on
  // the read policies a manager could mutate rows they cannot see.
  it('a manager reads a team they hold no role on', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2Item(q);
      const seen = await asUser(OFFICER_T1, 'select id from public.boe_items where team_id = 2');
      expect(seen.rows.map((r) => r.id)).toEqual([id]);
    });
  });

  it('a manager with no officer role anywhere reads every team', async () => {
    await withTxn(async ({ q, asUser }) => {
      await addTeam2Item(q);
      await grantRaider(q);
      const seen = await asUser(RAIDER_T1, 'select team_id from public.boe_items order by team_id');
      expect(seen.rows.map((r) => r.team_id)).toEqual([1, 1, 2]);
    });
  });

  // boe_listings carries the same OR and needs its own assertion: dropping it
  // there alone left the whole suite green, since every other listings test
  // reads team 1 as an officer of team 1.
  it('a manager reads another team listings, not just its items', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2Item(q);
      await q('insert into public.boe_listings (team_id, boe_item_id, price) values (2, $1, 250000)', [id]);
      await grantRaider(q);
      const seen = await asUser(RAIDER_T1, 'select team_id from public.boe_listings order by team_id');
      expect(seen.rows.map((r) => r.team_id)).toEqual([1, 2]);
    });
  });

  it('the team officer, team leader, and site admin see the team rows', async () => {
    await withTxn(async ({ asUser }) => {
      expect((await asUser(OFFICER_T1, 'select id from public.boe_items')).rows.length).toBe(2);
      expect((await asUser(OFFICER_T1, 'select id from public.boe_listings')).rows.length).toBe(1);
      expect((await asUser(TEAM_LEADER_T1, 'select id from public.boe_items')).rows.length).toBe(2);
      expect((await asUser(SITE_ADMIN, 'select id from public.boe_items')).rows.length).toBe(2);
      expect((await asUser(SITE_ADMIN, 'select id from public.boe_listings')).rows.length).toBe(1);
    });
  });

  it('an unlinked raider sees nothing; a linked raider sees only their own rows', async () => {
    await withTxn(async ({ q, asUser }) => {
      expect((await asUser(RAIDER_T1, 'select id from public.boe_items')).rows.length).toBe(0);
      const pid = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
      const own = await q(
        "insert into public.boe_items (team_id, player_id, item_name, finder_name) values (1, $1, 'Own Find', 'Own-Illidan') returning id",
        [pid]
      );
      const res = await asUser(RAIDER_T1, 'select id from public.boe_items');
      expect(res.rows.map((r) => r.id)).toEqual([own.rows[0].id]);
    });
  });
});

describe('direct INSERT has no path on the data tables', () => {
  // The shared write-policies suite covers the officer role; site admin and
  // the granted manager are the sharper cases, since both hold every other
  // write. #745: a found BoE arrives only through submit_boe_found().
  const ITEM_INSERT = "insert into public.boe_items (team_id, item_name, finder_name) values (1, 'X', 'Y-Illidan')";
  const LISTING_INSERT = 'insert into public.boe_listings (team_id, boe_item_id, price) values (1, 1, 100000)';

  it('site admin cannot insert into boe_items or boe_listings', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(SITE_ADMIN, ITEM_INSERT)).rejects.toMatchObject({ code: RLS_DENIED });
      await expect(asUser(SITE_ADMIN, LISTING_INSERT)).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });

  it('the granted BoE manager cannot insert directly either', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, ITEM_INSERT)).rejects.toMatchObject({ code: RLS_DENIED });
      await expect(asUser(OFFICER_T1, LISTING_INSERT)).rejects.toMatchObject({ code: RLS_DENIED });
    });
  });
});

describe('submit_boe_found', () => {
  const submit = (args) => `select public.submit_boe_found(${args}) as id`;

  // Since #875 only a catalog BoE links; the seed staff is a boss drop, so its
  // resolution is null even on an exact name. The belt test below is the link.
  it('anon submit with a rostered name resolves the player, and a boss drop stays unlinked', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const res = await asAnon(
        submit("1, 'Seedraider-Illidan', 'Seed Test Staff', 'Hero', 'from trash', false, '2/6'")
      );
      const id = res.rows[0].id;
      const row = (
        await q(
          'select team_id, player_id, finder_name, item_id, item_name, track, note, status from public.boe_items where id = $1',
          [id]
        )
      ).rows[0];
      expect(row).toMatchObject({
        team_id: 1,
        player_id: 1,
        finder_name: 'Seedraider-Illidan',
        item_id: null,
        item_name: 'Seed Test Staff',
        track: 'Hero',
        note: 'from trash',
        status: 'found'
      });
    });
  });

  it('a catalog BoE links case-insensitively and is stored with the catalog spelling', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const res = await asAnon(submit("1, 'Seedraider-Illidan', '  seed test boe belt ', 'Hero', null, false, '3/6'"));
      const row = (await q('select item_id, item_name from public.boe_items where id = $1', [res.rows[0].id])).rows[0];
      expect(row).toEqual({ item_id: 3, item_name: 'Seed Test BoE Belt' });
    });
  });

  it('an unrostered name keeps the raw finder_name with a null player_id', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const res = await asAnon(submit("1, 'Stranger-Proudmoore', 'Unknown Green Blade', 'Hero', null, false, '2/6'"));
      const row = (
        await q('select player_id, finder_name, item_id, status from public.boe_items where id = $1', [res.rows[0].id])
      ).rows[0];
      expect(row).toMatchObject({
        player_id: null,
        finder_name: 'Stranger-Proudmoore',
        item_id: null,
        status: 'found'
      });
    });
  });

  it('a logged-in raider can submit too', async () => {
    await withTxn(async ({ asUser }) => {
      const res = await asUser(
        RAIDER_T1,
        submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Champion', null, false, '1/6'")
      );
      expect(res.rows[0].id).toBeGreaterThan(0);
    });
  });

  it('an empty item name is rejected', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(asAnon(submit("1, 'Seedraider-Illidan', '  ', null, null"))).rejects.toThrow(
        /Item name is required/
      );
    });
  });

  it('an empty character name is rejected', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(asAnon(submit("1, '', 'Some BoE Cloak', null, null"))).rejects.toThrow(/Character name is required/);
    });
  });

  it('an unknown track is rejected', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Mythic', null"))).rejects.toThrow(
        /Unknown track/
      );
    });
  });

  // The season is the current tier (#937): current_season(), since the
  // season is app-wide (#1189) and a team names none (#938). The minted
  // team's empty config is the case #922 found stamping null.
  it('the submit stamps the current tier', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const { teamId } = await seedTeam(q);
      const res = await asAnon(
        submit(`${teamId}, 'Snapshot-Illidan', 'Season Snapshot Blade', 'Myth', null, false, '6/6'`)
      );
      const row = (await q('select season from public.boe_items where id = $1', [res.rows[0].id])).rows[0];
      const tier = (await q('select public.current_season() as code')).rows[0].code;
      expect(tier).toMatch(/^MID\d$/);
      expect(row.season).toBe(tier);
    });
  });

  // The upgrade rank (#865): required with the track, six values, spaces
  // stripped. The form checks all of this first; the RPC catches a stale client.
  it('stores the upgrade rank with its spaces stripped', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const res = await asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Hero', null, false, ' 2 / 6 '"));
      const row = (await q('select upgrade_rank from public.boe_items where id = $1', [res.rows[0].id])).rows[0];
      expect(row.upgrade_rank).toBe('2/6');
    });
  });

  it('a missing track is rejected', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(
        asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', null, null, false, '2/6'"))
      ).rejects.toThrow(/Track is required/);
    });
  });

  it('a missing rank is rejected, whether null or left off', async () => {
    await withTxn(async ({ asAnon }) => {
      await expect(
        asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Hero', null, false, null"))
      ).rejects.toThrow(/Upgrade rank is required/);
      await expect(asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Hero', null"))).rejects.toThrow(
        /Upgrade rank is required/
      );
    });
  });

  it('a rank outside 1/6 to 6/6 is rejected', async () => {
    await withTxn(async ({ asAnon }) => {
      for (const bad of ["'7/6'", "'abc'", "'2/'"]) {
        await expect(
          asAnon(submit("1, 'Seedraider-Illidan', 'Some BoE Cloak', 'Hero', null, false, " + bad))
        ).rejects.toThrow(new RegExp('one of 1/6 to 6/6'));
      }
    });
  });
});

// #888 carves the settle pair out of this gate for a team's own officers (the
// block after this one); everything else stays manager-or-admin, so the
// ungranted leader is still refused listing, sale, retire and a sold-row revert.
describe('the manager gate on the lifecycle RPCs', () => {
  const MANAGER_ONLY_CALLS = [
    'select public.boe_record_listing(1, 100000)',
    'select public.boe_record_sale(1, 100000)',
    'select public.boe_retire(1)',
    'select public.boe_revert(2)'
  ];

  it('the ungranted team leader is denied on listing, sale, retire and a sold-row revert', async () => {
    await withTxn(async ({ asUser }) => {
      for (const sql of MANAGER_ONLY_CALLS) {
        await expect(asUser(TEAM_LEADER_T1, sql)).rejects.toThrow(/Not authorized/);
      }
    });
  });

  it('an other-team officer is denied on a team 1 row', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T2, 'select public.boe_record_listing(1, 100000)')).rejects.toThrow(/Not authorized/);
    });
  });

  // #766 inverts the old per-team assertions. BoEs are guild property, so the
  // grant is the whole authority: it reaches every team, and it does not need
  // an officer role underneath it.
  it('a grant reaches a team the holder has no role on', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2Item(q);
      await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 100000)', [id]);
      expect((await q('select status from public.boe_items where id = $1', [id])).rows[0].status).toBe('listed');
    });
  });

  it('a grant held by someone with no officer role anywhere still passes', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_record_listing(1, 100000)');
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('listed');
    });
  });

  it('a grant to a Discord id nobody has signed in with authorizes nobody', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantGuild(q, 'discord-never-signed-in', 'boe_manager');
      await expect(asUser(RAIDER_T1, 'select public.boe_record_listing(1, 100000)')).rejects.toThrow(/Not authorized/);
    });
  });

  // The dead-grant trap: a grant made before the holder's first sign-in
  // resolves to null and only link_auth_user_to_member() can revive it.
  it('a grant made before first sign-in activates on that first sign-in', async () => {
    await withTxn(async ({ q, asUser }) => {
      const uid = '00000000-0000-0000-0000-0000000000ff';
      await asUser(SITE_ADMIN, "select public.admin_grant_boe_manager('discord-not-yet-seen')");
      expect(
        (await q("select auth_user_id from public.boe_managers where discord_id = 'discord-not-yet-seen'")).rows[0]
          .auth_user_id
      ).toBeNull();

      // The account and its Discord identity: since #1135 the identity row is
      // what the trigger fires on, so it is what revives the grant.
      await insertDiscordUser(q, uid, 'discord-not-yet-seen');
      expect(
        (await q("select auth_user_id from public.boe_managers where discord_id = 'discord-not-yet-seen'")).rows[0]
          .auth_user_id
      ).toBe(uid);

      await asUser(uid, 'select public.boe_record_listing(1, 100000)');
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('listed');
    });
  });

  // #770 narrowed the gate back: the lifecycle RPCs write their own audit
  // entry now (below), so write_audit_log() no longer needs to admit
  // is_boe_manager() at all. A manager with no officer role anywhere can no
  // longer call it directly, even naming a BoE target.
  it('a manager with no officer role can no longer write an audit entry directly', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await expect(
        asUser(RAIDER_T1, "select public.write_audit_log(1, 'BoE Listed', 'boe_items', 1, null)")
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('a plain raider with no grant still cannot write an audit entry', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(RAIDER_T1, "select public.write_audit_log(1, 'BoE Listed', 'boe_items', 1, null)")
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('a site admin passes every gate with no grant at all', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(SITE_ADMIN, 'select public.boe_retire(1)');
      const row = (await q('select status, retired_at from public.boe_items where id = 1')).rows[0];
      expect(row.status).toBe('retired');
      expect(row.retired_at).not.toBeNull();
    });
  });

  it('only a site admin can insert or delete BoE manager grants', async () => {
    await withTxn(async ({ q, asUser }) => {
      // The person exists before either caller writes: people is not the table under test.
      const person = (await q("select public.person_for_discord_id('discord-leader-1') as id")).rows[0].id;
      const INS = `insert into public.guild_grants (person_id, guild_id, grant_type)
                   values (${person}, (select id from public.guilds), 'boe_manager')`;
      await expect(asUser(OFFICER_T1, INS)).rejects.toMatchObject({ code: RLS_DENIED });
      const ins = await asUser(SITE_ADMIN, INS);
      expect(ins.rowCount).toBe(1);
      const del = await asUser(
        SITE_ADMIN,
        `delete from public.guild_grants where person_id = ${person} and grant_type = 'boe_manager'`
      );
      expect(del.rowCount).toBe(1);
    });
  });

  // The read deviates from the other grants on purpose (#766): an
  // ungranted officer looking at a find they cannot act on needs an in-app
  // way to see who can, so any officer on any team reads the list.
  it('any officer reads the BoE manager grants; a raider and anon do not', async () => {
    await withTxn(async ({ asUser, asAnon }) => {
      // Two seeded grants: discord-officer-1 (OFFICER_T1) and discord-boe-manager
      // (BOE_MANAGER, the persona, #1065).
      const SQL = "select id from public.guild_grants where grant_type = 'boe_manager'";
      expect((await asUser(OFFICER_T1, SQL)).rows.length).toBe(2);
      expect((await asUser(OFFICER_T2, SQL)).rows.length).toBe(2);
      expect((await asUser(TEAM_LEADER_T1, SQL)).rows.length).toBe(2);
      expect((await asUser(SITE_ADMIN, SQL)).rows.length).toBe(2);
      expect((await asUser(RAIDER_T1, SQL)).rows.length).toBe(0);
      expect((await asAnon(SQL)).rows.length).toBe(0);
      // An officer reads who the BoE managers are, not the other grants.
      expect(
        (await asUser(OFFICER_T1, "select id from public.guild_grants where grant_type <> 'boe_manager'")).rows.length
      ).toBe(0);
    });
  });
});

// Team officers settle payouts for their own team (#888): the officers who hand
// out the gold mark it paid or donated, and can undo that one step. Listing,
// sale, retire, edit and delete stay with managers and site admins. The seed
// gives team 1 a leader (TEAM_LEADER_T1) and team 2 an officer (OFFICER_T2),
// neither granted; seed row 2 is team 1's sold row.
describe('team officers settle payouts for their own team (#888)', () => {
  // A sold row on team 2, inserted as postgres with a complete receipt so the
  // money constraints (#861) accept it; the transition trigger fires only for
  // authenticated.
  const addTeam2SoldItem = (q) =>
    q(
      `insert into public.boe_items
         (team_id, item_name, finder_name, status, sold_at, sale_price, finder_payout, guild_cut, ah_fee,
          payout_floor, payout_pivot, sale_channel)
       values (2, 'Hellfire Sold Find', 'Nobody-Illidan', 'sold', now(), 100000, 20000, 75000, 5000, 20000, 100000,
          'auction_house')
       returning id`
    ).then((res) => res.rows[0].id);

  it('the ungranted team leader marks a sold row of their own team paid', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(TEAM_LEADER_T1, 'select public.boe_mark_paid(2)');
      const row = (await q('select status, payout_paid_at, payout_donated from public.boe_items where id = 2')).rows[0];
      expect(row.status).toBe('paid');
      expect(row.payout_paid_at).not.toBeNull();
      expect(row.payout_donated).toBe(false);
    });
  });

  it('the same leader donates one', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(TEAM_LEADER_T1, 'select public.boe_mark_paid(2, null, true)');
      const row = (await q('select status, payout_donated from public.boe_items where id = 2')).rows[0];
      expect(row).toEqual({ status: 'paid', payout_donated: true });
    });
  });

  it('the same leader reverts the payout they settled, and nothing further', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(TEAM_LEADER_T1, 'select public.boe_mark_paid(2)');
      const res = await asUser(TEAM_LEADER_T1, 'select public.boe_revert(2) as status');
      expect(res.rows[0].status).toBe('sold');
      const row = (await q('select status, payout_paid_at, sale_price::int as sp from public.boe_items where id = 2'))
        .rows[0];
      expect(row).toMatchObject({ status: 'sold', payout_paid_at: null, sp: 150000 });
      await expect(asUser(TEAM_LEADER_T1, 'select public.boe_revert(2)')).rejects.toThrow(/Not authorized/);
    });
  });

  it('an officer of another team is refused the row, and settles their own team', async () => {
    await withTxn(async ({ q, asUser }) => {
      await expect(asUser(OFFICER_T2, 'select public.boe_mark_paid(2)')).rejects.toThrow(/Not authorized/);
      const id = await addTeam2SoldItem(q);
      await asUser(OFFICER_T2, `select public.boe_mark_paid(${id})`);
      expect((await q('select status from public.boe_items where id = $1', [id])).rows[0].status).toBe('paid');
      await expect(asUser(TEAM_LEADER_T1, `select public.boe_revert(${id})`)).rejects.toThrow(/Not authorized/);
      const res = await asUser(OFFICER_T2, `select public.boe_revert(${id}) as status`);
      expect(res.rows[0].status).toBe('sold');
    });
  });

  it('a raider with no grant is refused every call, own team included', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2SoldItem(q);
      const calls = [
        'select public.boe_mark_paid(2)',
        'select public.boe_mark_paid(2, null, true)',
        'select public.boe_revert(2)',
        `select public.boe_mark_paid(${id})`,
        'select public.boe_record_listing(1, 100000)',
        'select public.boe_record_sale(1, 100000)',
        'select public.boe_retire(1)'
      ];
      for (const sql of calls) {
        await expect(asUser(RAIDER_T1, sql)).rejects.toThrow(/Not authorized/);
      }
    });
  });

  // The client logs every settle through write_audit_log(team_id, ...), whose
  // gate already admits a team officer for that team; pinned here because the
  // page's buttons (#890) will rely on it for people with no grant.
  it('the leader logs the settle on their own team through write_audit_log', async () => {
    await withTxn(async ({ asUser }) => {
      await asUser(TEAM_LEADER_T1, 'select public.boe_mark_paid(2)');
      const res = await asUser(
        TEAM_LEADER_T1,
        "select public.write_audit_log(1, 'BoE Paid', 'boe_items', 2, null) as id"
      );
      expect(res.rows[0].id).toBeGreaterThan(0);
    });
  });

  it('the manager and the site admin still settle any team', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await addTeam2SoldItem(q);
      await asUser(OFFICER_T1, `select public.boe_mark_paid(${id})`);
      const res = await asUser(SITE_ADMIN, `select public.boe_revert(${id}) as status`);
      expect(res.rows[0].status).toBe('sold');
    });
  });
});

// The finder's Discord id (#889): submit_boe_found stamps the signed-in
// caller's Discord id on the row (null for anon), a raider reads the rows they
// submitted signed in whatever character name they typed, and the listings of
// those rows come with them. Never client-supplied: the trigger keeps the
// column off the plain-UPDATE list. Two synthetic users are inserted here
// rather than borrowed from the seed: the finder, whose Discord id matches no
// team_members row or guild grant so link_auth_user_to_member()
// links nothing, and a raider with no Discord identity at all. Both used to come
// free from the seed, whose auth users held an id and nothing else; #1053 gave
// every seeded user a Discord identity so they can sign in to the local site,
// which left the two cases below with no subject. They own their fixtures now,
// so a later seed change cannot quietly take the subject away again.
describe("the finder's Discord id (#889)", () => {
  const FINDER = '00000000-0000-0000-0000-0000000000a9';
  const FINDER_DISCORD = 'discord-finder-9';
  const addFinder = (q) => insertDiscordUser(q, FINDER, FINDER_DISCORD);
  // A raider on team 1 with no Discord identity, so current_discord_id() is
  // null for them. Since #1135 that is what makes it null: metadata does not
  // enter into it. Team 1 rather than no team at all,
  // because that is what these two cases used to assert against and the team
  // membership is what makes "sees nothing" a real answer rather than a
  // vacuous one.
  const NO_DISCORD = '00000000-0000-0000-0000-0000000000aa';
  const addNoDiscordRaider = async (q) => {
    await q('insert into auth.users (id) values ($1)', [NO_DISCORD]);
    await q(
      `insert into public.team_members (team_id, discord_id, auth_user_id, role, name_realm)
       values (1, 'discord-no-token-id', $1, 'raider', 'Seednotoken-Illidan')`,
      [NO_DISCORD]
    );
  };
  // Team 4 (Wrathless) has no players, so the typed name never resolves and
  // the Discord id is the only link the row carries.
  const submit = (args) => `select public.submit_boe_found(${args}) as id`;
  const FIND = "4, 'Wanderer-Illidan', 'Some BoE Cloak', 'Hero', null, false, '2/6'";

  it('a signed-in submit stores the caller Discord id; an anon submit stores null', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await addFinder(q);
      const mine = (await asUser(FINDER, submit(FIND))).rows[0].id;
      const theirs = (await asAnon(submit(FIND))).rows[0].id;
      const rows = (
        await q('select id, player_id, finder_discord_id from public.boe_items where id in ($1, $2) order by id', [
          mine,
          theirs
        ])
      ).rows;
      expect(rows).toEqual([
        { id: mine, player_id: null, finder_discord_id: FINDER_DISCORD },
        { id: theirs, player_id: null, finder_discord_id: null }
      ]);
    });
  });

  it('the finder reads their own row and its listings, and nothing else', async () => {
    await withTxn(async ({ q, asUser }) => {
      await addFinder(q);
      const id = (await asUser(FINDER, submit(FIND))).rows[0].id;
      expect((await asUser(FINDER, 'select id from public.boe_items')).rows.map((r) => r.id)).toEqual([id]);
      await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 100000)', [id]);
      const listings = await asUser(FINDER, 'select boe_item_id from public.boe_listings');
      expect(listings.rows.map((r) => r.boe_item_id)).toEqual([id]);
    });
  });

  // Green before and after the migration: a caller with no provider_id has a
  // null current_discord_id(), and a null must never match the null on a row
  // submitted signed out.
  it('a user with no Discord id sees neither a signed-in find nor a signed-out one', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await addFinder(q);
      await addNoDiscordRaider(q);
      await asUser(FINDER, submit(FIND));
      const id = (await asAnon(submit(FIND))).rows[0].id;
      await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 100000)', [id]);
      expect((await asUser(NO_DISCORD, 'select id from public.boe_items')).rows.length).toBe(0);
      expect((await asUser(NO_DISCORD, 'select id from public.boe_listings')).rows.length).toBe(0);
    });
  });

  it('current_discord_id() is null for anon and for a user without a provider id', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      await addFinder(q);
      await addNoDiscordRaider(q);
      expect((await asAnon('select public.current_discord_id() as d')).rows[0].d).toBeNull();
      expect((await asUser(NO_DISCORD, 'select public.current_discord_id() as d')).rows[0].d).toBeNull();
      // The seeded raider now carries one (#1053), which is the other half of
      // the same rule and would otherwise go unasserted.
      expect((await asUser(RAIDER_T1, 'select public.current_discord_id() as d')).rows[0].d).toBe('discord-raider-1');
      expect((await asUser(FINDER, 'select public.current_discord_id() as d')).rows[0].d).toBe(FINDER_DISCORD);
    });
  });

  it('a manager cannot set the column by a direct UPDATE', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(OFFICER_T1, "update public.boe_items set finder_discord_id = 'discord-forged' where id = 1")
      ).rejects.toThrow(/go through the BoE RPCs/);
    });
  });
});

describe('the boe_manager admin trio is site-admin only (#766)', () => {
  it('a site admin can grant, list, and revoke', async () => {
    await withTxn(async ({ asUser }) => {
      const grant = await asUser(SITE_ADMIN, "select public.admin_grant_boe_manager('discord-test-boe') as id");
      expect(grant.rows[0].id).toBeGreaterThan(0);
      const list = await asUser(SITE_ADMIN, 'select * from public.admin_list_boe_managers()');
      expect(list.rows.some((r) => r.discord_id === 'discord-test-boe')).toBe(true);
      await asUser(SITE_ADMIN, "select public.admin_revoke_boe_manager('discord-test-boe')");
      const after = await asUser(SITE_ADMIN, 'select * from public.admin_list_boe_managers()');
      expect(after.rows.some((r) => r.discord_id === 'discord-test-boe')).toBe(false);
    });
  });

  it('granting the same Discord account twice is refused', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(SITE_ADMIN, "select public.admin_grant_boe_manager('discord-officer-1')")).rejects.toThrow(
        /already/i
      );
    });
  });

  it('revoking an account that holds no grant is refused', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(SITE_ADMIN, "select public.admin_revoke_boe_manager('discord-nobody')")).rejects.toThrow(
        /does not have/i
      );
    });
  });

  it('an existing manager cannot grant, list, or revoke', async () => {
    await withTxn(async ({ asUser }) => {
      for (const sql of [
        "select public.admin_grant_boe_manager('discord-test-boe-2')",
        'select * from public.admin_list_boe_managers()',
        "select public.admin_revoke_boe_manager('discord-officer-1')"
      ]) {
        await expect(asUser(OFFICER_T1, sql)).rejects.toThrow(/Not authorized/);
      }
    });
  });

  it('a team leader cannot grant', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(TEAM_LEADER_T1, "select public.admin_grant_boe_manager('discord-test-boe-3')")
      ).rejects.toThrow(/Not authorized/);
    });
  });
});

describe('lifecycle transitions', () => {
  it('a listing flips found to listed and a second listing relists', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_record_listing(1, 180000)');
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('listed');
      await asUser(OFFICER_T1, "select public.boe_record_listing(1, 170000, now(), 'undercut')");
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('listed');
      const listings = await q('select price::int as price from public.boe_listings where boe_item_id = 1 order by id');
      expect(listings.rows.map((r) => r.price)).toEqual([180000, 170000]);
    });
  });

  it('a listing on a sold item raises', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, 'select public.boe_record_listing(2, 180000)')).rejects.toThrow(
        /Cannot record a listing on a sold BoE/
      );
    });
  });

  it('a direct sale from found is legal', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_record_sale(1, 100000)');
      const row = (await q('select status, sold_at, ah_fee::int as af from public.boe_items where id = 1')).rows[0];
      expect(row.status).toBe('sold');
      expect(row.sold_at).not.toBeNull();
      expect(row.af).toBe(5000);
    });
  });

  it('a sale from retired raises', async () => {
    await withTxn(async ({ asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_retire(1)');
      await expect(asUser(OFFICER_T1, 'select public.boe_record_sale(1, 100000)')).rejects.toThrow(
        /Cannot record a sale on a retired BoE/
      );
    });
  });

  it('a non-positive sale price is rejected', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, 'select public.boe_record_sale(1, 0)')).rejects.toThrow(
        /Sale price must be positive/
      );
      await expect(asUser(OFFICER_T1, 'select public.boe_record_sale(1, -5)')).rejects.toThrow(
        /Sale price must be positive/
      );
    });
  });

  it('a negative listing price is rejected', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, 'select public.boe_record_listing(1, -1)')).rejects.toThrow(/Listing price/);
    });
  });

  it('mark_paid moves sold to paid and only from sold', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_mark_paid(2)');
      const row = (await q('select status, payout_paid_at from public.boe_items where id = 2')).rows[0];
      expect(row.status).toBe('paid');
      expect(row.payout_paid_at).not.toBeNull();
      await expect(asUser(OFFICER_T1, 'select public.boe_mark_paid(1)')).rejects.toThrow(
        /Cannot mark a found BoE paid/
      );
    });
  });

  it('retire works from found or listed and from nothing else', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, "select public.boe_retire(1, 'kept for the bank')");
      const row = (await q('select status, retired_at, note from public.boe_items where id = 1')).rows[0];
      expect(row).toMatchObject({ status: 'retired', note: 'kept for the bank' });
      expect(row.retired_at).not.toBeNull();
      await expect(asUser(OFFICER_T1, 'select public.boe_retire(2)')).rejects.toThrow(/Cannot retire a sold BoE/);
    });
  });
});

describe('the split formula (policy pinned on #745, the auction house fee per #861)', () => {
  // [sale, finder, guild, fee] -- the first five transcribed from last
  // season's sheet with the game's 5% auction house fee taken off the top
  // (both rounding directions included); the next two exercise the cap
  // branch the sheet never reached (its minimum sale was 27,500), where the
  // finder is capped at the net and the guild takes zero; the last two are
  // real mails the fee was read off (#861 comment: prod rows 24 and 27, the
  // second one settling that silver and copper are ignored and the fee
  // rounds half away from zero).
  const SPLITS = [
    [617518, 123504, 463138, 30876],
    [95000, 20000, 70250, 4750],
    [285026, 57005, 213770, 14251],
    [27500, 20000, 6125, 1375],
    [1187535, 237507, 890651, 59377],
    [15000, 14250, 0, 750],
    [20000, 19000, 0, 1000],
    [125000, 25000, 93750, 6250],
    [47999, 20000, 25599, 2400]
  ];

  for (const [sale, finder, guild, fee] of SPLITS) {
    it(`splits a ${sale.toLocaleString('en-US')}g sale into ${finder.toLocaleString('en-US')} / ${guild.toLocaleString('en-US')} / ${fee.toLocaleString('en-US')}`, async () => {
      await withTxn(async ({ q, asUser }) => {
        const inserted = await q(
          "insert into public.boe_items (team_id, item_name) values (1, 'Split Test Blade') returning id"
        );
        const id = inserted.rows[0].id;
        const res = await asUser(
          OFFICER_T1,
          `select sale_price::int as sale_price, finder_payout::int as finder_payout, guild_cut::int as guild_cut, ah_fee::int as ah_fee, sale_channel, ah_price, buyer_name, member_rate_pct from public.boe_record_sale(${id}, ${sale})`
        );
        expect(res.rows[0]).toEqual({
          sale_price: sale,
          finder_payout: finder,
          guild_cut: guild,
          ah_fee: fee,
          sale_channel: 'auction_house',
          ah_price: null,
          buyer_name: null,
          member_rate_pct: null
        });
        const stored = (
          await q(
            'select finder_payout::int as f, guild_cut::int as g, ah_fee::int as af, payout_floor::int as pf, payout_pivot::int as pp, sale_channel, ah_price, buyer_name, member_rate_pct from public.boe_items where id = $1',
            [id]
          )
        ).rows[0];
        expect(stored).toEqual({
          f: finder,
          g: guild,
          af: fee,
          pf: 20000,
          pp: 100000,
          sale_channel: 'auction_house',
          ah_price: null,
          buyer_name: null,
          member_rate_pct: null
        });
      });
    });
  }

  it('the three cuts sum to the sale on every sold or paid row, by constraint', async () => {
    await withTxn(async ({ q }) => {
      const cols =
        '(team_id, item_name, status, sold_at, sale_price, finder_payout, guild_cut, ah_fee, payout_floor, payout_pivot, sale_channel)';
      // A refused insert aborts the transaction, so each one rides its own savepoint.
      const refused = async (values, re) => {
        await q('savepoint boe_sums');
        await expect(q(`insert into public.boe_items ${cols} values ${values}`)).rejects.toThrow(re);
        await q('rollback to savepoint boe_sums');
      };
      await refused(
        "(1, 'Bad Sums', 'sold', now(), 100000, 20000, 80000, 5000, 20000, 100000, 'auction_house')",
        /boe_items_money_sums/
      );
      await refused(
        "(1, 'No Fee', 'sold', now(), 100000, 20000, 80000, null, 20000, 100000, 'auction_house')",
        /boe_items_money_complete_when_sold/
      );
      const ok = await q(
        `insert into public.boe_items ${cols} values (1, 'Good Sums', 'sold', now(), 100000, 20000, 75000, 5000, 20000, 100000, 'auction_house') returning id`
      );
      expect(ok.rowCount).toBe(1);
    });
  });

  it('a manager cannot set the fee by a direct UPDATE', async () => {
    await withTxn(async ({ asUser }) => {
      // The sums still hold, so it is the trigger that refuses, not the constraint.
      await expect(
        asUser(OFFICER_T1, 'update public.boe_items set ah_fee = 8500, guild_cut = 111500 where id = 2')
      ).rejects.toThrow(/go through the BoE RPCs/);
    });
  });

  it('a changed floor and pivot apply to the next sale and are snapshotted', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(30000, 100000)');
      const inserted = await q(
        "insert into public.boe_items (team_id, item_name) values (1, 'Override Test Blade') returning id"
      );
      const id = inserted.rows[0].id;
      const res = await asUser(
        OFFICER_T1,
        `select finder_payout::int as finder_payout, guild_cut::int as guild_cut, ah_fee::int as ah_fee from public.boe_record_sale(${id}, 95000)`
      );
      expect(res.rows[0]).toEqual({ finder_payout: 30000, guild_cut: 60250, ah_fee: 4750 });
      const stored = (
        await q('select payout_floor::int as pf, payout_pivot::int as pp from public.boe_items where id = $1', [id])
      ).rows[0];
      expect(stored).toEqual({ pf: 30000, pp: 100000 });
    });
  });

  it('set_boe_payout_settings is site-admin only and validates its bounds', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, 'select public.set_boe_payout_settings(30000, 100000)')).rejects.toThrow(
        /Not authorized/
      );
      await expect(asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(20000, 0)')).rejects.toThrow(
        /pivot must be positive/
      );
      await expect(asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(-1, 100000)')).rejects.toThrow(
        /floor must be zero or more/
      );
    });
  });
});

// A sale to a guild member (#1593): the officer enters what the item would
// have sold for on the auction house and who bought it, and the hub figures
// what they pay: the site's rate of that price, rounded down to the thousand.
// Nothing goes through the auction house, so there is no fee, and the
// finder's cut is figured on the auction house price, never more than what
// came in.
describe('a sale to a guild member (#1593)', () => {
  const gold = (n) => n.toLocaleString('en-US');
  const newFind = (q) =>
    q("insert into public.boe_items (team_id, item_name) values (1, 'Member Sale Belt') returning id").then(
      (res) => res.rows[0].id
    );
  const SALE =
    'sale_price::int as sale_price, finder_payout::int as finder_payout, guild_cut::int as guild_cut, ah_fee::int as ah_fee, sale_channel, ah_price::int as ah_price, buyer_name, member_rate_pct';
  const memberSale = (id, ah, buyer = "'Buyer-Illidan'") =>
    `select ${SALE} from public.boe_record_sale(${id}, ${ah}, null, ${buyer})`;

  // [auction house price, paid, finder, guild] at 60%: the policy's own
  // example; 60% landing just over 190,000, where the 20% rounds down; the
  // last price in the same thousand, where the 20% rounds up, and one gold
  // past it, where what they pay steps to the next thousand; an auction house
  // vector's cut, unchanged by the channel; the floor; the floor with 28,799
  // rounded down to 28,000; the floor above what came in, where the guild
  // takes nothing; and the smallest sale, one thousand.
  const SPLITS = [
    [190000, 114000, 38000, 76000],
    [316667, 190000, 63333, 126667],
    [318333, 190000, 63667, 126333],
    [318334, 191000, 63667, 127333],
    [617518, 370000, 123504, 246496],
    [95000, 57000, 20000, 37000],
    [47999, 28000, 20000, 8000],
    [30000, 18000, 18000, 0],
    [1667, 1000, 1000, 0]
  ];

  for (const [ah, paid, finder, guild] of SPLITS) {
    it(`a ${gold(ah)}g item goes for ${gold(paid)}g and splits ${gold(finder)} / ${gold(guild)} with no fee`, async () => {
      await withTxn(async ({ q, asUser }) => {
        const id = await newFind(q);
        const res = await asUser(OFFICER_T1, memberSale(id, ah));
        const expected = {
          sale_price: paid,
          finder_payout: finder,
          guild_cut: guild,
          ah_fee: 0,
          sale_channel: 'guild_member',
          ah_price: ah,
          buyer_name: 'Buyer-Illidan',
          member_rate_pct: 60
        };
        expect(res.rows[0]).toEqual(expected);
        const stored = (
          await q(
            `select ${SALE}, status, payout_floor::int as pf, payout_pivot::int as pp from public.boe_items where id = $1`,
            [id]
          )
        ).rows[0];
        expect(stored).toEqual({ ...expected, status: 'sold', pf: 20000, pp: 100000 });
      });
    });
  }

  // Each refusal names its own guard, so the constraints behind it (below)
  // cannot answer in its place.
  const REFUSALS = [
    ['a blank buyer', "190000, null, '   '", /Buyer name is required for a sale to a guild member/],
    ['a buyer name past 100 characters', `190000, null, '${'x'.repeat(101)}'`, /Buyer name is too long/],
    ['an auction house price of zero', "0, null, 'Buyer-Illidan'", /Sale price must be positive/],
    [
      'an auction house price whose 60% rounds down to nothing',
      "1666, null, 'Buyer-Illidan'",
      /What they pay rounds to zero at this rate/
    ]
  ];

  for (const [what, args, re] of REFUSALS) {
    it(`refuses ${what}`, async () => {
      await withTxn(async ({ q, asUser }) => {
        const id = await newFind(q);
        await expect(asUser(OFFICER_T1, `select public.boe_record_sale(${id}, ${args})`)).rejects.toThrow(re);
      });
    });
  }

  // The manager gate's refusals above send no buyer; these send one, so a
  // gap that only opens on a guild member sale cannot pass unseen.
  it('a guild member sale is refused to a wrong role, another team, another guild and the signed out', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const id = await newFind(q);
      const guild = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const team = (
        await q("insert into public.teams (name, guild_id) values ('Other Team', $1) returning id", [guild])
      ).rows[0].id;
      const other = (
        await q("insert into public.boe_items (team_id, item_name) values ($1, 'Other Find') returning id", [team])
      ).rows[0].id;

      await expect(asUser(TEAM_LEADER_T1, memberSale(id, 190000))).rejects.toThrow(/Not authorized/);
      await expect(asUser(OFFICER_T2, memberSale(id, 190000))).rejects.toThrow(/Not authorized/);
      await expect(asUser(GUILD_OFFICER, memberSale(other, 190000))).rejects.toThrow(/Not authorized/);
      await expect(asAnon(memberSale(id, 190000))).rejects.toThrow(/permission denied|Not signed in/);

      const rows = await q(
        'select status, sale_channel, buyer_name, member_rate_pct from public.boe_items where id = any($1) order by id',
        [[id, other]]
      );
      for (const row of rows.rows) {
        expect(row).toEqual({ status: 'found', sale_channel: null, buyer_name: null, member_rate_pct: null });
      }
    });
  });

  it('stores the buyer trimmed, and honours the sold date', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await newFind(q);
      await asUser(
        OFFICER_T1,
        `select public.boe_record_sale(${id}, 190000, '2026-10-20T12:00:00Z', '  Buyer-Illidan ')`
      );
      const row = (await q('select buyer_name, sold_at from public.boe_items where id = $1', [id])).rows[0];
      expect(row.buyer_name).toBe('Buyer-Illidan');
      expect(row.sold_at.toISOString()).toBe('2026-10-20T12:00:00.000Z');
    });
  });

  // A name pasted into a form can carry a tab or a line break, which would
  // split the audit line and read as a different buyer later.
  it('stores the buyer with tabs and line breaks folded into single spaces', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await newFind(q);
      await asUser(OFFICER_T1, 'select public.boe_record_sale($1, 190000, null, $2)', [id, '\tOld \n Man\r\n']);
      const row = (await q('select buyer_name from public.boe_items where id = $1', [id])).rows[0];
      expect(row.buyer_name).toBe('Old Man');
    });
  });

  it('refuses a buyer made only of tabs and line breaks', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await newFind(q);
      await expect(
        asUser(OFFICER_T1, 'select public.boe_record_sale($1, 190000, null, $2)', [id, ' \t\n '])
      ).rejects.toThrow(/Buyer name is required for a sale to a guild member/);
    });
  });

  // Floor 30,000 over pivot 100,000 is a 30% rate. On the first sale 30% of
  // the auction house price (57,000) and 30% of what was paid (34,200) differ,
  // so it shows which price the changed settings reach; on the second, 30%
  // either way is under the new floor, which it pays.
  it('changed finder settings apply to the auction house price, and the new floor holds', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(30000, 100000)');
      const above = await newFind(q);
      const res = await asUser(OFFICER_T1, memberSale(above, 190000));
      expect(res.rows[0]).toMatchObject({ sale_price: 114000, finder_payout: 57000, guild_cut: 57000 });
      const under = await newFind(q);
      const floor = await asUser(OFFICER_T1, memberSale(under, 95000));
      expect(floor.rows[0]).toMatchObject({ sale_price: 57000, finder_payout: 30000, guild_cut: 27000 });
    });
  });

  // 55% of 190,000 is 104,500, which rounds down to 104,000; at 100% the
  // buyer pays the auction house price.
  it('the rate is a guild setting each guild member sale applies and copies, and an auction house sale does not', async () => {
    await withTxn(async ({ q, asUser }) => {
      const storedSale = async (id) =>
        (
          await q(
            'select sale_price::int as sale_price, finder_payout::int as finder_payout, guild_cut::int as guild_cut, member_rate_pct from public.boe_items where id = $1',
            [id]
          )
        ).rows[0];
      for (const [rate, paid, guild] of [
        [55, 104000, 66000],
        [100, 190000, 152000]
      ]) {
        await asUser(SITE_ADMIN, `select public.set_boe_payout_settings(20000, 100000, null, ${rate})`);
        const member = await newFind(q);
        const res = await asUser(OFFICER_T1, memberSale(member, 190000));
        const expected = { sale_price: paid, finder_payout: 38000, guild_cut: guild, member_rate_pct: rate };
        expect(res.rows[0]).toMatchObject(expected);
        // The stored copy, not only the reply: at the default 60 a fixed 60
        // written to the row would pass every other case.
        expect(await storedSale(member)).toEqual(expected);
      }
      const auction = await newFind(q);
      await asUser(OFFICER_T1, `select public.boe_record_sale(${auction}, 100000)`);
      const row = (await q('select member_rate_pct from public.boe_items where id = $1', [auction])).rows[0];
      expect(row.member_rate_pct).toBeNull();
    });
  });

  it('set_boe_payout_settings leaves the rate alone when it is not given', async () => {
    await withTxn(async ({ q, asUser }) => {
      const rate = async () =>
        (
          await q(
            'select g.boe_member_rate_pct from public.guilds g join public.teams t on t.guild_id = g.id where t.id = 1'
          )
        ).rows[0].boe_member_rate_pct;
      expect(await rate()).toBe(60);
      await asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(20000, 100000, null, 55)');
      expect(await rate()).toBe(55);
      await asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(30000, 100000)');
      expect(await rate()).toBe(55);
      const audit = (
        await q(
          "select detail from public.audit_log where action = 'boe_payout_settings_updated' order by id desc limit 1"
        )
      ).rows[0];
      expect(audit.detail).toEqual({ floor: 30000, pivot: 100000, member_rate_pct: 55 });
    });
  });

  it('set_boe_payout_settings refuses a rate outside 1 to 100, and a caller without the BoE settings permission', async () => {
    await withTxn(async ({ asUser }) => {
      for (const bad of [0, 101]) {
        await expect(
          asUser(SITE_ADMIN, `select public.set_boe_payout_settings(20000, 100000, null, ${bad})`)
        ).rejects.toThrow(/Guild member rate must be between 1 and 100/);
      }
      await expect(
        asUser(OFFICER_T1, 'select public.set_boe_payout_settings(20000, 100000, null, 55)')
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('set_boe_payout_settings refuses a rate for another guild, and the signed out, leaving both rates alone', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const guild = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const rates = async () =>
        (
          await q(
            'select boe_member_rate_pct from public.guilds where id in ((select guild_id from public.teams where id = 1), $1) order by id',
            [guild]
          )
        ).rows.map((r) => r.boe_member_rate_pct);
      const before = await rates();

      await expect(
        asUser(GUILD_OFFICER, `select public.set_boe_payout_settings(20000, 100000, ${guild}, 55)`)
      ).rejects.toThrow(/Not authorized/);
      await expect(asAnon('select public.set_boe_payout_settings(20000, 100000, null, 55)')).rejects.toThrow(
        /permission denied|Not signed in/
      );
      expect(await rates()).toEqual(before);
    });
  });

  it('the rate column refuses a value outside 1 to 100 by constraint', async () => {
    await withTxn(async ({ q }) => {
      for (const bad of [0, 101]) {
        await q('savepoint boe_rate');
        await expect(
          q(
            `update public.guilds set boe_member_rate_pct = ${bad} where id = (select guild_id from public.teams where id = 1)`
          )
        ).rejects.toThrow(/guilds_boe_member_rate_pct_range/);
        await q('rollback to savepoint boe_rate');
      }
    });
  });

  it('the shape of a guild member sale holds by constraint', async () => {
    await withTxn(async ({ q }) => {
      const cols =
        '(team_id, item_name, status, sold_at, sale_price, finder_payout, guild_cut, ah_fee, payout_floor, payout_pivot, sale_channel, ah_price, buyer_name, member_rate_pct)';
      const refused = async (values, re) => {
        await q('savepoint boe_member');
        await expect(q(`insert into public.boe_items ${cols} values ${values}`)).rejects.toThrow(re);
        await q('rollback to savepoint boe_member');
      };
      const sold = "1, 'Shape Test', 'sold', now()";
      // Every row below breaks one rule and keeps the rest.
      await refused(
        `(${sold}, 100000, 20000, 75000, 5000, 20000, 100000, null, null, null, null)`,
        /money_complete_when_sold/
      );
      await refused(
        "(1, 'Shape Test', 'found', null, null, null, null, null, null, null, 'auction_house', null, null, null)",
        /money_only_when_sold/
      );
      await refused(
        `(${sold}, 100000, 20000, 75000, 5000, 20000, 100000, 'ebay', null, null, null)`,
        /sale_channel_check/
      );
      await refused(
        `(${sold}, 100000, 20000, 75000, 5000, 20000, 100000, 'auction_house', null, 'Buyer-Illidan', null)`,
        /member_cols_only_for_member/
      );
      await refused(
        `(${sold}, 114000, 38000, 76000, 0, 20000, 100000, 'guild_member', null, 'Buyer-Illidan', 60)`,
        /member_sale_shape/
      );
      await refused(
        `(${sold}, 114000, 38000, 76000, 0, 20000, 100000, 'guild_member', 190000, null, 60)`,
        /member_sale_shape/
      );
      await refused(
        `(${sold}, 114000, 38000, 76000, 0, 20000, 100000, 'guild_member', 190000, 'Buyer-Illidan', null)`,
        /member_sale_shape/
      );
      await refused(
        `(${sold}, 114000, 38000, 71000, 5000, 20000, 100000, 'guild_member', 190000, 'Buyer-Illidan', 60)`,
        /member_sale_shape/
      );
      // What they pay is the rate of the auction house price rounded down to
      // the thousand, and nothing else: one gold over, the price unrounded,
      // and the full auction house price are each refused.
      for (const [ah, paid, guild] of [
        [190000, 114001, 76001],
        [190000, 190000, 152000],
        [47999, 28799, 8799]
      ]) {
        const finder = paid - guild;
        await refused(
          `(${sold}, ${paid}, ${finder}, ${guild}, 0, 20000, 100000, 'guild_member', ${ah}, 'Buyer-Illidan', 60)`,
          /member_sale_shape/
        );
      }
      await refused(
        `(${sold}, 0, 0, 0, 0, 20000, 100000, 'guild_member', 0, 'Buyer-Illidan', 60)`,
        /ah_price_positive/
      );
      for (const buyer of ["''", "' Buyer-Illidan'", "E'Buyer-Illidan\\n'", "'Old  Man'", `'${'x'.repeat(101)}'`]) {
        await refused(
          `(${sold}, 114000, 38000, 76000, 0, 20000, 100000, 'guild_member', 190000, ${buyer}, 60)`,
          /buyer_name_shape/
        );
      }
      // What they pay matches each out-of-range rate, so the range is the
      // only rule these rows break.
      for (const [rate, paid, finder, guild] of [
        [0, 0, 0, 0],
        [101, 191000, 38000, 153000]
      ]) {
        await refused(
          `(${sold}, ${paid}, ${finder}, ${guild}, 0, 20000, 100000, 'guild_member', 190000, 'Buyer-Illidan', ${rate})`,
          /member_rate_range/
        );
      }
      for (const [ah, paid, finder, guild] of [
        [190000, 114000, 38000, 76000],
        [47999, 28000, 20000, 8000]
      ]) {
        const ok = await q(
          `insert into public.boe_items ${cols} values (${sold}, ${paid}, ${finder}, ${guild}, 0, 20000, 100000, 'guild_member', ${ah}, 'Buyer-Illidan', 60) returning id`
        );
        expect(ok.rowCount).toBe(1);
      }
    });
  });

  it('a manager cannot set the buyer or the channel by a direct UPDATE', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(OFFICER_T1, "update public.boe_items set buyer_name = 'Buyer-Illidan' where id = 2")
      ).rejects.toThrow(/go through the BoE RPCs/);
      await expect(
        asUser(OFFICER_T1, "update public.boe_items set sale_channel = 'guild_member' where id = 2")
      ).rejects.toThrow(/go through the BoE RPCs/);
    });
  });

  it('Undo Sale clears the buyer, the auction house price and the rate', async () => {
    await withTxn(async ({ q, asUser }) => {
      const id = await newFind(q);
      await asUser(OFFICER_T1, memberSale(id, 190000));
      const res = await asUser(OFFICER_T1, `select public.boe_revert(${id}) as status`);
      expect(res.rows[0].status).toBe('found');
      const row = (
        await q('select sale_channel, ah_price, buyer_name, member_rate_pct from public.boe_items where id = $1', [id])
      ).rows[0];
      expect(row).toEqual({ sale_channel: null, ah_price: null, buyer_name: null, member_rate_pct: null });
    });
  });
});

describe('revert walks the correction edges', () => {
  it('paid reverts to sold, keeping the money but clearing the payout timestamp', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_mark_paid(2)');
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(2) as status');
      expect(res.rows[0].status).toBe('sold');
      const row = (
        await q(
          'select status, payout_paid_at, sale_price::int as sp, ah_fee::int as af, sale_channel from public.boe_items where id = 2'
        )
      ).rows[0];
      expect(row).toMatchObject({
        status: 'sold',
        payout_paid_at: null,
        sp: 150000,
        af: 7500,
        sale_channel: 'auction_house'
      });
    });
  });

  it('sold reverts to listed while listings exist, nulling the money', async () => {
    await withTxn(async ({ q, asUser }) => {
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(2) as status');
      expect(res.rows[0].status).toBe('listed');
      const row = (
        await q(
          'select status, sold_at, sale_price, finder_payout, guild_cut, ah_fee, payout_floor, payout_pivot, sale_channel, ah_price, buyer_name, member_rate_pct from public.boe_items where id = 2'
        )
      ).rows[0];
      expect(row).toEqual({
        status: 'listed',
        sold_at: null,
        sale_price: null,
        finder_payout: null,
        guild_cut: null,
        ah_fee: null,
        payout_floor: null,
        payout_pivot: null,
        sale_channel: null,
        ah_price: null,
        buyer_name: null,
        member_rate_pct: null
      });
    });
  });

  it('listed with listing rows refuses to revert until they are deleted', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_revert(2)');
      await expect(asUser(OFFICER_T1, 'select public.boe_revert(2)')).rejects.toThrow(/listing rows/);
      const del = await asUser(OFFICER_T1, 'delete from public.boe_listings where boe_item_id = 2');
      expect(del.rowCount).toBe(1);
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(2) as status');
      expect(res.rows[0].status).toBe('found');
      expect((await q('select status from public.boe_items where id = 2')).rows[0].status).toBe('found');
    });
  });

  it('sold reverts straight to found when no listings exist', async () => {
    await withTxn(async ({ q, asUser }) => {
      const inserted = await q(
        "insert into public.boe_items (team_id, item_name) values (1, 'Revert Test Blade') returning id"
      );
      const id = inserted.rows[0].id;
      await asUser(OFFICER_T1, `select public.boe_record_sale(${id}, 100000)`);
      const res = await asUser(OFFICER_T1, `select public.boe_revert(${id}) as status`);
      expect(res.rows[0].status).toBe('found');
      const row = (await q('select sale_price, finder_payout, ah_fee from public.boe_items where id = $1', [id]))
        .rows[0];
      expect(row).toEqual({ sale_price: null, finder_payout: null, ah_fee: null });
    });
  });

  it('retired reverts to found and found has nothing to revert', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_retire(1)');
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(1) as status');
      expect(res.rows[0].status).toBe('found');
      expect((await q('select retired_at from public.boe_items where id = 1')).rows[0].retired_at).toBeNull();
      await expect(asUser(OFFICER_T1, 'select public.boe_revert(1)')).rejects.toThrow(/Nothing to revert/);
    });
  });
});

// Donated payouts (#862): a flag on the settle step, never a status. The raider
// form records the intent, the manager's button decides, and a plain Mark Paid
// clears the intent, so the flag is written only by the two RPCs.
describe('donated payouts (#862)', () => {
  const submit = (args) => `select public.submit_boe_found(${args}) as id`;

  it('submit_boe_found stores the raider intent, false by default', async () => {
    await withTxn(async ({ q, asAnon }) => {
      const yes = await asAnon(submit("1, 'Seedraider-Illidan', 'Seed Test BoE Belt', 'Hero', null, true, '2/6'"));
      const no = await asAnon(submit("1, 'Seedraider-Illidan', 'Seed Test BoE Belt', 'Hero', null, false, '2/6'"));
      const rows = (
        await q('select id, payout_donated from public.boe_items where id in ($1, $2) order by id', [
          yes.rows[0].id,
          no.rows[0].id
        ])
      ).rows;
      expect(rows.map((r) => r.payout_donated)).toEqual([true, false]);
    });
  });

  it('boe_mark_paid settles as donated on request, and a plain Mark Paid clears the intent', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_mark_paid(2, null, true)');
      let row = (await q('select status, payout_donated from public.boe_items where id = 2')).rows[0];
      expect(row).toEqual({ status: 'paid', payout_donated: true });
      await asUser(OFFICER_T1, 'select public.boe_revert(2)');
      await asUser(OFFICER_T1, 'select public.boe_mark_paid(2)');
      row = (await q('select status, payout_donated from public.boe_items where id = 2')).rows[0];
      expect(row).toEqual({ status: 'paid', payout_donated: false });
    });
  });

  it('boe_revert paid back to sold leaves the flag alone', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, 'select public.boe_mark_paid(2, null, true)');
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(2) as status');
      expect(res.rows[0].status).toBe('sold');
      const row = (await q('select payout_donated from public.boe_items where id = 2')).rows[0];
      expect(row.payout_donated).toBe(true);
    });
  });

  it('a manager cannot set the flag by a direct UPDATE', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(OFFICER_T1, 'update public.boe_items set payout_donated = true where id = 1')
      ).rejects.toThrow(/go through the BoE RPCs/);
    });
  });
});

describe('plain UPDATE is metadata-only and DELETE is manager-gated', () => {
  it('a manager can edit the note, the finder, the item name and the track, but not move status', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(OFFICER_T1, "update public.boe_items set note = 'checked with the bank' where id = 1");
      await asUser(OFFICER_T1, 'update public.boe_items set player_id = 2 where id = 1');
      // The #874 edit form's payload shape: name and track in one statement.
      const edit = await asUser(
        OFFICER_T1,
        "update public.boe_items set item_name = 'Corrected Staff', track = 'Myth', upgrade_rank = '2/6' where id = 1"
      );
      expect(edit.rowCount).toBe(1);
      const row = (await q('select note, player_id, item_name, track, upgrade_rank from public.boe_items where id = 1'))
        .rows[0];
      expect(row).toMatchObject({
        note: 'checked with the bank',
        player_id: 2,
        item_name: 'Corrected Staff',
        track: 'Myth',
        upgrade_rank: '2/6'
      });
      await expect(asUser(OFFICER_T1, "update public.boe_items set status = 'paid' where id = 1")).rejects.toThrow(
        /go through the BoE RPCs/
      );
    });
  });

  it('a rank that is not N/N is refused by the column check, not only by the RPC (#865)', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(asUser(OFFICER_T1, "update public.boe_items set upgrade_rank = 'abc' where id = 1")).rejects.toThrow(
        /boe_items_upgrade_rank_shape/
      );
    });
  });

  it('an ungranted officer or leader updates and deletes nothing', async () => {
    await withTxn(async ({ asUser }) => {
      const upd = await asUser(TEAM_LEADER_T1, "update public.boe_items set note = 'sneaky' where id = 1");
      expect(upd.rowCount).toBe(0);
      const del = await asUser(TEAM_LEADER_T1, 'delete from public.boe_items where id = 1');
      expect(del.rowCount).toBe(0);
    });
  });

  it('a manager can delete a junk row', async () => {
    await withTxn(async ({ q, asUser }) => {
      const inserted = await q(
        "insert into public.boe_items (team_id, item_name) values (1, 'Junk Submission') returning id"
      );
      const del = await asUser(OFFICER_T1, 'delete from public.boe_items where id = $1', [inserted.rows[0].id]);
      expect(del.rowCount).toBe(1);
    });
  });
});

// #770: the lifecycle RPCs write their own audit_log row now, inside the
// same transaction as the mutation, instead of relying on a client-side
// write_audit_log() call gated by is_boe_manager(). Exercised by a manager
// with no officer role anywhere (grantRaider), the exact person write_audit_log()
// would otherwise have to admit on its own gate.
describe('the lifecycle RPCs write their own audit entry (#770)', () => {
  const lastAudit = (q, id) =>
    q(
      'select team_id, actor_id, action, target_type, target_id, detail from public.audit_log where target_id = $1 order by id desc limit 1',
      [id]
    ).then((res) => res.rows[0]);

  it('boe_record_listing', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_record_listing(1, 180000)');
      const row = await lastAudit(q, 1);
      expect(row).toMatchObject({
        team_id: 1,
        actor_id: RAIDER_T1,
        action: 'BoE Listed',
        target_type: 'boe_items',
        detail: 'Seed Test Staff listed for 180,000g'
      });
    });
  });

  // format_boe_gold's mask must not run out before bigint's own range does:
  // a five-group mask (15 digits) turns a 16-digit price into '#'*16 instead
  // of the number once to_char runs past its width.
  it('boe_record_listing formats a price past a five-group mask', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_record_listing(1, 1234567890123456)');
      const row = await lastAudit(q, 1);
      expect(row.detail).toBe('Seed Test Staff listed for 1,234,567,890,123,456g');
    });
  });

  it('boe_record_sale', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_record_sale(1, 100000)');
      const row = await lastAudit(q, 1);
      expect(row).toMatchObject({
        actor_id: RAIDER_T1,
        action: 'BoE Sale Recorded',
        detail: 'Seed Test Staff sold for 100,000g; finder payout 20,000g'
      });
    });
  });

  it('boe_record_sale to a guild member names the buyer, the rate and the auction house price', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, "select public.boe_record_sale(1, 190000, null, 'Buyer-Illidan')");
      const row = await lastAudit(q, 1);
      expect(row).toMatchObject({
        actor_id: RAIDER_T1,
        action: 'BoE Sale Recorded',
        detail:
          'Seed Test Staff sold to Buyer-Illidan for 114,000g (60% of the auction house price 190,000g, rounded down to the thousand); finder payout 38,000g'
      });
    });
  });

  // At the default rate a line that always printed 60% would pass the case
  // above.
  it('boe_record_sale to a guild member prints the rate in force', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(SITE_ADMIN, 'select public.set_boe_payout_settings(20000, 100000, null, 55)');
      await asUser(RAIDER_T1, "select public.boe_record_sale(1, 190000, null, 'Buyer-Illidan')");
      const row = await lastAudit(q, 1);
      expect(row.detail).toBe(
        'Seed Test Staff sold to Buyer-Illidan for 104,000g (55% of the auction house price 190,000g, rounded down to the thousand); finder payout 38,000g'
      );
    });
  });

  it('boe_mark_paid, paid and donated wording', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_mark_paid(2)');
      let row = await lastAudit(q, 2);
      expect(row).toMatchObject({
        actor_id: RAIDER_T1,
        action: 'BoE Payout Paid',
        detail: 'Seed Sold Sash: 30,000g to Oldfinder-Illidan'
      });

      // Reverting leaves the donate intent on the row (#862); marking paid
      // again with p_donated:false is the "clear it" edge the wording flags.
      // Each mark_paid needs the row back at 'sold' first.
      await asUser(RAIDER_T1, 'select public.boe_revert(2)');
      await asUser(RAIDER_T1, 'select public.boe_mark_paid(2, null, true)');
      await asUser(RAIDER_T1, 'select public.boe_revert(2)');
      await asUser(RAIDER_T1, 'select public.boe_mark_paid(2)');
      row = await lastAudit(q, 2);
      expect(row).toMatchObject({
        action: 'BoE Payout Paid',
        detail: 'Seed Sold Sash: 30,000g to Oldfinder-Illidan (donate intent cleared)'
      });
    });
  });

  it('boe_mark_paid donated', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_mark_paid(2, null, true)');
      const row = await lastAudit(q, 2);
      expect(row).toMatchObject({
        action: 'BoE Payout Donated',
        detail: 'Seed Sold Sash: 30,000g finder cut from Oldfinder-Illidan kept by the guild'
      });
    });
  });

  it('boe_retire', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_retire(1)');
      const row = await lastAudit(q, 1);
      expect(row).toMatchObject({ action: 'BoE Retired', detail: 'Seed Test Staff' });
    });
  });

  // boe_revert has written a client-side entry since #806; this pins the same
  // wording landing server-side instead, inside the mutation's transaction.
  it('boe_revert', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(RAIDER_T1, 'select public.boe_mark_paid(2)');
      await asUser(RAIDER_T1, 'select public.boe_revert(2)');
      const row = await lastAudit(q, 2);
      expect(row).toMatchObject({ action: 'BoE Reverted', detail: 'Seed Sold Sash: paid back to sold' });
    });
  });
});

describe('boe_edit_item writes its own audit entry and needs the manager grant (#770)', () => {
  it('an ungranted officer or leader is refused', async () => {
    await withTxn(async ({ asUser }) => {
      await expect(
        asUser(TEAM_LEADER_T1, "select public.boe_edit_item(1, 'New Name', null, null, null, null)")
      ).rejects.toThrow(/Not authorized/);
    });
  });

  it('a manager with no officer role edits the row and the audit names what changed', async () => {
    await withTxn(async ({ q, asUser }) => {
      await grantRaider(q);
      await asUser(
        RAIDER_T1,
        "select public.boe_edit_item(1, 'Corrected Staff', 'Myth', 'checked with the bank', 3, '2/6')"
      );
      const row = (await q('select item_name, track, note, item_id, upgrade_rank from public.boe_items where id = 1'))
        .rows[0];
      expect(row).toMatchObject({
        item_name: 'Corrected Staff',
        track: 'Myth',
        note: 'checked with the bank',
        item_id: 3,
        upgrade_rank: '2/6'
      });
      const audit = (
        await q(
          "select actor_id, action, detail from public.audit_log where target_id = 1 and action = 'BoE Find Edited' order by id desc limit 1"
        )
      ).rows[0];
      expect(audit.actor_id).toBe(RAIDER_T1);
      // The catalog-link clause is the only one that renders unquoted
      // (mirroring the number branch of the client's quote()); seed item 1
      // starts with item_id 1, so moving it to 3 exercises that branch too.
      expect(audit.detail).toBe(
        'item renamed from "Seed Test Staff" to "Corrected Staff"; track was "Hero", now "Myth"; ' +
          'note was (none), now "checked with the bank"; catalog link was 1, now 3; rank was (none), now "2/6"'
      );
    });
  });

  it('no change writes no audit entry', async () => {
    await withTxn(async ({ q, asUser }) => {
      const before = (
        await q("select count(*)::int as n from public.audit_log where target_id = 1 and action = 'BoE Find Edited'")
      ).rows[0].n;
      await asUser(OFFICER_T1, "select public.boe_edit_item(1, 'Seed Test Staff', 'Hero', null, 1, null)");
      const after = (
        await q("select count(*)::int as n from public.audit_log where target_id = 1 and action = 'BoE Find Edited'")
      ).rows[0].n;
      expect(after).toBe(before);
    });
  });
});

afterAll(() => pool.end());

// #1519: Record on older find. The newer find's listing sold as the older
// find, so the same call puts the newer one back to Found, keeping its
// listing rows.
describe('a sale recorded on the older find from a newer one', () => {
  const addNewerListed = async (q, asUser, team = 1) => {
    const id = (
      await q(
        "insert into public.boe_items (team_id, item_name, track, finder_name) values ($1, 'seed test staff', 'Hero', 'Newer-Illidan') returning id",
        [team]
      )
    ).rows[0].id;
    await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 180000)', [id]);
    return id;
  };

  it('sells the older find and puts the newer Listed find back to Found, listings kept', async () => {
    await withTxn(async ({ q, asUser }) => {
      const newer = await addNewerListed(q, asUser);
      await asUser(OFFICER_T1, 'select * from public.boe_record_sale(1, 100000, null, null, $1)', [newer]);
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('sold');
      expect((await q('select status from public.boe_items where id = $1', [newer])).rows[0].status).toBe('found');
      const listings = await q('select price::int as price from public.boe_listings where boe_item_id = $1', [newer]);
      expect(listings.rows.map((r) => r.price)).toEqual([180000]);
      const audit = await q(
        "select detail #>> '{}' as detail from public.audit_log where target_type = 'boe_items' and target_id = $1 and action = 'BoE Reverted'",
        [newer]
      );
      expect(audit.rows.map((r) => r.detail)).toEqual([
        'seed test staff: listed back to found (its sale was recorded on the older find)'
      ]);
    });
  });

  it('Undo Sale on the older find leaves the newer find at Found, and it can be listed again', async () => {
    await withTxn(async ({ q, asUser }) => {
      const newer = await addNewerListed(q, asUser);
      await asUser(OFFICER_T1, 'select * from public.boe_record_sale(1, 100000, null, null, $1)', [newer]);
      const res = await asUser(OFFICER_T1, 'select public.boe_revert(1) as status');
      expect(res.rows[0].status).toBe('found');
      expect((await q('select status from public.boe_items where id = $1', [newer])).rows[0].status).toBe('found');
      await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 170000)', [newer]);
      expect((await q('select status from public.boe_items where id = $1', [newer])).rows[0].status).toBe('listed');
    });
  });

  it('a Found newer find stays Found', async () => {
    await withTxn(async ({ q, asUser }) => {
      const newer = (
        await q(
          "insert into public.boe_items (team_id, item_name, track) values (1, 'Seed Test Staff', 'Hero') returning id"
        )
      ).rows[0].id;
      await asUser(OFFICER_T1, 'select * from public.boe_record_sale(1, 100000, null, null, $1)', [newer]);
      expect((await q('select status from public.boe_items where id = $1', [newer])).rows[0].status).toBe('found');
    });
  });

  it('an unknown newer row stops the whole call, so the older find is not sold', async () => {
    await withTxn(async ({ q, asUser }) => {
      await expect(
        asUser(OFFICER_T1, 'select * from public.boe_record_sale(1, 100000, null, null, 999999)')
      ).rejects.toThrow(/BoE item not found/);
      expect((await q('select status from public.boe_items where id = 1')).rows[0].status).toBe('found');
    });
  });
  const sale = (from) => `select * from public.boe_record_sale(1, 100000, null, null, ${from})`;
  const statuses = async (q, ids) =>
    (await q('select status from public.boe_items where id = any($1) order by id', [ids])).rows.map((r) => r.status);

  it('refuses a row that is not a newer find of the same item, and changes neither', async () => {
    await withTxn(async ({ q, asUser }) => {
      const listed = async (sql) => {
        const id = (await q(sql)).rows[0].id;
        await asUser(OFFICER_T1, 'select public.boe_record_listing($1, 180000)', [id]);
        return id;
      };
      await q("update public.boe_items set upgrade_rank = '1/6' where id = 1");
      const cases = [
        "insert into public.boe_items (team_id, item_name, track) values (1, 'Other Item', 'Hero') returning id",
        "insert into public.boe_items (team_id, item_name, track) values (1, 'Seed Test Staff', 'Myth') returning id",
        "insert into public.boe_items (team_id, item_name, track, upgrade_rank) values (1, 'Seed Test Staff', 'Hero', '2/6') returning id",
        "insert into public.boe_items (team_id, item_name, track, found_at) values (1, 'Seed Test Staff', 'Hero', '2025-12-01') returning id"
      ];
      for (const sql of cases) {
        const id = await listed(sql);
        await expect(asUser(OFFICER_T1, sale(id))).rejects.toThrow(/only from a newer find of the same item/);
        expect(await statuses(q, [1, id])).toEqual(['found', 'listed']);
      }
    });
  });

  it('refuses a same-named find in another guild, even to the site admin', async () => {
    await withTxn(async ({ q, asUser }) => {
      const guild = (await q("insert into public.guilds (name) values ('Other Guild') returning id")).rows[0].id;
      const team = (
        await q("insert into public.teams (name, guild_id) values ('Other Team', $1) returning id", [guild])
      ).rows[0].id;
      const other = (
        await q(
          "insert into public.boe_items (team_id, item_name, track, status) values ($1, 'Seed Test Staff', 'Hero', 'listed') returning id",
          [team]
        )
      ).rows[0].id;
      await expect(asUser(SITE_ADMIN, sale(other))).rejects.toThrow(/only from a newer find of the same item/);
      await expect(asUser(GUILD_OFFICER, sale(other))).rejects.toThrow(/Not authorized/);
      expect(await statuses(q, [1, other])).toEqual(['found', 'listed']);
      const audit = await q(
        "select count(*)::int as n from public.audit_log where target_type = 'boe_items' and target_id = any($1)",
        [[1, other]]
      );
      expect(audit.rows[0].n).toBe(0);
    });
  });

  it('refuses a newer find that is already retired, and records nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const newer = (
        await q(
          "insert into public.boe_items (team_id, item_name, track, status, retired_at) values (1, 'Seed Test Staff', 'Hero', 'retired', now()) returning id"
        )
      ).rows[0].id;
      await expect(asUser(OFFICER_T1, sale(newer))).rejects.toThrow(/already retired/);
      expect(await statuses(q, [1, newer])).toEqual(['found', 'retired']);
    });
  });

  it('refuses the five-argument call to a wrong role and the signed out', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const newer = await addNewerListed(q, asUser);
      await expect(asUser(TEAM_LEADER_T1, sale(newer))).rejects.toThrow(/Not authorized/);
      await expect(asUser(RAIDER_T1, sale(newer))).rejects.toThrow(/Not authorized/);
      await expect(asAnon(sale(newer))).rejects.toThrow(/permission denied|Not signed in/);
      expect(await statuses(q, [1, newer])).toEqual(['found', 'listed']);
    });
  });
});
