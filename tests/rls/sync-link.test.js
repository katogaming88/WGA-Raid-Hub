// Linking the Sync app (#1452): one-time codes bound to a PKCE-style
// challenge, device keys stored hashed, and the teams a key may act for read
// from the account's ranks on every call.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { withTxn, OFFICER_T1, RAIDER_T1 } from './helpers.js';

const VERIFIER = 'a-long-random-secret-the-sync-app-keeps-to-itself-0123456789';
const challengeOf = (v) => createHash('sha256').update(v).digest('base64url');
const CHALLENGE = challengeOf(VERIFIER);

async function link(asUser, asRole, uid = OFFICER_T1, verifier = VERIFIER) {
  const code = (
    await asUser(uid, "select public.create_sync_link_code($1, 'KATO', 'Windows') as c", [challengeOf(verifier)])
  ).rows[0].c;
  return { code, service: asRole('service_role', null) };
}

// Each test starts with no linked devices, whatever an earlier local run left.
const fresh = (q) => q('delete from public.sync_devices');

const redeem = async (service, code, verifier = VERIFIER) =>
  (await service('select public.redeem_sync_link_code($1, $2) as r', [code, verifier])).rows[0].r;
const access = async (service, key) => (await service('select public.sync_device_access($1) as a', [key])).rows[0].a;

describe('Sync app link (#1452)', () => {
  it("trades an approved code and its secret for a device key that acts for the officer's teams", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      const { code, service } = await link(asUser, asRole);
      expect(code).toMatch(/^[0-9a-f]{64}$/);
      const { key } = await redeem(service, code);
      expect(key).toMatch(/^wgas_[0-9a-f]{64}$/);
      const a = await access(service, key);
      expect(a.teams.map((t) => t.id)).toContain(1);
      // Only hashes are kept.
      const stored = await q(
        "select count(*)::int as n from public.sync_devices where key_hash = sha256(convert_to($1, 'UTF8'))",
        [key]
      );
      expect(stored.rows[0].n).toBe(1);
      const plain = await q(
        "select count(*)::int as n from public.sync_devices where encode(key_hash, 'escape') like '%' || $1 || '%'",
        [key]
      );
      expect(plain.rows[0].n).toBe(0);
    });
  });

  it('refuses a reused code, an expired code and a wrong secret, and a wrong secret uses the code up', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      let { code, service } = await link(asUser, asRole);
      await redeem(service, code);
      expect(await redeem(service, code)).toEqual({ error: 'expired' });

      ({ code } = await link(asUser, asRole));
      expect(await redeem(service, code, 'not-the-secret')).toEqual({ error: 'wrong_secret' });
      expect(await redeem(service, code)).toEqual({ error: 'expired' });

      ({ code } = await link(asUser, asRole));
      await q("update public.sync_link_codes set expires_at = now() - interval '1 second' where used_at is null");
      expect(await redeem(service, code)).toEqual({ error: 'expired' });

      expect(await redeem(service, 'no-such-code')).toEqual({ error: 'expired' });
    });
  });

  it('refuses an unknown or unlinked key', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      const { code, service } = await link(asUser, asRole);
      const { key } = await redeem(service, code);
      expect(await access(service, 'wgas_unknown')).toBeNull();
      const [device] = (await asUser(OFFICER_T1, 'select * from public.my_sync_devices()')).rows;
      expect(device).toMatchObject({ name: 'KATO', system: 'Windows' });
      expect(device.last_used_at).toBeNull();
      await asUser(OFFICER_T1, 'select public.unlink_sync_device($1)', [device.id]);
      expect(await access(service, key)).toBeNull();
      expect((await asUser(OFFICER_T1, 'select * from public.my_sync_devices()')).rows).toEqual([]);
    });
  });

  it('drops a team on the next call once the officer is no longer on its loot council', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      const { code, service } = await link(asUser, asRole);
      const { key } = await redeem(service, code);
      expect((await access(service, key)).teams.map((t) => t.id)).toContain(1);
      await q("update public.team_members set rank = 'raider' where auth_user_id = $1 and team_id = 1", [OFFICER_T1]);
      expect((await access(service, key)).teams.map((t) => t.id)).not.toContain(1);
    });
  });

  it('drops the team on the next call once the officer leaves it', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      const { code, service } = await link(asUser, asRole);
      const { key } = await redeem(service, code);
      await q('update public.team_members set archived_at = now() where auth_user_id = $1 and team_id = 1', [
        OFFICER_T1
      ]);
      expect((await access(service, key)).teams.map((t) => t.id)).not.toContain(1);
    });
  });

  it("gives a raider's key no teams, and nobody can unlink someone else's device", async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      const { code, service } = await link(asUser, asRole, RAIDER_T1);
      const { key } = await redeem(service, code);
      expect((await access(service, key)).teams).toEqual([]);
      const [device] = (await asUser(RAIDER_T1, 'select * from public.my_sync_devices()')).rows;
      await expect(asUser(OFFICER_T1, 'select public.unlink_sync_device($1)', [device.id])).rejects.toThrow(
        /not linked to your account/
      );
      expect((await asUser(OFFICER_T1, 'select * from public.my_sync_devices()')).rows).toEqual([]);
    });
  });

  it('refuses a challenge it cannot read, and a signed-out caller', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      await expect(
        asUser(OFFICER_T1, "select public.create_sync_link_code('short', 'KATO', 'Windows')")
      ).rejects.toThrow(/cannot read/);
      await expect(
        asRole('anon', null)("select public.create_sync_link_code($1, 'KATO', 'Windows')", [CHALLENGE])
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('keeps the tables and the key functions away from clients', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      await fresh(q);
      for (const sql of [
        'select * from public.sync_devices',
        'select * from public.sync_link_codes',
        "select public.redeem_sync_link_code('x', 'y')",
        "select public.sync_device_access('x')"
      ]) {
        await expect(asUser(OFFICER_T1, sql)).rejects.toThrow(/permission denied/);
        await expect(asRole('anon', null)(sql)).rejects.toThrow(/permission denied/);
      }
    });
  });
});
