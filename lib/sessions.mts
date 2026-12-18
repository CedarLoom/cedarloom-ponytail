import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What the band ledger measured for a project: its agent sessions and what they cost. */
export interface Sessions {
  readonly count: number;
  readonly costUsd: number;
}

// The fields of one CSV record: commas split it, outside double quotes; "" in quotes is one quote.
function fields(record: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let at = 0; at < record.length; at++) {
    const char = record[at];
    if (quoted && char === '"' && record[at + 1] === '"') {
      field += '"';
      at++;
    } else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {
      out.push(field);
      field = '';
    } else field += char;
  }
  return [...out, field];
}

/**
 * The sessions the pinned package's band ledger keeps for project in folder (`<project>.csv`, a session per line under a
 * header that names `cost_usd`), or null where it keeps none.
 */
// shortcut: a project is its folder's name, as the band names it, so two clones of one name share a ledger; key it by path once the band does.
export function sessionsOf(folder: string, project: string): Sessions | null {
  let text: string;
  try {
    text = readFileSync(join(folder, `${project}.csv`), 'utf8');
  } catch (error) {
    if (error !== null && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return null;
    throw error;
  }
  // shortcut: a line break inside a quoted field splits its record, fine while the band writes one-line names.
  const [header = '', ...records] = text.split(/\r?\n/).filter((line) => line.length > 0);
  const cost = fields(header).indexOf('cost_usd');
  if (cost === -1 || records.length === 0) return null;
  const costUsd = records.reduce((sum, record) => sum + (Number(fields(record)[cost]) || 0), 0);
  return { count: records.length, costUsd };
}
