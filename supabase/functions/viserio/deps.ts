// The production side of viserio: supabase-js behind the ViserioDb interface
// handler.ts reads through (#1006). The only module that imports supabase-js.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Deps, ViserioDb } from './handler.ts';
import type { LineupSetups } from './lineup.ts';
import type { Pending } from './viserio.ts';

function supabaseDb(): ViserioDb {
  // The caller's own token answers who they are and whether they may change
  // the team's Viserio settings. The service role does the rest: no site
  // role can read or write the Viserio tables.
  const caller = (authHeader: string) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } }
    });

  let service: SupabaseClient<any> | undefined;
  const db = () => {
    if (!service) {
      service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    }
    return service;
  };
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };
  const now = () => new Date().toISOString();

  return {
    async getUser(authHeader) {
      const {
        data: { user }
      } = await caller(authHeader).auth.getUser();
      return user ? { id: user.id } : null;
    },
    async mayManage(authHeader, teamId) {
      const { error } = await caller(authHeader).rpc('team_viserio_settings', { p_team_id: teamId });
      if (!error) return true;
      if (/Not authorized|Not signed in/.test(error.message)) return false;
      throw new Error(error.message);
    },
    async maySendLineup(authHeader, teamId) {
      const { data, error } = await caller(authHeader).rpc('team_sends_lineups_to_viserio', { p_team_id: teamId });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async lineupSetups(teamId) {
      const { data, error } = await db()
        .from('team_viserio_keys')
        .select('lineup_setups')
        .eq('team_id', teamId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { lineup_setups: LineupSetups } | null)?.lineup_setups ?? 'night';
    },
    async savedLineup(teamId, date, plan) {
      const [bosses, places] = await Promise.all([
        db()
          .from('raid_night_bosses')
          .select('encounter_id, skipped, raid_encounters(name)')
          .eq('team_id', teamId)
          .eq('raid_date', date)
          .eq('plan', plan)
          .order('position'),
        db()
          .from('raid_night_lineups')
          .select(
            'encounter_id, classes_specs(spec), characters(name_realm, spec_name), players(name_realm, classes_specs(spec))'
          )
          .eq('team_id', teamId)
          .eq('raid_date', date)
          .eq('plan', plan)
          .order('id')
      ]);
      if (bosses.error) throw new Error(bosses.error.message);
      if (places.error) throw new Error(places.error.message);
      if (!bosses.data.length) return null;
      type Spec = { spec: string } | null;
      type Place = {
        encounter_id: number;
        classes_specs: Spec;
        characters: { name_realm: string | null; spec_name: string | null } | null;
        players: { name_realm: string; classes_specs: Spec } | null;
      };
      const rows = places.data as unknown as Place[];
      return (
        bosses.data as unknown as Array<{ encounter_id: number; skipped: boolean; raid_encounters: { name: string } }>
      ).map((b) => ({
        name: b.raid_encounters.name,
        skipped: b.skipped,
        players: rows
          .filter((r) => r.encounter_id === b.encounter_id && r.players)
          .map((r) => {
            // An alt picked for the boss plays as that alt (#1580); a picked
            // spec wins over the character's own.
            const alt = r.characters?.name_realm ? r.characters : null;
            return {
              nameRealm: alt?.name_realm ?? r.players!.name_realm,
              spec: r.classes_specs?.spec ?? alt?.spec_name ?? r.players!.classes_specs?.spec ?? null
            };
          })
      }));
    },
    async ownsSetup(teamId, setupId) {
      const { data, error } = await db()
        .from('viserio_lineup_setups')
        .select('setup_id')
        .eq('team_id', teamId)
        .eq('setup_id', setupId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data !== null;
    },
    async keepSetup(teamId, setupId) {
      const { error } = await db()
        .from('viserio_lineup_setups')
        .upsert({ team_id: teamId, setup_id: setupId, fetched_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    },
    async personId(userId) {
      const { data, error } = await db().from('people').select('id').eq('auth_user_id', userId).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { id: number } | null)?.id ?? null;
    },
    async connection(teamId) {
      const { data, error } = await db().rpc('viserio_connection', { p_team_id: teamId });
      if (error) throw new Error(error.message);
      const row = data as {
        api_key: string | null;
        group_id: string;
        blocked_until: string | null;
        sending: boolean;
      } | null;
      return row?.api_key
        ? { apiKey: row.api_key, groupId: row.group_id, blockedUntil: row.blocked_until, sending: row.sending }
        : null;
    },
    async claim(teamId) {
      const { data, error } = await db().rpc('viserio_claim_send', { p_team_id: teamId });
      if (error) throw new Error(error.message);
      return (data as string | null) ?? null;
    },
    async block(teamId, until) {
      check(await db().rpc('viserio_block', { p_team_id: teamId, p_until: until }));
    },
    async replaceKey(teamId, apiKey, groupId, groupName, personId) {
      const { data, error } = await db().rpc('viserio_replace_key', {
        p_team_id: teamId,
        p_api_key: apiKey,
        p_group_id: groupId,
        p_group_name: groupName,
        p_added_by: personId
      });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async removeKey(teamId) {
      // Not while a send holds the team: the send would outlive its key.
      const { data, error } = await db()
        .from('team_viserio_keys')
        .delete()
        .eq('team_id', teamId)
        .or(`sending_until.is.null,sending_until.lt.${now()}`)
        .select('team_id');
      if (error) throw new Error(error.message);
      return (data as unknown[]).length > 0;
    },
    async queueMember(teamId, memberId) {
      check(
        await db().from('viserio_roster_queue').upsert({ team_id: teamId, team_member_id: memberId, queued_at: now() })
      );
    },
    async isMember(teamId, memberId) {
      const { data, error } = await db()
        .from('team_members')
        .select('id')
        .eq('team_id', teamId)
        .eq('id', memberId)
        .is('archived_at', null)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data !== null;
    },
    async queuedTeams() {
      const { data, error } = await db().from('viserio_roster_queue').select('team_id');
      if (error) throw new Error(error.message);
      return [...new Set((data as Array<{ team_id: number }>).map((r) => r.team_id))];
    },
    async pending(teamId) {
      const { data, error } = await db().rpc('viserio_pending', { p_team_id: teamId });
      if (error) throw new Error(error.message);
      return data as Pending[];
    },
    async links(teamId) {
      const { data, error } = await db()
        .from('viserio_member_links')
        .select('team_member_id, viserio_member_id, matched_by')
        .eq('team_id', teamId);
      if (error) throw new Error(error.message);
      return data as Array<{ team_member_id: number; viserio_member_id: string; matched_by: string }>;
    },
    async refreshLinks(teamId, members) {
      const names = new Map(members.map((m) => [m.memberId, m.displayName]));
      // ponytail: one update per link; fine at a raid team's size (30-ish).
      for (const l of await this.links(teamId)) {
        const name = names.get(l.viserio_member_id);
        const q = db().from('viserio_member_links');
        check(
          name === undefined
            ? await q.delete().eq('team_id', teamId).eq('team_member_id', l.team_member_id)
            : await q
                .update({ viserio_name: name, fetched_at: now() })
                .eq('team_id', teamId)
                .eq('team_member_id', l.team_member_id)
        );
      }
    },
    async setLink(teamId, memberId, viserioId, name, matchedBy) {
      check(
        await db().from('viserio_member_links').upsert({
          team_id: teamId,
          team_member_id: memberId,
          viserio_member_id: viserioId,
          viserio_name: name,
          matched_by: matchedBy,
          fetched_at: now()
        })
      );
    },
    async deleteLink(teamId, memberId) {
      check(await db().from('viserio_member_links').delete().eq('team_id', teamId).eq('team_member_id', memberId));
    },
    async dequeue(teamId, memberId, queuedAt) {
      check(
        await db()
          .from('viserio_roster_queue')
          .delete()
          .eq('team_id', teamId)
          .eq('team_member_id', memberId)
          .eq('queued_at', queuedAt)
      );
    },
    async finished(teamId, claim, error, blockedUntil) {
      check(
        await db().rpc('viserio_finish_send', {
          p_team_id: teamId,
          p_claim: claim,
          p_error: error,
          p_blocked_until: blockedUntil
        })
      );
    },
    async audit(teamId, userId, action, targetId, detail) {
      check(
        await db()
          .from('audit_log')
          .insert({
            team_id: teamId,
            actor_id: userId,
            action,
            target_type: targetId === null ? 'teams' : 'team_members',
            target_id: targetId ?? teamId,
            detail
          })
      );
    }
  };
}

export function productionDeps(): Deps {
  return {
    fetch: globalThis.fetch,
    db: supabaseDb(),
    cronSecret: Deno.env.get('OPTIONAL_RSVP_REMINDERS_SECRET')
  };
}
