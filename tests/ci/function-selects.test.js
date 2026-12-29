// Every column an Edge Function reads by name exists (#2353). The function
// tests run on made-up rows, so a wrong column name there agrees with itself
// and the read only fails in production, where nobody sees it.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const FUNCTIONS = 'supabase/functions';
const tables = new Map(
  JSON.parse(readFileSync('dbdoc/schema.json', 'utf8')).tables.map((t) => [
    t.name.replace(/^public\./, ''),
    new Set(t.columns.map((c) => c.name))
  ])
);

// Splits 'id, teams!inner(name, guilds(name))' at the commas outside brackets.
function parts(list) {
  const out = [''];
  let depth = 0;
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) out.push('');
    else out[out.length - 1] += ch;
  }
  return out.map((p) => p.trim()).filter(Boolean);
}

// The columns of one select list that its table does not have. A name before
// a colon is what the result calls it; '::text' is a cast
// and '->' reaches into a JSON column.
export function missingColumns(table, list) {
  const columns = tables.get(table);
  if (!columns) return [`${table} (no such table)`];
  return parts(list).flatMap((part) => {
    const joined = /^(?:\w+:)?(\w+)(?:!\w+)*\s*\(([\s\S]*)\)$/.exec(part);
    if (joined) return missingColumns(joined[1], joined[2]);
    const column = part.replace(/^\w+:(?!:)/, '').replace(/(::|->).*$/, '');
    return column === '*' || columns.has(column) ? [] : [`${table}.${column}`];
  });
}

const files = readdirSync(FUNCTIONS, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.ts'));
const reads = files.flatMap((file) => {
  const source = readFileSync(join(FUNCTIONS, file), 'utf8');
  return [...source.matchAll(/\.from\(\s*'(\w+)'\s*\)\s*\.select\(\s*(['"`])([^'"`$]*)\2/g)].map((m) => ({
    file: file.replaceAll('\\', '/'),
    table: m[1],
    list: m[3]
  }));
});

describe('the columns Edge Functions read', () => {
  it('spots a wrong column, on the table and on a joined one', () => {
    expect(missingColumns('teams', 'slug, guilds(slug)')).toEqual(['guilds.slug']);
    expect(missingColumns('teams', 'id, nope, guilds!inner(url_key)')).toEqual(['teams.nope']);
  });

  it('finds the reads at all', () => {
    expect(reads.length).toBeGreaterThan(50);
  });

  it.each(reads)('$file: $table ($list)', ({ table, list }) => {
    expect(missingColumns(table, list)).toEqual([]);
  });
});
