// The production side of viserio: supabase-js behind the ViserioDb interface
// handler.ts reads through (#1006). The only module that imports supabase-js.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Deps, ViserioDb } from './handler.ts';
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
      check(await db().from('team_viserio_keys').update({ blocked_until: until }).eq('team_id', teamId));
    },
    async saveKey(teamId, apiKey, groupId, groupName, personId) {
      check(
        await db().rpc('save_team_viserio_key', {
          p_team_id: teamId,
          p_api_key: apiKey,
          p_group_id: groupId,
          p_group_name: groupName,
          p_added_by: personId
        })
      );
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
    async queueTeam(teamId) {
      check(await db().rpc('viserio_queue_team', { p_team_id: teamId }));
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
        .select('team_member_id, viserio_member_id')
        .eq('team_id', teamId);
      if (error) throw new Error(error.message);
      return data as Array<{ team_member_id: number; viserio_member_id: string }>;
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
        await db()
          .from('team_viserio_keys')
          .update(
            error === null
              ? { last_sent_at: now(), last_error: null, last_error_at: null, sending_until: null, send_claim: null }
              : {
                  last_error: error,
                  last_error_at: now(),
                  sending_until: null,
                  send_claim: null,
                  ...(blockedUntil ? { blocked_until: blockedUntil } : {})
                }
          )
          .eq('team_id', teamId)
          .eq('send_claim', claim)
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
