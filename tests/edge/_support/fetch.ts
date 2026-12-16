// A recording fetch (#1006): stores every call and answers from a scripted
// queue, so "posted exactly once with this body" is one assertion and a
// scripted 429 reaches the branch that only a network could otherwise.
export type FetchCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
};

// A Warcraft Logs points read (#1592) is answered at once and is neither
// recorded nor taken from the queue, so the scripted replies and the call
// counts a test asserts are about the calls it means. Each read says 40
// points more were spent than the one before, from 100.
export function recordingFetch(queue: Response[] = []) {
  const calls: FetchCall[] = [];
  let reads = 0;
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const req = new Request(input, init);
    const body = await req.text();
    if (body.includes('rateLimitData')) {
      const spent = 100 + 40 * reads++;
      return new Response(
        JSON.stringify({
          data: { rateLimitData: { limitPerHour: 1000, pointsSpentThisHour: spent, pointsResetIn: 1800 } }
        })
      );
    }
    calls.push({ url: req.url, method: req.method, headers: Object.fromEntries(req.headers), body: body || null });
    const next = queue.shift();
    if (!next) throw new Error('recordingFetch: no scripted response left for ' + req.url);
    return next;
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

// What Discord answers a webhook post with: 204 and no body.
export function discordNoContent(): Response {
  return new Response(null, { status: 204 });
}

export function discordError(status: number, text = ''): Response {
  return new Response(text, { status });
}

// What Discord answers the bot's read of a channel with (#1087).
export function discordChannel(guildId: string): Response {
  return new Response(JSON.stringify({ guild_id: guildId }), { status: 200 });
}
