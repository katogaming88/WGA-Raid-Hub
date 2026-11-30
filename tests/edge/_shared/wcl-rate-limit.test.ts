// The Warcraft Logs points log (#1592): reading rateLimitData, the line it
// writes, and that a read that goes wrong never breaks the run it measures.
import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { measured, rateLimitLine, readRateLimit } from '../../../supabase/functions/_shared/wcl-rate-limit.ts';

const reply = (spent: number) => ({
  data: { rateLimitData: { limitPerHour: 1000, pointsSpentThisHour: spent, pointsResetIn: 90 } }
});

// Console lines written while `run` goes, put back after.
async function logged(run: () => Promise<unknown>): Promise<string[]> {
  const lines: string[] = [];
  const original = console.log;
  console.log = (...args: unknown[]) => void lines.push(args.join(' '));
  try {
    await run();
  } catch {
    // the caller asserts on the lines, and the throw is its own test
  } finally {
    console.log = original;
  }
  return lines;
}

Deno.test('reads the hour as spent, limit and seconds to reset; anything else is null', async () => {
  assertEquals(await readRateLimit(() => Promise.resolve(reply(120))), { spent: 120, limit: 1000, resetIn: 90 });
  for (const bad of [null, {}, { data: {} }, { data: { rateLimitData: { limitPerHour: 1000 } } }]) {
    assertEquals(await readRateLimit(() => Promise.resolve(bad)), null);
  }
  assertEquals(await readRateLimit(() => Promise.reject(new Error('network down'))), null);
});

Deno.test('the line says what the hour stands at and what the run used', () => {
  const at = (spent: number) => ({ spent, limit: 1000, resetIn: 90 });
  assertEquals(
    rateLimitLine('refreshPerformance team 1', at(100), at(340)),
    'wcl points: refreshPerformance team 1: 340 of 1000 an hour spent, this run used about 240, resets in 90s'
  );
  assertEquals(rateLimitLine('x', null, at(340)), 'wcl points: x: 340 of 1000 an hour spent, resets in 90s');
  assertEquals(rateLimitLine('x', at(100), null), 'wcl points: x: not readable');
});

Deno.test('measured logs the hour before and after the run, and returns what the run returns', async () => {
  const reads = [reply(100), reply(340)];
  let result: unknown;
  const lines = await logged(async () => {
    result = await measured(
      'a run',
      () => Promise.resolve(reads.shift()),
      () => Promise.resolve('done')
    );
  });
  assertEquals(result, 'done');
  assertEquals(lines, ['wcl points: a run: 340 of 1000 an hour spent, this run used about 240, resets in 90s']);
});

Deno.test('measured still logs when the run throws, and the run keeps its own error', async () => {
  const reads = [reply(100), reply(130)];
  let error: unknown;
  const lines = await logged(async () => {
    await assertRejects(
      () =>
        measured(
          'a failing run',
          () => Promise.resolve(reads.shift()),
          () => Promise.reject(new Error('boom'))
        ),
      Error,
      'boom'
    ).catch((e) => (error = e));
  });
  assertEquals(error, undefined);
  assertEquals(lines.length, 1);
});

Deno.test('a points read that fails does not stop the run: it logs "not readable"', async () => {
  const lines = await logged(async () => {
    assertEquals(
      await measured(
        'quiet',
        () => Promise.reject(new Error('down')),
        () => Promise.resolve(7)
      ),
      7
    );
  });
  assertEquals(lines, ['wcl points: quiet: not readable']);
});
