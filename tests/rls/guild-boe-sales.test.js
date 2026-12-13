// #2021: the guild's BoE sales switch, saved by set_guild_boe_sales() for
// whoever holds Edit BoE payout settings. The seed makes GUILD_OFFICER a We Go
// Again Admin, which holds it by default; RAIDER_T1 is a Member.
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn, GUILD_OFFICER, OFFICER_T1, RAIDER_T1, TEAM_LEADER_T1 } from './helpers.js';

afterAll(() => pool.end());

const WGA = "(select id from public.guilds where url_key = 'wga')";
const boeSales = async (q) => (await q(`select boe_sales from public.guilds where id = ${WGA}`)).rows[0].boe_sales;
const audits = async (q) =>
  (await q("select action, target_type from public.audit_log where action like 'BoE Sales %' order by id")).rows;

describe('the guild BoE sales switch', () => {
  it('is on for every guild until turned off', async () => {
    await withTxn(async ({ q }) => {
      expect((await q('select distinct boe_sales from public.guilds')).rows).toEqual([{ boe_sales: true }]);
    });
  });

  it('an Admin turns it off and on, each change one audit line, a repeat none', async () => {
    await withTxn(async ({ q, asUser }) => {
      await asUser(GUILD_OFFICER, `select public.set_guild_boe_sales(${WGA}, false)`);
      expect(await boeSales(q)).toBe(false);
      await asUser(GUILD_OFFICER, `select public.set_guild_boe_sales(${WGA}, false)`);
      await asUser(GUILD_OFFICER, `select public.set_guild_boe_sales(${WGA}, true)`);
      expect(await boeSales(q)).toBe(true);
      expect(await audits(q)).toEqual([
        { action: 'BoE Sales Off', target_type: 'guilds' },
        { action: 'BoE Sales On', target_type: 'guilds' }
      ]);
    });
  });

  it('refuses a team officer, a team leader, a raider and a signed-out caller', async () => {
    await withTxn(async ({ q, asUser, asAnon }) => {
      for (const uid of [OFFICER_T1, TEAM_LEADER_T1, RAIDER_T1]) {
        await expect(asUser(uid, `select public.set_guild_boe_sales(${WGA}, false)`)).rejects.toThrow(/Not authorized/);
      }
      await expect(asAnon(`select public.set_guild_boe_sales(${WGA}, false)`)).rejects.toThrow(/permission denied/);
      await expect(asUser(GUILD_OFFICER, 'select public.set_guild_boe_sales(-1, false)')).rejects.toThrow(
        /Not authorized/
      );
      expect(await boeSales(q)).toBe(true);
    });
  });

  it("refuses WGA's Admin on another guild", async () => {
    await withTxn(async ({ q, asUser }) => {
      const other = (await q("insert into public.guilds (name, url_key) values ('Other', 'other-guild') returning id"))
        .rows[0].id;
      await expect(asUser(GUILD_OFFICER, 'select public.set_guild_boe_sales($1, false)', [other])).rejects.toThrow(
        /Not authorized/
      );
      expect((await q('select boe_sales from public.guilds where id = $1', [other])).rows).toEqual([
        { boe_sales: true }
      ]);
      expect(await audits(q)).toEqual([]);
    });
  });
});
