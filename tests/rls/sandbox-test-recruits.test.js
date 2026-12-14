// #2065 (20261209131902_sandbox_test_recruits.sql): the Sandbox team gets three
// made-up recruits, one at each stage, and nothing is added anywhere else. Each
// test runs the migration file itself inside one rolled-back transaction.
import { readFileSync } from 'node:fs';
import { describe, it, expect, afterAll } from 'vitest';
import { pool, withTxn } from './helpers.js';

afterAll(() => pool.end());

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261209131902_sandbox_test_recruits.sql', import.meta.url),
  'utf8'
);

const names = async (q, team) =>
  (await q('select name_realm, status from public.recruit_applications where team_id = $1 order by name_realm', [team]))
    .rows;

describe('the Sandbox test recruits', () => {
  it('adds one recruit at each stage to the Sandbox team, and a second run adds nothing', async () => {
    await withTxn(async ({ q }) => {
      const guild = (await q('select guild_id from public.teams where id = 1')).rows[0].guild_id;
      const { id } = (
        await q("insert into public.teams (name, guild_id, slug) values ('Sandbox', $1, 'sandbox') returning id", [
          guild
        ])
      ).rows[0];
      await q(MIGRATION);
      await q(MIGRATION);
      expect(await names(q, id)).toEqual([
        { name_realm: 'Joinedtest-Sandbox', status: 'joined' },
        { name_realm: 'Testrecruit-Sandbox', status: 'waiting_on_officers' },
        { name_realm: 'Trialtest-Sandbox', status: 'on_trial' }
      ]);
      const notes = await q(
        `select count(*)::int as n from public.recruit_notes n
           join public.recruit_applications a on a.id = n.application_id where a.team_id = $1`,
        [id]
      );
      expect(notes.rows[0].n).toBe(3);
    });
  });

  it("adds nothing to another guild's team keyed sandbox", async () => {
    await withTxn(async ({ q }) => {
      const g = (await q("insert into public.guilds (name, url_key) values ('Other', 'other-guild') returning id"))
        .rows[0].id;
      const { id } = (
        await q("insert into public.teams (name, guild_id, slug) values ('Sandbox', $1, 'sandbox') returning id", [g])
      ).rows[0];
      await q(MIGRATION);
      expect(await names(q, id)).toEqual([]);
    });
  });

  it('adds nothing to any other team', async () => {
    await withTxn(async ({ q }) => {
      const before = (await q('select count(*)::int as n from public.recruit_applications')).rows[0].n;
      await q(MIGRATION);
      expect((await q('select count(*)::int as n from public.recruit_applications')).rows[0].n).toBe(before);
    });
  });
});
