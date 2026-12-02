// upload_game_data() (#1440): the Sync app's upload of what only the game
// knows (vault, crests on hand, upgrade caps, sparks, bonus rolls) onto the
// roster audit's weekly row. Runs on the service role for a named person, as
// the Edge Function behind a device key will call it (#1452).
import { describe, it, expect } from 'vitest';
import { withTxn, OFFICER_T1, RAIDER_T1 } from './helpers.js';

const personOf = async (q, uid) =>
  (await q('select person_id from public.team_members where auth_user_id = $1 and team_id = 1', [uid])).rows[0]
    .person_id;

// A Wednesday 20:00 UTC a week ago: its reset Tuesday is the day before.
function lastWeek() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 7 - ((d.getUTCDay() - 3 + 7) % 7));
  d.setUTCHours(20, 0, 0, 0);
  const tuesday = new Date(d.getTime() - 86400000).toISOString().slice(0, 10);
  return { epoch: Math.floor(d.getTime() / 1000), tuesday };
}

const parts = (seen, crests = 7) => ({
  vault: { seenAt: seen, resetAt: seen + 86400, slots: [], items: [{ dbid: '1', id: 123, picked: true }] },
  crests: { seenAt: seen, data: [{ track: 'Myth', id: 3446, quantity: crests, totalEarned: 90 }] },
  upgradeCaps: { seenAt: seen, data: { Head: { character: 272, account: 276 } } },
  sparks: { seenAt: seen, data: 2 },
  bonusRolls: { season: 'MID2', rolls: [{ boss: 'Boss', time: seen - 60, kind: 'item' }] }
});

const rowOf = async (q, nameRealm, week) =>
  (
    await q(
      `select game_vault, game_crests, game_upgrade_caps, game_sparks, game_bonus_rolls
         from public.character_weeks where name_realm_key = lower($1) and week_of = $2`,
      [nameRealm, week]
    )
  ).rows[0];

describe('upload_game_data', () => {
  it("writes a team officer's relayed copies for their roster and refuses everyone else", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { epoch, tuesday } = lastWeek();
      const res = await service('select public.upload_game_data($1, $2) as r', [
        await personOf(q, OFFICER_T1),
        {
          guildData: {
            'Seedraider-Illidan': { receivedAt: epoch, data: parts(epoch) },
            'Seedhellfire-Illidan': { receivedAt: epoch, data: parts(epoch) },
            'Nobody-Nowhere': { receivedAt: epoch, data: parts(epoch) }
          }
        }
      ]);
      expect(res.rows[0].r).toEqual({
        written: ['Seedraider-Illidan'],
        refused: ['Nobody-Nowhere', 'Seedhellfire-Illidan']
      });
      const row = await rowOf(q, 'Seedraider-Illidan', tuesday);
      expect(row.game_crests).toEqual({
        seen_at: new Date(epoch * 1000).toISOString().replace('.000Z', '+00:00'),
        relayed: true,
        uploaded_by: await personOf(q, OFFICER_T1),
        data: [{ track: 'Myth', id: 3446, quantity: 7, totalEarned: 90 }]
      });
      expect(row.game_vault.data.items[0].picked).toBe(true);
      expect(row.game_upgrade_caps.data.Head.character).toBe(272);
      expect(row.game_sparks.data).toBe(2);
      expect(row.game_bonus_rolls.data.rolls).toHaveLength(1);
      expect(await rowOf(q, 'Seedhellfire-Illidan', tuesday)).toBeUndefined();
    });
  });

  it("writes a raider's own character as not relayed, and refuses a teammate's", async () => {
    await withTxn(async ({ q, asRole }) => {
      await q(
        `update public.players set team_member_id =
           (select id from public.team_members where auth_user_id = $1 and team_id = 1) where id = 1`,
        [RAIDER_T1]
      );
      const service = asRole('service_role', null);
      const { epoch, tuesday } = lastWeek();
      const res = await service('select public.upload_game_data($1, $2) as r', [
        await personOf(q, RAIDER_T1),
        { characters: { 'Seedraider-Illidan': parts(epoch), 'Seedplayertwo-Illidan': parts(epoch) } }
      ]);
      expect(res.rows[0].r).toEqual({ written: ['Seedraider-Illidan'], refused: ['Seedplayertwo-Illidan'] });
      expect((await rowOf(q, 'Seedraider-Illidan', tuesday)).game_sparks.relayed).toBe(false);
    });
  });

  it('keeps the part the game saw later, whichever upload arrives last', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const officer = await personOf(q, OFFICER_T1);
      const { epoch, tuesday } = lastWeek();
      const send = (seen, crests) =>
        service('select public.upload_game_data($1, $2)', [
          officer,
          { guildData: { 'Seedraider-Illidan': { receivedAt: seen, data: parts(seen, crests) } } }
        ]);
      await send(epoch, 9);
      await send(epoch - 3600, 3);
      expect((await rowOf(q, 'Seedraider-Illidan', tuesday)).game_crests.data[0].quantity).toBe(9);
      await send(epoch + 3600, 12);
      expect((await rowOf(q, 'Seedraider-Illidan', tuesday)).game_crests.data[0].quantity).toBe(12);
    });
  });

  it('files a value under the week it was last checked, even when it has not changed since', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { epoch, tuesday } = lastWeek();
      const old = epoch - 14 * 86400;
      const data = { crests: { seenAt: old, checkedAt: epoch, data: [{ track: 'Myth', id: 3446, quantity: 7 }] } };
      await service('select public.upload_game_data($1, $2)', [
        await personOf(q, OFFICER_T1),
        { guildData: { 'Seedraider-Illidan': { receivedAt: epoch, data } } }
      ]);
      expect((await rowOf(q, 'Seedraider-Illidan', tuesday)).game_crests.data[0].quantity).toBe(7);
    });
  });

  it('does not report an upload that changes nothing as written', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const officer = await personOf(q, OFFICER_T1);
      const { epoch } = lastWeek();
      const send = async (seen) =>
        (
          await service('select public.upload_game_data($1, $2) as r', [
            officer,
            { guildData: { 'Seedraider-Illidan': { receivedAt: seen, data: parts(seen) } } }
          ])
        ).rows[0].r.written;
      expect(await send(epoch)).toEqual(['Seedraider-Illidan']);
      expect(await send(epoch - 3600)).toEqual([]);
    });
  });

  it('skips a time the database cannot hold, and still writes the rest', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const { epoch, tuesday } = lastWeek();
      const bad = { ...parts(epoch), sparks: { seenAt: 1e20, data: 5 } };
      const res = await service('select public.upload_game_data($1, $2) as r', [
        await personOf(q, OFFICER_T1),
        { guildData: { 'Seedraider-Illidan': { receivedAt: epoch, data: bad } } }
      ]);
      expect(res.rows[0].r.written).toEqual(['Seedraider-Illidan']);
      const row = await rowOf(q, 'Seedraider-Illidan', tuesday);
      expect(row.game_sparks).toBeNull();
      expect(row.game_crests.data[0].quantity).toBe(7);
    });
  });

  it("does not count an archived roster row as the raider's own", async () => {
    await withTxn(async ({ q, asRole }) => {
      await q(
        `update public.players set archived_at = now(), team_member_id =
           (select id from public.team_members where auth_user_id = $1 and team_id = 1) where id = 2`,
        [RAIDER_T1]
      );
      const service = asRole('service_role', null);
      const { epoch } = lastWeek();
      const res = await service('select public.upload_game_data($1, $2) as r', [
        await personOf(q, RAIDER_T1),
        { characters: { 'Seedplayertwo-Illidan': parts(epoch) } }
      ]);
      expect(res.rows[0].r).toEqual({ written: [], refused: ['Seedplayertwo-Illidan'] });
    });
  });

  it('skips a part seen more than 60 days ago', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const old = Math.floor(Date.now() / 1000) - 61 * 86400;
      const res = await service('select public.upload_game_data($1, $2) as r', [
        await personOf(q, OFFICER_T1),
        { guildData: { 'Seedraider-Illidan': { receivedAt: old, data: parts(old) } } }
      ]);
      expect(res.rows[0].r).toEqual({ written: [], refused: [] });
    });
  });

  it('is not callable by a signed-in or signed-out client', async () => {
    await withTxn(async ({ asUser, asRole }) => {
      const sql = "select public.upload_game_data(1, '{}')";
      await expect(asUser(OFFICER_T1, sql)).rejects.toThrow(/permission denied/);
      await expect(asRole('anon', null)(sql)).rejects.toThrow(/permission denied/);
    });
  });
});
