import { lstatSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { debtOf, githubOf, type DebtEntry } from './debt.mts';
import { sessionsOf } from './sessions.mts';

export const PUBLIC_BENCHMARK_URL = 'https://ponytail.dev/#benchmark';
// Where the pinned package writes board.html without XDG_CONFIG_HOME; the board-folder setting names another folder.
export const DEFAULT_BOARD_FOLDER = '~/.config/ponytail/band';
// The oldest shortcuts a project card lists.
const LISTED = 5;
// The published benchmark of the pinned package (its ponytail-gain skill): each figure against the same agent without ponytail.
// shortcut: copied from the package's text, as the extension runs without node_modules; update them with the pin.
const GAIN = [
  { label: 'Lines of code', value: '-53%' },
  { label: 'Output tokens', value: '-45%' },
  { label: 'Cost', value: '-26%' },
  { label: 'Time', value: '-41%' },
] as const;

export type CardButton =
  | { readonly label: string; readonly url: string }
  | { readonly label: string; readonly copy: string }
  | { readonly label: string; readonly action: string };

export interface Card {
  readonly title: string;
  readonly detail?: string;
  readonly stats?: readonly { readonly label: string; readonly value: string | number }[];
  readonly items?: readonly { readonly label: string; readonly detail?: string; readonly url?: string }[];
  readonly buttons?: readonly CardButton[];
}

export interface BoardsView {
  readonly cards: readonly Card[];
}

/** A watched repository with its clone, as CedarLoom passes it. */
export interface Repo {
  readonly repo: string;
  readonly clone: string;
}

/** True for a board folder the setting accepts: an absolute path, or one under HOME written as `~/...`. */
export function isBoardFolder(folder: string): boolean {
  return folder.startsWith('/') || folder.startsWith('~/');
}

/** The board's path in folder, with `~/` resolved against HOME; null when that needs a HOME that is not set or not absolute. */
export function boardPath(env: Readonly<Record<string, string | undefined>>, folder: string): string | null {
  if (!folder.startsWith('~/')) return join(folder, 'board.html');
  const home = env['HOME'];
  if (typeof home !== 'string' || home.length === 0 || !isAbsolute(home)) return null;
  return join(home, folder.slice(2), 'board.html');
}

export function isRegularFile(filePath: string): boolean {
  try {
    return lstatSync(filePath).isFile();
  } catch {
    return false;
  }
}

function boardCard(path: string | null): Card {
  if (path === null) return { title: 'Local task board', detail: 'HOME is not set, so the board folder cannot be found.' };
  const ready = isRegularFile(path);
  return {
    title: 'Local task board',
    detail: ready ? 'Ready: the board of your agent sessions.' : 'Not generated yet: the band writes it as your agents work.',
    buttons: [
      ...(ready ? [{ label: 'Open board', action: 'open-board' }] : []),
      { label: 'Copy link', copy: pathToFileURL(path).href },
    ],
  };
}

const benchmarkCard: Card = {
  title: 'Public benchmark',
  detail: 'Ponytail 5 against the same agent without it: 39 tasks, 5 runs each.',
  stats: GAIN,
  buttons: [{ label: 'Open benchmark', url: PUBLIC_BENCHMARK_URL }],
};

const dayOf = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);

// A shortcut as a card's item, linked to its line on GitHub where the clone's origin is there.
const itemOf = (entry: DebtEntry, github: string | null) => ({
  label: `${entry.file}:${entry.line}`,
  detail: entry.text,
  ...(github === null ? {} : { url: `${github}/blob/HEAD/${entry.file.split('/').map(encodeURIComponent).join('/')}#L${entry.line}` }),
});

// A watched repository's card and its count of shortcuts: the oldest shortcuts, and its band sessions where the band keeps any;
// a clone git cannot read shows why, and counts none.
function projectCard({ repo, clone }: Repo, band: string | null): { card: Card; shortcuts: number } {
  try {
    const debt = debtOf(clone);
    const github = githubOf(clone);
    const sessions = band === null ? null : sessionsOf(band, basename(clone));
    const [oldest] = debt;
    const card: Card = {
      title: repo,
      detail: oldest === undefined ? 'No shortcuts deferred.' : `The oldest from ${dayOf(oldest.time)}; the ${Math.min(debt.length, LISTED)} oldest:`,
      stats: [
        { label: 'Shortcuts', value: debt.length },
        ...(sessions === null ? [] : [{ label: 'Sessions', value: sessions.count }, { label: 'Session cost', value: `$${sessions.costUsd.toFixed(2)}` }]),
      ],
      items: debt.slice(0, LISTED).map((entry) => itemOf(entry, github)),
      buttons: github === null ? [] : [{ label: 'Open on GitHub', url: github }],
    };
    return { card, shortcuts: debt.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { card: { title: repo, detail: `Not read: ${message.split('\n')[0] ?? ''}` }, shortcuts: 0 };
  }
}

/**
 * The boards view: the local board, the public benchmark, and a card per watched repository CedarLoom passes, the one with
 * the most shortcuts first.
 */
export function buildBoardsView(env: Readonly<Record<string, string | undefined>>, folder: string, repos: readonly Repo[]): BoardsView {
  const path = boardPath(env, folder);
  const band = path === null ? null : dirname(path);
  const projects = repos.length === 0
    ? [{ title: 'Projects', detail: 'No watched repository has a clone yet: CedarLoom lists each one it watches here.' }]
    : repos.map((repo) => projectCard(repo, band)).toSorted((a, b) => b.shortcuts - a.shortcuts).map(({ card }) => card);
  return { cards: [boardCard(path), benchmarkCard, ...projects] };
}
