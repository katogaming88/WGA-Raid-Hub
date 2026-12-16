// boe-webhook (#746): the BoE Found submit card posts here after
// submit_boe_found succeeds, replacing the Google Form -> Apps Script ->
// relay bot hop. The bot posts every team's report in the channel their guild
// picked on Guild settings (#1087), and the call site is fire-and-forget: the
// RPC insert is the write of record and this is a best-effort notification.
//
// It takes a row id and reads the row (#956). It used to post its request
// body, and the card is a public unauthenticated form, so whatever reached
// this endpoint is what the guild channel printed. boe_items.found_posted_at
// is the one-post-per-row claim: taken before the post, so a replay or a race
// announces a find once, and cleared again if Discord refuses it.
//
// Plain content since #926, in the sold post's skeleton so the two read as
// one pair rather than as two bots:
//
//   ## BoE Found
//   **Finder:** Aeliana-Illidan
//   **Team:** Phoenix
//   **Item:** Hero - __Voidglass Cloak__ 2/6
//   **Note:** dropped off the second boss
//   **Finder's cut:** Donating to the guild
//
// It was an embed until #926, and a mention inside an embed never notifies.
// In plain content it would, so allowed_mentions is load bearing rather than
// decorative. The note is still raider text once it is on the row, so both
// sanitisers below stay.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { type BoeChannel, boeId, NO_CHANNEL, postBoe, sourceOf } from '../_shared/boe-post.ts';
import { marker, resolveBot } from '../_shared/discord-destination.ts';
import { truncate } from '../_shared/discord-text.ts';
import { VERSION } from './version.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-WGA-Version',
  'X-WGA-Version': VERSION
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

// Every value but the note goes on a line that opens with its own bold label,
// so a newline inside one would end that line and start a new one nobody
// wrote deliberately.
function oneLine(s: unknown) {
  return String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Discord reads a heading as one to three '#' followed by a space at the start
// of a line, and a quote as '>', '>>' or '>>>' followed by one. The note is
// the one field that keeps its line breaks, so it is the one that could open a
// heading reading as this post's own. Stripped in a loop, because '# > text'
// is two markers on one line.
//
// '#1' is deliberately left alone: it is not a heading to Discord, and eating
// that '#' would take a word out of somebody's note. '-#' (subtext) is left
// for the same reason it is safe to leave: it renders small, which cannot
// forge structure.
function stripBlockMarkers(s: string) {
  return s
    .split('\n')
    .map((line) => {
      let out = line;
      let prev = '';
      while (out !== prev) {
        prev = out;
        out = out.replace(/^[ \t]*(?:#{1,3}|>{1,3})[ \t]/, '');
      }
      return out;
    })
    .join('\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  let claimTaken = false;
  let db: SupabaseClient<any> | null = null;
  let numericId = 0;

  const releaseClaim = async () => {
    if (!claimTaken || !db) return;
    const { error } = await db.from('boe_items').update({ found_posted_at: null }).eq('id', numericId);
    if (error) console.error('boe-webhook could not release the claim on ' + numericId + ':', error.message);
  };

  try {
    const id = boeId((await req.json())?.id);
    if (id === null) {
      return jsonResponse({ success: false, error: 'Missing id' }, 400);
    }
    numericId = id;

    // Who posts it is the resolver's call (#1081): the bot on production, the
    // test webhook on a local stack.
    const dest = resolveBot(Deno.env);
    if (dest.kind === 'skip') {
      if (dest.reason) console.warn('boe-found: skipped, ' + dest.reason);
      return jsonResponse({ success: true, skipped: true, ...(dest.reason ? { reason: dest.reason } : {}) });
    }

    db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: row, error: rowError } = await db
      .from('boe_items')
      .select('id, team_id, finder_name, item_name, track, upgrade_rank, note, payout_donated')
      .eq('id', numericId)
      .maybeSingle();
    if (rowError) {
      console.error('boe-webhook row read failed:', rowError.message);
      return jsonResponse({ success: false, error: 'Could not read the find' }, 500);
    }
    if (!row) {
      return jsonResponse({ success: false, error: 'No such find' }, 404);
    }

    // A second read rather than a teams(name) embed: an embed's shape depends
    // on how PostgREST reads the relationship, and nothing in CI parses this
    // file to catch getting it wrong.
    const { data: team, error: teamError } = await db
      .from('teams')
      .select('name, guild_id')
      .eq('id', row.team_id)
      .maybeSingle();
    if (teamError || !team) {
      console.error('boe-webhook team read failed:', teamError?.message ?? 'no team ' + row.team_id);
      return jsonResponse({ success: false, error: 'Could not read the find' }, 500);
    }

    // The find's own guild's channel (#1087). No channel is off, and it is
    // checked before the claim, so a find is never marked posted when it wasn't.
    let channel: BoeChannel | null = null;
    if (dest.kind === 'bot') {
      const { data: picked, error: pickedError } = await db
        .from('guild_discord_posts')
        .select('server_id, channel_id')
        .eq('guild_id', team.guild_id)
        .eq('kind', 'boe_found')
        .maybeSingle();
      if (pickedError) {
        console.error('boe-webhook channel read failed:', pickedError.message);
        return jsonResponse({ success: false, error: 'Could not read the channel' }, 500);
      }
      if (!picked) return jsonResponse({ success: true, skipped: true, reason: NO_CHANNEL });
      channel = { serverId: picked.server_id, channelId: picked.channel_id };
    }

    const rankText = row.upgrade_rank ? oneLine(row.upgrade_rank) : '';
    // Track is nullable on rows predating #865, so the chunk drops out.
    const trackText = row.track ? oneLine(row.track) : '';
    // The underline sits on the name alone, so the item is what stands out on
    // a line that already carries a track in front of it and a rank behind.
    const itemText =
      (trackText ? trackText + ' - ' : '') +
      '__' +
      truncate(oneLine(row.item_name), 200) +
      '__' +
      (rankText ? ' ' + rankText : '');

    const lines = [
      '## BoE Found',
      '**Finder:** ' + truncate(oneLine(row.finder_name) || 'Unknown', 200),
      '**Team:** ' + (oneLine(team.name) || 'Unknown'),
      '**Item:** ' + itemText
    ];

    // Sanitised, then truncated, then sanitised again. The truncation decides
    // which characters survive, so the second pass is what covers a cut that
    // leaves a marker sitting at the front of whatever line it ends on.
    if (row.note && String(row.note).trim()) {
      const noteText = stripBlockMarkers(truncate(stripBlockMarkers(String(row.note).trim()), 1024)).trim();
      if (noteText) lines.push('**Note:** ' + noteText);
    }
    // The raider's donate intent (#862), on its own line so the channel sees
    // it without reading the note.
    if (row.payout_donated === true) {
      lines.push("**Finder's cut:** Donating to the guild");
    }

    // The claim is the gate, so it sits between building the post and sending
    // it: two callers racing on one id both reach here and exactly one gets a
    // row back.
    const { data: claimed, error: claimError } = await db
      .from('boe_items')
      .update({ found_posted_at: new Date().toISOString() })
      .eq('id', numericId)
      .is('found_posted_at', null)
      .select('id');
    if (claimError) {
      console.error('boe-webhook claim failed:', claimError.message);
      return jsonResponse({ success: false, error: 'Could not claim the find' }, 500);
    }
    if (!claimed || claimed.length === 0) {
      return jsonResponse({ success: true, skipped: true, reason: 'already posted' });
    }
    claimTaken = true;

    const mark = marker(sourceOf(dest));
    if (mark) lines.unshift(mark);
    const content = lines.join('\n');

    const problem = await postBoe({ fetch: globalThis.fetch, env: Deno.env }, dest, channel, {
      content: content.length > 2000 ? content.slice(0, 1997) + '...' : content,
      // Nothing on this post pings anyone: not a user, not a role, and not
      // @everyone or @here. The finder is a character name rather than a
      // Discord id here, and the note is raider text, so there is nothing
      // this post has any business notifying.
      allowed_mentions: { parse: [] }
    });
    if (problem) {
      console.error('boe-found not posted for guild ' + team.guild_id + ': ' + problem);
      await releaseClaim();
      return jsonResponse({ success: false, error: problem });
    }

    // Once per post Discord took, never the URL.
    console.info('boe-found posted: ' + sourceOf(dest));
    return jsonResponse({ success: true });
  } catch (err) {
    console.error('boe-webhook error:', err);
    await releaseClaim();
    return jsonResponse({ success: false, error: err instanceof Error ? err.message : 'Unknown error' });
  }
});
