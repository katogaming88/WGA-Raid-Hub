// Closing signups puts the declared mains on the roster and takes the raiders
// who did not sign up off it (#1467, part of #1342): preview_signup_promotion()
// says by name what would happen, and promote_season_signups() does exactly
// that in one transaction, or refuses. Each case mints its own team and
// season (seedTeam, seedSeason).
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool, withTxn, seedTeam, seedMember, seedPlayer, seedSeason, rowLockModes, SITE_ADMIN } from './helpers.js';

afterAll(() => pool.end());

const name = (label) => `${label}${randomUUID().slice(0, 6)}-Illidan`;

const personOf = async (q, memberId) =>
  (await q('select person_id from public.team_members where id = $1', [memberId])).rows[0].person_id;

// The signer's own saved character, which a signup has to name to put a new one
// on the roster (#2366).
async function saveCharacter(q, personId, nameRealm) {
  const [charName, realm] = nameRealm.split('-');
  await q(
    `insert into public.characters (person_id, blizzard_id, name, realm, realm_slug, class_name, spec_name, level)
     values ($1, $2, $3, $4, lower($4), 'Mage', 'Frost', 90)`,
    [personId, Math.floor(Math.random() * 1e9), charName, realm]
  );
}

// A signup as declare_season_signup() leaves it: the signer's person and the
// character's name, pending.
async function declared(q, teamId, season, memberId, nameRealm, status = 'pending') {
  const personId = await personOf(q, memberId);
  await saveCharacter(q, personId, nameRealm);
  const { rows } = await q(
    `insert into public.season_signups (team_id, season, person_id, signup_name_realm, class_spec_id, status)
     values ($1, $2, $3, $4, 1, $5) returning id`,
    [teamId, season, personId, nameRealm, status]
  );
  return rows[0].id;
}

// One of each group on a fresh team. Returns the ids and names the cases read.
async function scene(q) {
  const team = await seedTeam(q);
  const season = `promo-${randomUUID().slice(0, 8)}`;
  await seedSeason(q, season, `Season ${season}`);
  const t = team.teamId;
  const n = {
    stay: name('Stay'),
    old: name('Old'),
    next: name('Next'),
    first: name('First'),
    outsider: name('Outsider'),
    twoA: name('TwoA'),
    twoB: name('TwoB'),
    third: name('Third'),
    gone: name('Gone'),
    quiet: name('Quiet')
  };
  const swapper = await seedMember(q, { teamId: t });
  const newcomer = await seedMember(q, { teamId: t });
  const twoMains = await seedMember(q, { teamId: t });
  const quiet = await seedMember(q, { teamId: t });

  const stayId = await seedPlayer(q, { memberId: team.raider.memberId, nameRealm: n.stay });
  const oldId = await seedPlayer(q, { memberId: swapper.memberId, nameRealm: n.old });
  const twoAId = await seedPlayer(q, { memberId: twoMains.memberId, nameRealm: n.twoA });
  const twoBId = await seedPlayer(q, { memberId: twoMains.memberId, nameRealm: n.twoB });
  const goneId = await seedPlayer(q, { teamId: t, nameRealm: n.gone });
  const quietId = await seedPlayer(q, { memberId: quiet.memberId, nameRealm: n.quiet });

  const joiner = (await seedTeam(q)).raider.memberId;
  const signups = {
    stay: await declared(q, t, season, team.raider.memberId, n.stay),
    swap: await declared(q, t, season, swapper.memberId, n.next),
    first: await declared(q, t, season, newcomer.memberId, n.first),
    skipped: await declared(q, t, season, twoMains.memberId, n.third),
    // In the guild through another of its teams (#2366), and new to this one.
    join: await declared(q, t, season, joiner, n.outsider, 'approved')
  };
  return {
    team,
    season,
    n,
    signups,
    joiner: await personOf(q, joiner),
    ids: { stayId, oldId, twoAId, twoBId, goneId, quietId },
    quiet
  };
}

const preview = async (asUser, uid, s) =>
  (await asUser(uid, 'select public.preview_signup_promotion($1, $2) as p', [s.team.teamId, s.season])).rows[0].p;

const promote = (asUser, uid, s, expected, archive) =>
  asUser(uid, 'select public.promote_season_signups($1, $2, $3, $4)', [s.team.teamId, s.season, expected, archive]);

const player = async (q, nameRealm, teamId) =>
  (await q('select * from public.players where team_id = $1 and name_realm = $2', [teamId, nameRealm])).rows[0];

describe('preview_signup_promotion()', () => {
  it('lists each group by name', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      expect(p.expected).toMatch(/^[0-9a-f]{32}$/);
      expect(p.stays).toEqual([{ signup_id: s.signups.stay, player_id: s.ids.stayId, name_realm: s.n.stay }]);
      expect(p.swaps).toEqual([
        { signup_id: s.signups.swap, name_realm: s.n.next, from_player_id: s.ids.oldId, from_name_realm: s.n.old }
      ]);
      expect(p.first_mains).toEqual([{ signup_id: s.signups.first, name_realm: s.n.first }]);
      expect(p.joins).toEqual([{ signup_id: s.signups.join, name_realm: s.n.outsider }]);
      expect(p.skipped).toEqual([
        { signup_id: s.signups.skipped, name_realm: s.n.third, reason: 'several_characters' }
      ]);
      expect(p.archives.map((a) => a.player_id).sort()).toEqual([s.ids.goneId, s.ids.quietId].sort());
    });
  });

  it("counts a current-site signup's swap-from character as signed up", async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('update public.season_signups set swap_from_name_realm = $1 where id = $2', [s.n.gone, s.signups.join]);
      const p = await preview(asUser, s.team.leader.uid, s);
      expect(p.archives.map((a) => a.player_id)).toEqual([s.ids.quietId]);
      expect(p.swaps.map((x) => x.from_player_id).sort()).toEqual([s.ids.oldId, s.ids.goneId].sort());
    });
  });

  it("never swaps a current-site signup from someone else's character", async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      // The outsider's typed swap names the raider's own character, which the
      // raider signed up to stay on.
      await q('update public.season_signups set swap_from_name_realm = $1 where id = $2', [s.n.stay, s.signups.join]);
      const p = await preview(asUser, s.team.leader.uid, s);
      expect(p.swaps.map((x) => x.from_player_id)).toEqual([s.ids.oldId]);
      expect(p.joins.map((x) => x.signup_id)).toEqual([s.signups.join]);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect((await player(q, s.n.stay, s.team.teamId)).archived_at).toBeNull();
    });
  });

  it('skips two signups that would swap from the same character', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const guildmate = (await seedTeam(q)).raider.memberId;
      const second = await declared(q, s.team.teamId, s.season, guildmate, name('Second'));
      await q('update public.season_signups set swap_from_name_realm = $1 where id = any ($2)', [
        s.n.gone,
        [s.signups.join, second]
      ]);
      const p = await preview(asUser, s.team.leader.uid, s);
      expect(
        p.skipped
          .filter((x) => x.reason === 'character_taken')
          .map((x) => x.signup_id)
          .sort()
      ).toEqual([s.signups.join, second].sort());
      expect(p.swaps.map((x) => x.from_player_id)).toEqual([s.ids.oldId]);
    });
  });

  // #2366: a signup goes on the roster with nobody approving it, so the
  // signer has to be in the guild when signups close, not only on the day
  // they signed up.
  it('leaves a signer who is not in the guild for an officer, and promotes nothing of theirs', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const removed = await seedMember(q, { teamId: s.team.teamId });
      const left = await declared(q, s.team.teamId, s.season, removed.memberId, name('Left'), 'approved');
      await q('update public.team_members set archived_at = now() where id = $1', [removed.memberId]);
      // A signup with no account on it can't be shown to be a member's. This
      // one names the swapper's old character, which must not hold them up.
      const unknown = (
        await q(
          `insert into public.season_signups (team_id, season, signup_name_realm, class_spec_id, status, swap_from_name_realm)
           values ($1, $2, $3, 1, 'pending', $4) returning id`,
          [s.team.teamId, s.season, s.n.old, s.n.old]
        )
      ).rows[0].id;
      const p = await preview(asUser, s.team.leader.uid, s);
      expect(
        p.skipped
          .filter((x) => x.reason === 'not_in_guild')
          .map((x) => x.signup_id)
          .sort()
      ).toEqual([left, unknown].sort());
      expect(p.swaps.map((x) => x.signup_id)).toEqual([s.signups.swap]);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      const { rows } = await q('select status from public.season_signups where id = any ($1) order by status', [
        [left, unknown]
      ]);
      expect(rows.map((r) => r.status)).toEqual(['approved', 'pending']);
      const m = await q('select archived_at from public.team_members where id = $1', [removed.memberId]);
      expect(m.rows[0].archived_at).toBeInstanceOf(Date);
    });
  });

  // #2366: the owner of a character put on the roster unclaimed joins the
  // team at their next Battle.net sign-in, so a raider could bring in a
  // stranger by naming the stranger's character.
  it("leaves a signup naming a character that isn't the signer's own", async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const theirs = name('Theirs');
      const uid = (await q('select auth_user_id from public.people where id = $1', [s.joiner])).rows[0].auth_user_id;
      await q('update public.season_signups set auth_user_id = $1 where id = $2', [uid, s.signups.join]);
      await asUser(uid, "select public.update_own_signup($1, $2, 'Mage', 'Frost')", [s.signups.join, theirs]);
      const swapped = name('Swapped');
      await q('update public.season_signups set signup_name_realm = $1 where id = $2', [swapped, s.signups.swap]);

      const p = await preview(asUser, s.team.leader.uid, s);
      expect(
        p.skipped
          .filter((x) => x.reason === 'not_their_character')
          .map((x) => x.signup_id)
          .sort()
      ).toEqual([s.signups.join, s.signups.swap].sort());
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect(await player(q, theirs, s.team.teamId)).toBeUndefined();
      expect(await player(q, swapped, s.team.teamId)).toBeUndefined();
      expect((await player(q, s.n.old, s.team.teamId)).archived_at).toBeNull();
    });
  });

  it('is refused to a plain officer and allowed to a site admin', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await expect(preview(asUser, s.team.officer.uid, s)).rejects.toThrow(/Not authorized/);
      expect((await preview(asUser, SITE_ADMIN, s)).stays).toHaveLength(1);
    });
  });
});

describe('promote_season_signups()', () => {
  it('does it all in one go, archiving only the ticked characters, and closes signups', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('insert into public.team_seasons (team_id, season_code, signups_open) values ($1, $2, true)', [
        s.team.teamId,
        s.season
      ]);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, [s.ids.goneId]);

      const { rows: statuses } = await q('select id, status from public.season_signups where team_id = $1', [
        s.team.teamId
      ]);
      const status = Object.fromEntries(statuses.map((r) => [r.id, r.status]));
      expect(status[s.signups.stay]).toBe('added');
      expect(status[s.signups.swap]).toBe('added');
      expect(status[s.signups.first]).toBe('added');
      expect(status[s.signups.join]).toBe('added');
      expect(status[s.signups.skipped]).toBe('pending');

      expect((await player(q, s.n.next, s.team.teamId)).archived_at).toBeNull();
      expect((await player(q, s.n.old, s.team.teamId)).archived_at).toBeInstanceOf(Date);
      expect((await player(q, s.n.first, s.team.teamId)).is_trial).toBe(true);
      expect((await player(q, s.n.gone, s.team.teamId)).archived_at).toBeInstanceOf(Date);
      expect((await player(q, s.n.quiet, s.team.teamId)).archived_at).toBeNull();
      expect((await player(q, s.n.twoA, s.team.teamId)).archived_at).toBeNull();

      const { rows: reasons } = await q('select reason, detail from public.removal_reasons where player_id = $1', [
        s.ids.goneId
      ]);
      expect(reasons).toEqual([{ reason: 'no_signup', detail: `Season ${s.season}` }]);

      const { rows: ts } = await q(
        'select signups_open from public.team_seasons where team_id = $1 and season_code = $2',
        [s.team.teamId, s.season]
      );
      expect(ts[0].signups_open).toBe(false);
    });
  });

  it('applies the Trial and backup flags an officer set on the signup', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('update public.season_signups set is_trial = false, is_backup_healer = true where id = $1', [
        s.signups.first
      ]);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect(await player(q, s.n.first, s.team.teamId)).toMatchObject({ is_trial: false, is_backup_healer: true });
    });
  });

  // #1871: a character change left blank keeps the old character's Trial.
  it.each([
    { label: 'a raider who is not a Trial stays off it', oldTrial: false, signup: null, expected: false },
    { label: 'a raider who is a Trial stays one', oldTrial: true, signup: null, expected: true },
    { label: "an officer's tick wins over the old character", oldTrial: false, signup: true, expected: true },
    { label: "an officer's untick wins over the old character", oldTrial: true, signup: false, expected: false }
  ])('on a character change, $label (#1871)', async ({ oldTrial, signup, expected }) => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('update public.players set is_trial = $1 where id = $2', [oldTrial, s.ids.oldId]);
      await q('update public.season_signups set is_trial = $1 where id = $2', [signup, s.signups.swap]);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect((await player(q, s.n.next, s.team.teamId)).is_trial).toBe(expected);
      // A first main, leaving no character, still starts as a Trial.
      expect((await player(q, s.n.first, s.team.teamId)).is_trial).toBe(true);
    });
  });

  it("a swap named on the signup (swap_from_name_realm) keeps that character's Trial too (#1871)", async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('update public.players set is_trial = false where id = $1', [s.ids.goneId]);
      await q('update public.season_signups set swap_from_name_realm = $1 where id = $2', [s.n.gone, s.signups.join]);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect((await player(q, s.n.outsider, s.team.teamId)).is_trial).toBe(false);
    });
  });

  it('refuses a stale preview and changes nothing', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      await declared(q, s.team.teamId, s.season, s.quiet.memberId, s.n.quiet);
      await expect(promote(asUser, s.team.leader.uid, s, p.expected, [s.ids.goneId])).rejects.toThrow(
        /changed since the preview/
      );
      expect((await player(q, s.n.gone, s.team.teamId)).archived_at).toBeNull();
      const { rows } = await q(
        "select count(*)::int as n from public.season_signups where team_id = $1 and status = 'added'",
        [s.team.teamId]
      );
      expect(rows[0].n).toBe(0);
    });
  });

  it('refuses a character to archive that the preview did not list', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      await expect(promote(asUser, s.team.leader.uid, s, p.expected, [s.ids.stayId])).rejects.toThrow(
        /not one the preview lists/
      );
      expect((await player(q, s.n.stay, s.team.teamId)).archived_at).toBeNull();
    });
  });

  // The 14-day rule (#648) is gone (#1717): a leader closes signups whenever
  // they choose, months ahead or before Blizzard dates the season.
  it('closes any time, even before the season is dated', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      await q('update public.seasons set starts_at = null, ends_at = null where code = $1', [s.season]);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      expect(await player(q, s.n.first, s.team.teamId)).toBeTruthy();
    });
  });

  it("is refused to a plain officer, another team's leader and a signed-out caller, changing nothing", async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      const s = await scene(q);
      const other = await seedTeam(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      await expect(promote(asUser, s.team.officer.uid, s, p.expected, [])).rejects.toThrow(/Not authorized/);
      await expect(promote(asUser, other.leader.uid, s, p.expected, [])).rejects.toThrow(/Not authorized/);
      await expect(
        asAnon('select public.promote_season_signups($1, $2, $3, $4)', [s.team.teamId, s.season, p.expected, []])
      ).rejects.toThrow(/permission denied/);
      expect((await player(q, s.n.old, s.team.teamId)).archived_at).toBeNull();
      expect(await player(q, s.n.next, s.team.teamId)).toBeUndefined();
    });
  });

  it('holds every membership on the team and the signups before it touches a character', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      // The kept non-signer's membership: only step 2 reaches it.
      expect(await rowLockModes(q, 'team_members', s.quiet.memberId)).toContain('For Share');
      expect(await rowLockModes(q, 'season_signups', s.signups.skipped)).toContain('For Update');
    });
  });

  // A Remove landing mid-promotion waits instead of being undone by the
  // stays add (#1607): every active character is held before the plan is read.
  it('holds the active characters on the team, so a Remove waits for it to finish', async () => {
    await withTxn(async ({ q, asUser }) => {
      const s = await scene(q);
      const p = await preview(asUser, s.team.leader.uid, s);
      await promote(asUser, s.team.leader.uid, s, p.expected, []);
      // The kept non-signer's character: only the new hold reaches it. (A
      // stays character is rewritten by its add, so its row shows the add.)
      expect(await rowLockModes(q, 'players', s.ids.quietId)).toContain('For No Key Update');
    });
  });
});

describe('"Did not sign up" (no_signup)', () => {
  it('is a reason Remove and Archive Member take', async () => {
    await withTxn(async ({ q, asUser }) => {
      const team = await seedTeam(q);
      const playerId = await seedPlayer(q, { memberId: team.raider.memberId });
      await asUser(team.officer.uid, 'select public.archive_player($1, $2, $3)', [playerId, 'no_signup', 'MID2']);
      const member = await seedMember(q, { teamId: team.teamId });
      await asUser(team.officer.uid, 'select public.archive_team_member($1, $2, $3, $4)', [
        team.teamId,
        member.memberId,
        'no_signup',
        null
      ]);
      const { rows } = await q(
        "select count(*)::int as n from public.removal_reasons where team_id = $1 and reason = 'no_signup'",
        [team.teamId]
      );
      expect(rows[0].n).toBe(2);
    });
  });
});
