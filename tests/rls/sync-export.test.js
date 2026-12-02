// sync_export() (#1996): a team's priority data for the Sync app. Runs on the
// service role for a named person, as the `sync` Edge Function behind a device
// key calls it (#1452). It checks the person has Manage loot on the team, then
// runs build_rclc_sync_export() as that person, so that function's own
// view_loot check stays the one rule.
import { describe, it, expect } from 'vitest';
import { withTxn, RLS_DENIED, OFFICER_T1, RAIDER_T1, SITE_ADMIN, GUILD_OFFICER } from './helpers.js';

const personOf = async (q, uid) =>
  (await q('select person_id from public.team_members where auth_user_id = $1 and team_id = 1', [uid])).rows[0]
    .person_id;

const exportFor = async (service, person, team) =>
  (await service('select public.sync_export($1, $2) as e', [person, team])).rows[0].e;

describe('sync_export', () => {
  it("answers a loot officer's team with both tracks for the current season", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      const season = (await q('select public.current_season() as s')).rows[0].s;
      const e = await exportFor(service, person, 1);
      expect(e.formatVersion).toBe(1);
      expect(e.teamId).toBe(1);
      expect(e.season).toBe(season);
      expect(Object.keys(e.tracks).sort()).toEqual(['Hero', 'Myth']);
      expect(typeof e.writtenAt).toBe('string');
    });
  });

  it('refuses a raider, another team, an unknown person and missing arguments, the same way', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const officer = await personOf(q, OFFICER_T1);
      const raider = await personOf(q, RAIDER_T1);
      const refused = [
        [raider, 1], // no Manage loot
        [officer, 2], // not on that team
        [officer, 99999], // no such team
        [99999, 1], // no such person
        [null, 1],
        [officer, null]
      ];
      for (const [person, team] of refused) {
        await expect(service('select public.sync_export($1, $2)', [person, team])).rejects.toThrow(/Not authorized/);
      }
    });
  });

  it('refuses an officer who loses Manage loot on the next call', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      await exportFor(service, person, 1);
      await q("update public.team_members set rank = 'raider' where person_id = $1 and team_id = 1", [person]);
      await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
    });
  });

  it('refuses a team that has been archived', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      await exportFor(service, person, 1);
      await q('update public.teams set archived_at = now() where id = 1');
      await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
    });
  });

  it("puts the caller's identity back after the call", async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      // One block, so both reads sit on either side of the call.
      await service(`do $$
        declare before_claims text; after_claims text;
        begin
          before_claims := current_setting('request.jwt.claims', true);
          perform public.sync_export(${Number(person)}, 1);
          after_claims := current_setting('request.jwt.claims', true);
          if after_claims is distinct from before_claims then
            raise exception 'identity not restored: % -> %', before_claims, after_claims;
          end if;
          if auth.uid() is not null then
            raise exception 'a user is still set';
          end if;
        end $$`);
    });
  });

  it('refuses a person with no sign-in, and an archived membership', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      await exportFor(service, person, 1);

      await q('update public.team_members set archived_at = now() where person_id = $1 and team_id = 1', [person]);
      await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
      await q('update public.team_members set archived_at = null where person_id = $1 and team_id = 1', [person]);

      await exportFor(service, person, 1);
      await q('update public.people set auth_user_id = null where id = $1', [person]);
      await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
    });
  });

  it('refuses a site admin and a guild officer who are on no team of their own here', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      for (const uid of [SITE_ADMIN, GUILD_OFFICER]) {
        const person = (await q('select id from public.people where auth_user_id = $1', [uid])).rows[0].id;
        await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
      }
    });
  });

  it('refuses Manage loot without View loot, and still puts the identity back when the export raises', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      await q(
        `delete from public.team_rank_permissions
          where team_id = 1 and permission = 'view_loot'
            and rank = (select rank from public.team_members where person_id = $1 and team_id = 1)`,
        [person]
      );
      await expect(service('select public.sync_export($1, 1)', [person])).rejects.toThrow(/Not authorized/);
      // The same call caught inside one block: the export raised after the identity was set, so
      // this is the path where it must come back anyway.
      await service(`do $$
        declare before_claims text; before_sub text;
        begin
          before_claims := current_setting('request.jwt.claims', true);
          before_sub := current_setting('request.jwt.claim.sub', true);
          begin
            perform public.sync_export(${Number(person)}, 1);
            raise exception 'the export should have been refused';
          exception when others then
            if sqlerrm <> 'Not authorized' then raise; end if;
          end;
          if current_setting('request.jwt.claims', true) is distinct from before_claims
             or coalesce(current_setting('request.jwt.claim.sub', true), '') is distinct from coalesce(before_sub, '') then
            raise exception 'identity not restored after a refused export';
          end if;
          if auth.uid() is not null then raise exception 'a user is still set'; end if;
        end $$`);
    });
  });

  it('runs as the named person even when the older claim.sub setting names someone else, and puts it back', async () => {
    await withTxn(async ({ q, asRole }) => {
      const service = asRole('service_role', null);
      const person = await personOf(q, OFFICER_T1);
      // A raider has no View loot: if this setting won, the export would be refused.
      await service(`do $$
        begin
          perform set_config('request.jwt.claim.sub', '${RAIDER_T1}', true);
          perform public.sync_export(${Number(person)}, 1);
          if current_setting('request.jwt.claim.sub', true) <> '${RAIDER_T1}' then
            raise exception 'claim.sub not put back';
          end if;
        end $$`);
    });
  });

  it('is not callable by a signed-in user or a signed-out visitor', async () => {
    await withTxn(async ({ q, asUser, asRole }) => {
      const person = await personOf(q, OFFICER_T1);
      await expect(asUser(OFFICER_T1, 'select public.sync_export($1, 1)', [person])).rejects.toMatchObject({
        code: RLS_DENIED
      });
      await expect(asRole('anon', null)('select public.sync_export($1, 1)', [person])).rejects.toMatchObject({
        code: RLS_DENIED
      });
    });
  });
});
