// Staff ranks and invites (#1520). The seed's site admin is the Owner; a
// grant made through admin_grant_site_admin() has no rank and counts as Admin.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, insertDiscordUser, SITE_ADMIN, OFFICER_T1 } from './helpers.js';

afterAll(() => pool.end());

// Invented here; no other file uses these ids.
const ADMIN = { discord: 'staff-ranks-admin', uid: '00000000-0000-0000-0000-0000000000c1' };
const NEWBIE = { discord: 'staff-ranks-new', uid: '00000000-0000-0000-0000-0000000000c2' };
const OTHER = { discord: 'staff-ranks-other', uid: '00000000-0000-0000-0000-0000000000c3' };

// An Admin (no rank) signed in, next to the seed's Owner.
async function withAdmin({ q, asUser }) {
  await insertDiscordUser(q, ADMIN.uid, ADMIN.discord);
  await asUser(SITE_ADMIN, 'select public.admin_grant_site_admin($1)', [ADMIN.discord]);
}

const makeInvite = async (asUser, uid, rank) =>
  (await asUser(uid, 'select public.staff_make_invite($1) as code', [rank])).rows[0].code;

describe('ranks', () => {
  it('the seed site admin is the Owner and an unranked grant is an Admin', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      expect((await t.asUser(SITE_ADMIN, 'select public.staff_rank() as r')).rows[0].r).toBe('owner');
      expect(
        (await t.asUser(ADMIN.uid, 'select public.staff_rank() as r, public.is_site_admin() as a')).rows[0]
      ).toEqual({
        r: 'admin',
        a: true
      });
      expect((await t.asUser(OFFICER_T1, 'select public.staff_rank() as r, public.is_staff() as s')).rows[0]).toEqual({
        r: null,
        s: false
      });
    });
  });

  it('there is only one Owner', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      await expect(
        t.q(
          "update public.guild_grants set staff_rank = 'owner' where grant_type = 'site_admin' and staff_rank is distinct from 'owner'"
        )
      ).rejects.toThrow(/guild_grants_one_owner/);
    });
  });

  it('a rank only fits a site_admin row', async () => {
    await withTxn(async ({ q }) => {
      await expect(
        q("update public.guild_grants set staff_rank = 'admin' where grant_type = 'guild_officer'")
      ).rejects.toThrow(/guild_grants_staff_rank_check/);
    });
  });
});

describe('invites', () => {
  it('make, accept, wait, then approve gives the rank; the link works once', async () => {
    await withTxn(async (t) => {
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      await insertDiscordUser(t.q, OTHER.uid, OTHER.discord);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'moderator');

      expect((await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1) as r', [code])).rows[0].r).toBe(
        'moderator'
      );
      // Accepting alone gives nothing.
      expect((await t.asUser(NEWBIE.uid, 'select public.is_staff() as s')).rows[0].s).toBe(false);
      // A second person with the same link is refused.
      await expect(t.asUser(OTHER.uid, 'select public.staff_accept_invite($1)', [code])).rejects.toThrow(
        /does not work/
      );

      const waiting = (await t.asUser(SITE_ADMIN, "select * from public.staff_list() where kind = 'waiting'")).rows;
      expect(waiting).toHaveLength(1);
      expect(waiting[0].discord_id).toBe(NEWBIE.discord);

      await t.asUser(SITE_ADMIN, 'select public.staff_approve($1)', [waiting[0].id]);
      const me = (await t.asUser(NEWBIE.uid, 'select public.staff_rank() as r, public.is_site_admin() as a')).rows[0];
      // A Moderator is Staff and passes none of the Owner/Admin checks.
      expect(me).toEqual({ r: 'moderator', a: false });
      const log = await t.q("select action from public.audit_log where action like 'staff\\_%' order by id");
      expect(log.rows.map((r) => r.action)).toEqual(['staff_invite_made', 'staff_invite_accepted', 'staff_approved']);
    });
  });

  it('an expired link does not work', async () => {
    await withTxn(async (t) => {
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'support');
      await t.q("update public.staff_invites set expires_at = now() - interval '1 minute'");
      await expect(t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code])).rejects.toThrow(
        /does not work/
      );
    });
  });

  it('only the Owner makes and approves an Admin; an Admin handles Moderator and Support', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      await expect(t.asUser(ADMIN.uid, "select public.staff_make_invite('admin')")).rejects.toThrow(/Only the Owner/);
      await expect(t.asUser(ADMIN.uid, "select public.staff_make_invite('owner')")).rejects.toThrow(/not a rank/);

      const code = await makeInvite(t.asUser, SITE_ADMIN, 'admin');
      await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code]);
      const id = (await t.q("select id from public.staff_invites where status = 'waiting'")).rows[0].id;
      await expect(t.asUser(ADMIN.uid, 'select public.staff_approve($1)', [id])).rejects.toThrow(/Only the Owner/);
      await expect(t.asUser(ADMIN.uid, 'select public.staff_turn_down($1)', [id])).rejects.toThrow(/Only the Owner/);

      await makeInvite(t.asUser, ADMIN.uid, 'support');
    });
  });

  it('turning down leaves the person with nothing, and cancels a link not used', async () => {
    await withTxn(async (t) => {
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'support');
      await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code]);
      const id = (await t.q("select id from public.staff_invites where status = 'waiting'")).rows[0].id;
      await t.asUser(SITE_ADMIN, 'select public.staff_turn_down($1)', [id]);
      expect((await t.asUser(NEWBIE.uid, 'select public.is_staff() as s')).rows[0].s).toBe(false);
      expect((await t.q('select status from public.staff_invites where id = $1', [id])).rows[0].status).toBe(
        'turned_down'
      );
      expect(
        (await t.asUser(SITE_ADMIN, "select * from public.staff_list() where kind = 'waiting'")).rows
      ).toHaveLength(0);

      await makeInvite(t.asUser, SITE_ADMIN, 'support');
      const open = (await t.asUser(SITE_ADMIN, "select id from public.staff_list() where kind = 'invite'")).rows;
      expect(open).toHaveLength(1);
      await t.asUser(SITE_ADMIN, 'select public.staff_turn_down($1)', [open[0].id]);
      expect(
        (await t.asUser(SITE_ADMIN, "select id from public.staff_list() where kind = 'invite'")).rows
      ).toHaveLength(0);
    });
  });

  it('nobody else can use these, and the table is closed to everyone', async () => {
    await withTxn(async (t) => {
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'support');
      await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code]);
      const id = (await t.q("select id from public.staff_invites where status = 'waiting'")).rows[0].id;
      const staffPerson = (await t.q("select person_id from public.guild_grants where grant_type = 'site_admin'"))
        .rows[0].person_id;

      // A raider-level account (not Staff) is refused every Staff-only call.
      for (const [sql, args] of [
        ["select public.staff_make_invite('support')", []],
        ['select * from public.staff_list()', []],
        ['select public.staff_approve($1)', [id]],
        ['select public.staff_turn_down($1)', [id]],
        ['select public.staff_remove($1)', [staffPerson]]
      ]) {
        await expect(t.asUser(OFFICER_T1, sql, args)).rejects.toThrow(/Not authorized/);
      }
      expect((await t.q('select status from public.staff_invites where id = $1', [id])).rows[0].status).toBe('waiting');
      expect(
        (await t.q("select count(*)::int n from public.guild_grants where grant_type = 'site_admin'")).rows[0].n
      ).toBe(1);
      await expect(t.asUser(OFFICER_T1, 'select * from public.staff_invites')).rejects.toThrow(/permission denied/);

      // Signed out is refused every one of them too, with valid targets (a
      // second, open invite is made to accept), and nothing changes.
      const open = await makeInvite(t.asUser, SITE_ADMIN, 'support');
      const count = async () => (await t.q('select count(*)::int n from public.staff_invites')).rows[0].n;
      const before = await count();
      for (const [sql, args] of [
        ["select public.staff_make_invite('support')", []],
        ['select public.staff_accept_invite($1)', [open]],
        ['select * from public.staff_list()', []],
        ['select public.staff_approve($1)', [id]],
        ['select public.staff_turn_down($1)', [id]],
        ['select public.staff_remove($1)', [staffPerson]]
      ]) {
        await expect(t.asAnon(sql, args)).rejects.toThrow(/permission denied/);
      }
      // Refused creation made no invite, and no refused call changed a row.
      expect(await count()).toBe(before);
      const states = await t.q(
        'select status, count(*)::int n from public.staff_invites group by status order by status'
      );
      expect(states.rows).toEqual([
        { status: 'open', n: 1 },
        { status: 'waiting', n: 1 }
      ]);
      const grants = await t.q("select count(*)::int n from public.guild_grants where grant_type = 'site_admin'");
      expect(grants.rows[0].n).toBe(1);
    });
  });

  it('a Staff member cannot accept a link', async () => {
    await withTxn(async (t) => {
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'support');
      await expect(t.asUser(SITE_ADMIN, 'select public.staff_accept_invite($1)', [code])).rejects.toThrow(
        /already Staff/
      );
    });
  });
});

describe('removing', () => {
  it('removes a person who never linked Discord, but never the Owner or the last Admin', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      const ids = (await t.asUser(SITE_ADMIN, "select person_id, rank from public.staff_list() where kind = 'staff'"))
        .rows;
      const owner = ids.find((r) => r.rank === 'owner').person_id;
      const admin = ids.find((r) => r.rank === 'admin').person_id;
      await expect(t.asUser(ADMIN.uid, 'select public.staff_remove($1)', [owner])).rejects.toThrow(
        /Owner cannot be removed/
      );
      await expect(t.asUser(SITE_ADMIN, 'select public.staff_remove($1)', [owner])).rejects.toThrow(
        /Owner cannot be removed/
      );
      await t.asUser(SITE_ADMIN, 'select public.staff_remove($1)', [admin]);
      expect((await t.asUser(ADMIN.uid, 'select public.is_staff() as s')).rows[0].s).toBe(false);
      // The Owner is left alone, so removing "the last admin" is not reachable; the old route agrees.
      await expect(t.asUser(SITE_ADMIN, "select public.admin_revoke_site_admin('discord-site-admin')")).rejects.toThrow(
        /Owner cannot be removed/
      );
    });
  });
});

describe('merging two people', () => {
  it("linking Discord moves the Battle.net person's Staff rank to the person kept", async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000c4';
      const discord = 'staff-ranks-merge';
      // The Battle.net sign-in and its person, then Staff granted to it.
      await q(
        `insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values ($1, '{"provider":"battlenet"}', '{}')`,
        [uid]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ('bn-1', $1::uuid, '{}'::jsonb, 'battlenet', now(), now(), now())`,
        [uid]
      );
      // The seed's Owner is a different person; give this one a Moderator rank.
      const own = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
      await q(
        "insert into public.guild_grants (person_id, guild_id, grant_type, staff_rank) values ($1, (select min(id) from public.guilds), 'site_admin', 'moderator')",
        [own]
      );
      // The same human is already listed by Discord id, holding nothing.
      const listed = (await q('select public.person_for_discord_id($1) as id', [discord])).rows[0].id;
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ($1::text, $2::uuid, jsonb_build_object('sub', $2::text, 'provider_id', $1::text), 'discord', now(), now(), now())`,
        [discord, uid]
      );
      const grants = await q(
        "select person_id, staff_rank from public.guild_grants where person_id in ($1, $2) and grant_type = 'site_admin'",
        [own, listed]
      );
      expect(grants.rows).toEqual([{ person_id: listed, staff_rank: 'moderator' }]);
      expect((await q('select 1 from public.people where id = $1', [own])).rows).toHaveLength(0);
    });
  });
});

describe('the table guard', () => {
  it('an Admin cannot update or delete the Owner row, or hand out a rank, with plain writes', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      await expect(t.asUser(ADMIN.uid, "delete from public.guild_grants where staff_rank = 'owner'")).rejects.toThrow(
        /Owner cannot be removed/
      );
      await expect(
        t.asUser(ADMIN.uid, "update public.guild_grants set staff_rank = 'admin' where staff_rank = 'owner'")
      ).rejects.toThrow(/through an invite/);
      await expect(
        t.asUser(
          ADMIN.uid,
          "update public.guild_grants set staff_rank = 'owner' where grant_type = 'site_admin' and staff_rank is null"
        )
      ).rejects.toThrow(/through an invite/);
      expect((await t.asUser(SITE_ADMIN, 'select public.staff_rank() as r')).rows[0].r).toBe('owner');
    });
  });
});

describe('a Moderator is not a site admin anywhere', () => {
  it('the recruiting checks and resolve_person agree', async () => {
    await withTxn(async (t) => {
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'moderator');
      await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code]);
      const id = (await t.q("select id from public.staff_invites where status = 'waiting'")).rows[0].id;
      await t.asUser(SITE_ADMIN, 'select public.staff_approve($1)', [id]);
      const person = (await t.q('select id from public.people where discord_id = $1', [NEWBIE.discord])).rows[0].id;
      expect((await t.q('select public.recruit_actor_access(1, $1) as a', [person])).rows[0].a).toBeNull();
      const me = (await t.asUser(NEWBIE.uid, 'select public.resolve_person($1) as r', [NEWBIE.discord])).rows[0].r;
      expect(me.site_admin).toBe(false);
      const owner = (await t.q("select person_id from public.guild_grants where staff_rank = 'owner'")).rows[0]
        .person_id;
      expect((await t.q('select public.recruit_actor_access(1, $1) as a', [owner])).rows[0].a).toBe('manage');
    });
  });
});

describe('linking Discord as a guild Owner', () => {
  it('moves the Owner rank and its officer grant to the person kept', async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000c5';
      const discord = 'staff-ranks-guild-owner';
      await q(
        `insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values ($1, '{"provider":"battlenet"}', '{}')`,
        [uid]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ('bn-2', $1::uuid, '{}'::jsonb, 'battlenet', now(), now(), now())`,
        [uid]
      );
      const own = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
      // The Battle.net person is the guild's Owner (the officer grant follows by trigger).
      await q('delete from public.guild_ranks where rank = $1', ['owner']);
      await q(
        "insert into public.guild_ranks (guild_id, person_id, rank) values ((select min(id) from public.guilds), $1, 'owner')",
        [own]
      );
      const listed = (await q('select public.person_for_discord_id($1) as id', [discord])).rows[0].id;
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ($1::text, $2::uuid, jsonb_build_object('sub', $2::text, 'provider_id', $1::text), 'discord', now(), now(), now())`,
        [discord, uid]
      );
      expect((await q('select rank from public.guild_ranks where person_id = $1', [listed])).rows).toEqual([
        { rank: 'owner' }
      ]);
      expect(
        (await q("select 1 from public.guild_grants where person_id = $1 and grant_type = 'guild_officer'", [listed]))
          .rows
      ).toHaveLength(1);
      expect((await q('select 1 from public.people where id = $1', [own])).rows).toHaveLength(0);
    });
  });
});

describe('linking Discord when both people hold a guild rank', () => {
  it('keeps the guild Owner, on the person kept', async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000c6';
      const discord = 'staff-ranks-guild-owner-2';
      await q(
        `insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values ($1, '{"provider":"battlenet"}', '{}')`,
        [uid]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ('bn-3', $1::uuid, '{}'::jsonb, 'battlenet', now(), now(), now())`,
        [uid]
      );
      const own = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
      const guild = (await q('select min(id) as id from public.guilds')).rows[0].id;
      const listed = (await q('select public.person_for_discord_id($1) as id', [discord])).rows[0].id;
      await q('delete from public.guild_ranks where rank = $1', ['owner']);
      await q(
        "insert into public.guild_ranks (guild_id, person_id, rank) values ($1, $2, 'member'), ($1, $3, 'owner')",
        [guild, listed, own]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ($1::text, $2::uuid, jsonb_build_object('sub', $2::text, 'provider_id', $1::text), 'discord', now(), now(), now())`,
        [discord, uid]
      );
      const owner = await q('select person_id from public.guild_ranks where guild_id = $1 and rank = $2', [
        guild,
        'owner'
      ]);
      expect(owner.rows).toEqual([{ person_id: listed }]);
      const grant = await q("select 1 from public.guild_grants where person_id = $1 and grant_type = 'guild_officer'", [
        listed
      ]);
      expect(grant.rows).toHaveLength(1);
    });
  });
});

describe('review follow-ups', () => {
  it('an Admin cannot move a ranked row to another person with a plain update', async () => {
    await withTxn(async (t) => {
      await withAdmin(t);
      const code = await makeInvite(t.asUser, SITE_ADMIN, 'moderator');
      await insertDiscordUser(t.q, NEWBIE.uid, NEWBIE.discord);
      await t.asUser(NEWBIE.uid, 'select public.staff_accept_invite($1)', [code]);
      const id = (await t.q("select id from public.staff_invites where status = 'waiting'")).rows[0].id;
      await t.asUser(SITE_ADMIN, 'select public.staff_approve($1)', [id]);
      const other = (await t.q('select public.person_for_discord_id($1) as id', [OTHER.discord])).rows[0].id;
      await expect(
        t.asUser(ADMIN.uid, "update public.guild_grants set person_id = $1 where staff_rank = 'moderator'", [other])
      ).rejects.toThrow(/through an invite/);
    });
  });

  it('a missing rank is refused plainly', async () => {
    await withTxn(async (t) => {
      await expect(t.asUser(SITE_ADMIN, 'select public.staff_make_invite(null)')).rejects.toThrow(/not a rank/);
    });
  });

  it('linking Discord never demotes: an Admin joining a Moderator person stays an Admin', async () => {
    await withTxn(async ({ q }) => {
      const uid = '00000000-0000-0000-0000-0000000000c7';
      const discord = 'staff-ranks-keep-higher';
      await q(
        `insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values ($1, '{"provider":"battlenet"}', '{}')`,
        [uid]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ('bn-4', $1::uuid, '{}'::jsonb, 'battlenet', now(), now(), now())`,
        [uid]
      );
      const own = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
      const listed = (await q('select public.person_for_discord_id($1) as id', [discord])).rows[0].id;
      await q(
        "insert into public.guild_grants (person_id, guild_id, grant_type, staff_rank) values ($1, (select min(id) from public.guilds), 'site_admin', 'admin'), ($2, (select min(id) from public.guilds), 'site_admin', 'moderator')",
        [own, listed]
      );
      await q(
        `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values ($1::text, $2::uuid, jsonb_build_object('sub', $2::text, 'provider_id', $1::text), 'discord', now(), now(), now())`,
        [discord, uid]
      );
      const rows = await q(
        "select person_id, staff_rank from public.guild_grants where grant_type = 'site_admin' and person_id in ($1, $2)",
        [own, listed]
      );
      expect(rows.rows).toEqual([{ person_id: listed, staff_rank: 'admin' }]);
    });
  });
});
