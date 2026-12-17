import { lstatSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PUBLIC_BENCHMARK_URL = 'https://ponytail.dev/#benchmark';
export const LOCAL_BOARD_FALLBACK = '~/.config/ponytail/band/board.html';
const LOCAL_BOARD_SEGMENTS = ['.config', 'ponytail', 'band', 'board.html'] as const;

export interface BoardItem {
  readonly label: string;
  readonly detail: string;
}

export interface BoardsViewData {
  readonly items: readonly [BoardItem, BoardItem];
}

export function resolveLocalBoardPath(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  const home = env['HOME'];
  if (typeof home !== 'string' || home.length === 0 || !isAbsolute(home)) return null;
  return join(home, ...LOCAL_BOARD_SEGMENTS);
}

function isRegularFile(filePath: string): boolean {
  try {
    return lstatSync(filePath).isFile();
  } catch {
    return false;
  }
}

export function buildBoardsView(env: Readonly<Record<string, string | undefined>> = process.env): BoardsViewData {
  const localPath = resolveLocalBoardPath(env);
  const localItem: BoardItem = localPath === null
    ? { label: 'Local task board (HOME not set)', detail: LOCAL_BOARD_FALLBACK }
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
