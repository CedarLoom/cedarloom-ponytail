import { lstatSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PUBLIC_BENCHMARK_URL = 'https://ponytail.dev/#benchmark';
// Where the pinned package writes board.html without XDG_CONFIG_HOME; the board-folder setting names another folder.
export const DEFAULT_BOARD_FOLDER = '~/.config/ponytail/band';

export interface BoardItem {
  readonly label: string;
  readonly detail: string;
}

export interface BoardsViewData {
  readonly items: readonly [BoardItem, BoardItem];
}

/** True for a board folder the setting accepts: an absolute path, or one under HOME written as `~/...`. */
export function isBoardFolder(folder: string): boolean {
  return folder.startsWith('/') || folder.startsWith('~/');
}

/** The board's path in folder, with `~/` resolved against HOME; null when that needs a HOME that is not set or not absolute. */
export function resolveLocalBoardPath(env: Readonly<Record<string, string | undefined>>, folder: string): string | null {
  if (!folder.startsWith('~/')) return join(folder, 'board.html');
  const home = env['HOME'];
  if (typeof home !== 'string' || home.length === 0 || !isAbsolute(home)) return null;
  return join(home, folder.slice(2), 'board.html');
}

function isRegularFile(filePath: string): boolean {
  try {
    return lstatSync(filePath).isFile();
  } catch {
    return false;
  }
}

export function buildBoardsView(
  env: Readonly<Record<string, string | undefined>>,
  folder: string = DEFAULT_BOARD_FOLDER,
): BoardsViewData {
  const localPath = resolveLocalBoardPath(env, folder);
  const localItem: BoardItem = localPath === null
    ? { label: 'Local task board (HOME not set)', detail: join(folder, 'board.html') }
    : {
        label: isRegularFile(localPath) ? 'Local task board (ready)' : 'Local task board (not generated yet)',
        detail: pathToFileURL(localPath).href,
      };
  return {
    items: [
      localItem,
      { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
    ],
  };
}
