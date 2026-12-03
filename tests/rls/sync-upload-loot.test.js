// sync_upload_loot() (#2006): RCLootCouncil's loot history from the Sync app.
// Runs on the service role for a named person, as the `sync` Edge Function
// behind a device key calls it (#1452). It checks the person has Manage loot
// on the team, then runs upload_rclc_loot() as that person, so that function's
// own checks (the Loot Import access setting, the roster filter, duplicates)
// stay the one rule.
import { describe, it, expect } from 'vitest';
import {
  withTxn,
  seedPlayer,
  RLS_DENIED,
  OFFICER_T1,
  RAIDER_T1,
  TEAM_LEADER_T1,
  SITE_ADMIN,
  GUILD_OFFICER
} from './helpers.js';

const ON_ROSTER = 'Fixturesync-Illidan';

const row = (id, player = ON_ROSTER) => ({
  player,
  id,
  itemID: 100001,
  itemName: 'Seed Test Staff',
  instance: 'The Voidspire-Heroic',
  boss: 'Some Boss',
  date: '2026/06/22',
  time: '22:00:00'
});

const personOf = async (q, uid) =>
  (await q('select person_id from public.team_members where auth_user_id = $1 and team_id = 1', [uid])).rows[0]
    .person_id;

const send = async (service, person, team, rows) =>
  (await service('select public.sync_upload_loot($1, $2, $3::jsonb) as r', [person, team, JSON.stringify(rows)]))
    .rows[0].r;

function withRoster(fn) {
  return withTxn(async (t) => {
    await seedPlayer(t.q, { teamId: 1, nameRealm: ON_ROSTER });
    return fn({ ...t, service: t.asRole('service_role', null) });
  });
}

describe('sync_upload_loot', () => {
  it("imports a loot officer's roster entries, skips the rest, and adds nothing the second time", () =>
    withRoster(async ({ q, service }) => {
      const person = await personOf(q, OFFICER_T1);
      const rows = [row('sync-1'), row('sync-2'), row('sync-stranger', 'Someoneelse-Stormrage')];
      expect(await send(service, person, 1, rows)).toMatchObject({ inserted: 2, skipped_not_on_roster: 1 });
      expect(await send(service, person, 1, rows)).toMatchObject({ inserted: 0, skipped_duplicate: 2 });
      const n = await q(`select count(*)::int as n from public.rclc_loot where rclc_id like 'sync-%'`);
      expect(n.rows[0].n).toBe(2);
      // The audit log names the officer, as an import from the Loot Import tab would.
      const actors = await q(
        `select distinct actor_id from public.audit_log where team_id = 1 and action = 'Loot Imported (RCLC)'`
      );
      expect(actors.rows.map((r) => r.actor_id)).toEqual([OFFICER_T1]);
    }));

  it('refuses a site admin and a guild officer who are on no team of their own here', () =>
    withRoster(async ({ q, service }) => {
      for (const uid of [SITE_ADMIN, GUILD_OFFICER]) {
        const person = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
        await expect(send(service, person, 1, [row('sync-admin')])).rejects.toThrow(/Not authorized/);
      }
    }));

  it('refuses a raider, another team, an unknown person and missing arguments, the same way', () =>
    withRoster(async ({ q, service }) => {
      const officer = await personOf(q, OFFICER_T1);
      const raider = await personOf(q, RAIDER_T1);
      for (const [person, team] of [
        [raider, 1],
        [officer, 2],
        [officer, 99999],
        [99999, 1],
        [null, 1],
        [officer, null]
      ]) {
        await expect(send(service, person, team, [row('sync-refused')])).rejects.toThrow(/Not authorized/);
      }
    }));

  it('follows the team leader only Loot Import setting', () =>
    withRoster(async ({ q, service }) => {
      await q(
        `insert into public.team_settings (team_id, config) values (1, '{"lootImportAccess":"leader"}'::jsonb)
         on conflict (team_id) do update set config = public.team_settings.config || excluded.config`
      );
      const officer = await personOf(q, OFFICER_T1);
      await expect(send(service, officer, 1, [row('sync-officer')])).rejects.toThrow(/Not authorized/);
      const leader = await personOf(q, TEAM_LEADER_T1);
      expect(await send(service, leader, 1, [row('sync-leader')])).toMatchObject({ inserted: 1 });
    }));

  it('refuses an officer who loses Manage loot, and an archived team', () =>
    withRoster(async ({ q, service }) => {
      const person = await personOf(q, OFFICER_T1);
      await q("update public.team_members set rank = 'raider' where person_id = $1 and team_id = 1", [person]);
      await expect(send(service, person, 1, [])).rejects.toThrow(/Not authorized/);
      await q("update public.team_members set rank = 'officer' where person_id = $1 and team_id = 1", [person]);
      await q('update public.teams set archived_at = now() where id = 1');
      await expect(send(service, person, 1, [])).rejects.toThrow(/Not authorized/);
    }));

  it("puts the caller's identity back, after a call and after a refused one", () =>
    withRoster(async ({ q, service }) => {
      const person = Number(await personOf(q, OFFICER_T1));
      await service(`do $$
        begin
          perform set_config('request.jwt.claim.sub', '${RAIDER_T1}', true);
          perform set_config('request.jwt.claims', '{"sub":"${RAIDER_T1}"}', true);
          perform public.sync_upload_loot(${person}, 1, '[]'::jsonb);
          if current_setting('request.jwt.claim.sub', true) <> '${RAIDER_T1}' then
            raise exception 'claim.sub not put back';
          end if;
          if current_setting('request.jwt.claims', true) <> '{"sub":"${RAIDER_T1}"}' then
            raise exception 'claims not put back';
          end if;
          perform set_config('request.jwt.claim.sub', '', true);
          perform set_config('request.jwt.claims', '', true);
          begin
            perform public.sync_upload_loot(${person}, 1, '{}'::jsonb);
            raise exception 'an object should have been refused';
          exception when others then
            if sqlerrm <> 'Expected a list of loot entries' then raise; end if;
          end;
          if auth.uid() is not null then raise exception 'a user is still set'; end if;
        end $$`);
    }));

  it('is not callable by a signed-in user or a signed-out visitor', () =>
    withRoster(async ({ q, asUser, asRole }) => {
      const person = await personOf(q, OFFICER_T1);
      const sql = "select public.sync_upload_loot($1, 1, '[]'::jsonb)";
      await expect(asUser(OFFICER_T1, sql, [person])).rejects.toMatchObject({ code: RLS_DENIED });
      await expect(asRole('anon', null)(sql, [person])).rejects.toMatchObject({ code: RLS_DENIED });
    }));
});
