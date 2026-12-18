import { execFileSync } from 'node:child_process';

// The comment marker of a deferred shortcut, as the ponytail-debt skill greps it.
const MARKER = '(#|//|/[*]) ?(shortcut|ponytail):';
const TEXT_LIMIT = 160;

export interface DebtEntry {
  readonly file: string;
  readonly line: number;
  readonly text: string;
  /** When the line was last changed, in seconds since the epoch, as git blame reads it. */
  readonly time: number;
}

/** A clone's shortcut ledger: every marker, the oldest first. */
export type Debt = readonly DebtEntry[];

// git in clone, with no fsmonitor: a repository's config could name a program for it.
function git(clone: string, args: readonly string[]): string {
  return execFileSync('git', ['-c', 'core.fsmonitor=false', '-C', clone, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

// Each tracked file's marker lines, by file: the line number and the comment after the marker.
function markers(clone: string): Map<string, { line: number; text: string }[]> {
  let out: string;
  try {
    out = git(clone, ['grep', '-z', '-n', '-I', '-E', MARKER]);
  } catch (error) {
    // git grep exits 1 when nothing matches.
    if (error !== null && typeof error === 'object' && 'status' in error && error.status === 1) return new Map();
    throw error;
  }
  const byFile = new Map<string, { line: number; text: string }[]>();
  for (const hit of out.split('\n').flatMap(hitOf)) byFile.set(hit.file, [...(byFile.get(hit.file) ?? []), hit]);
  return byFile;
}

// A line of git grep -z -n: the file, the line number and the comment from its marker on, cut to TEXT_LIMIT characters.
function hitOf(row: string): { file: string; line: number; text: string }[] {
  const [file, line, ...rest] = row.split('\0');
  if (file === undefined || line === undefined || rest.length === 0) return [];
  const comment = rest.join('\0');
  const text = comment.slice(comment.search(/(shortcut|ponytail):/)).replace(/\s*\*\/\s*$/, '').trim();
  return [{ file, line: Number(line), text: text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT - 3)}...` : text }];
}

// The author time of each of lines in file, by line number, from one blame of those lines.
function blameTimes(clone: string, file: string, lines: readonly number[]): Map<number, number> {
  const out = git(clone, ['blame', '--line-porcelain', ...lines.flatMap((line) => ['-L', `${line},+1`]), '--', file]);
  const times = new Map<number, number>();
  let at = 0;
  for (const row of out.split('\n')) {
    const header = /^[0-9a-f]{40,64} \d+ (\d+)/.exec(row);
    if (header) at = Number(header[1]);
    else if (row.startsWith('author-time ')) times.set(at, Number(row.slice('author-time '.length)));
  }
  return times;
}

/** The shortcut ledger of clone: each marker comment in a tracked file with when its line last changed, the oldest first. */
export function debtOf(clone: string): Debt {
  const entries: DebtEntry[] = [];
  for (const [file, hits] of markers(clone)) {
    const times = blameTimes(clone, file, hits.map(({ line }) => line));
    for (const { line, text } of hits) entries.push({ file, line, text, time: times.get(line) ?? 0 });
  }
  return entries.toSorted((a, b) => a.time - b.time || a.file.localeCompare(b.file) || a.line - b.line);
}

/** The https address of the GitHub repository clone's origin names, or null for an origin elsewhere. */
export function githubOf(clone: string): string | null {
  const origin = git(clone, ['remote', 'get-url', 'origin']).trim();
  const slug = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(origin)?.[1];
  return slug === undefined ? null : `https://github.com/${slug}`;
}
