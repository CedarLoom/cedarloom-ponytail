import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { buildBoardsView, DEFAULT_BOARD_FOLDER, PUBLIC_BENCHMARK_URL } from '../lib/boards.mts';

function withTempHome(fn: (home: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'cedarloom-ponytail-boards-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

await test('buildBoardsView reports ready when local board.html exists as a regular file', () => {
  withTempHome((home) => {
    const bandDir = join(home, '.config', 'ponytail', 'band');
    mkdirSync(bandDir, { recursive: true });
    const boardFile = join(bandDir, 'board.html');
    writeFileSync(boardFile, '<!doctype html><title>board</title>\n');

    const result = buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER);
    assert.deepEqual(result, {
      items: [
        { label: 'Local task board (ready)', detail: pathToFileURL(boardFile).href },
        { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
      ],
    });
  });
});

await test('buildBoardsView reports not generated yet when local board.html is absent', () => {
  withTempHome((home) => {
    const expectedPath = join(home, '.config', 'ponytail', 'band', 'board.html');
    const result = buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER);
    assert.deepEqual(result, {
      items: [
        { label: 'Local task board (not generated yet)', detail: pathToFileURL(expectedPath).href },
        { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
      ],
    });
  });
});

await test('buildBoardsView does not treat a symlinked board.html as ready', () => {
  withTempHome((home) => {
    const bandDir = join(home, '.config', 'ponytail', 'band');
    mkdirSync(bandDir, { recursive: true });
    const target = join(home, 'other.html');
    writeFileSync(target, 'x');
    const boardLink = join(bandDir, 'board.html');
    symlinkSync(target, boardLink);

    const result = buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER);
    assert.equal(result.items[0].label, 'Local task board (not generated yet)');
  });
});

await test('buildBoardsView falls back to tilde path when HOME is missing or relative', () => {
  const missing = buildBoardsView({}, DEFAULT_BOARD_FOLDER);
  assert.deepEqual(missing.items[0], {
    label: 'Local task board (HOME not set)',
    detail: '~/.config/ponytail/band/board.html',
  });

  const relative = buildBoardsView({ HOME: 'relative/home' }, DEFAULT_BOARD_FOLDER);
  assert.deepEqual(relative.items[0], {
    label: 'Local task board (HOME not set)',
    detail: '~/.config/ponytail/band/board.html',
  });
});

await test('bin/ponytail.mts boards emits valid JSON matching the list view shape', () => {
  withTempHome((home) => {
    const bandDir = join(home, '.config', 'ponytail', 'band');
    mkdirSync(bandDir, { recursive: true });
    const boardFile = join(bandDir, 'board.html');
    writeFileSync(boardFile, '<!doctype html>\n');

    const stdout = execFileSync(process.execPath, ['bin/ponytail.mts', 'boards'], {
      encoding: 'utf8',
      input: '{}\n',
      env: { PATH: process.env['PATH'] ?? '', HOME: home },
    });
    const parsed: unknown = JSON.parse(stdout);
    assert.deepEqual(parsed, {
      items: [
        { label: 'Local task board (ready)', detail: pathToFileURL(boardFile).href },
        { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
      ],
    });
  });
});

function runBoards(home: string, settings: string): ReturnType<typeof spawnSync> {
  return spawnSync(process.execPath, ['bin/ponytail.mts', 'boards'], {
    encoding: 'utf8',
    input: settings,
    env: { PATH: process.env['PATH'] ?? '', HOME: home },
  });
}

await test('the board-folder setting, as for an agent with XDG_CONFIG_HOME set, links the board in that folder', () => {
  withTempHome((home) => {
    const bandDir = join(home, 'xdg', 'ponytail', 'band');
    mkdirSync(bandDir, { recursive: true });
    const boardFile = join(bandDir, 'board.html');
    writeFileSync(boardFile, '<!doctype html>\n');

    const result = runBoards(home, `${JSON.stringify({ 'board-folder': bandDir })}\n`);
    assert.equal(result.status, 0);
    assert.deepEqual(JSON.parse(String(result.stdout)), {
      items: [
        { label: 'Local task board (ready)', detail: pathToFileURL(boardFile).href },
        { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
      ],
    });
  });
});

await test('a board-folder starting with ~/ is read under HOME', () => {
  withTempHome((home) => {
    const result = runBoards(home, '{"board-folder":"~/boards/band"}\n');
    assert.equal(result.status, 0);
    assert.deepEqual(JSON.parse(String(result.stdout)), {
      items: [
        { label: 'Local task board (not generated yet)', detail: pathToFileURL(join(home, 'boards', 'band', 'board.html')).href },
        { label: 'Public benchmark', detail: PUBLIC_BENCHMARK_URL },
      ],
    });
  });
});

await test('a relative board-folder is refused', () => {
  withTempHome((home) => {
    const result = runBoards(home, '{"board-folder":"boards/band"}\n');
    assert.equal(result.status, 1);
    assert.match(String(result.stderr), /board-folder must be an absolute path or start with ~\//);
  });
});

await test('bin/ponytail.mts exits 2 on an unknown command', () => {
  const result = spawnSync(process.execPath, ['bin/ponytail.mts', 'unknown'], {
    encoding: 'utf8',
    input: '{}\n',
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage: ponytail\.mts boards/);
});
