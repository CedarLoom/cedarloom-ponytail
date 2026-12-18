import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { buildBoardsView, DEFAULT_BOARD_FOLDER } from '../lib/boards.mts';
import { openFile } from '../lib/open.mts';

function withTempHome(fn: (home: string) => void): void {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'cedarloom-ponytail-boards-')));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function writeBoard(home: string): string {
  const bandDir = join(home, '.config', 'ponytail', 'band');
  mkdirSync(bandDir, { recursive: true });
  const boardFile = join(bandDir, 'board.html');
  writeFileSync(boardFile, '<!doctype html><title>board</title>\n');
  return boardFile;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// The cards a run of boards printed.
function cardsOf(stdout: unknown): Record<string, unknown>[] {
  const parsed: unknown = JSON.parse(String(stdout));
  assert.ok(isRecord(parsed) && Array.isArray(parsed['cards']));
  return parsed['cards'].filter(isRecord);
}

function run(home: string, args: readonly string[], settings = '{}\n'): ReturnType<typeof spawnSync> {
  return spawnSync(process.execPath, ['bin/ponytail.mts', ...args], {
    encoding: 'utf8',
    input: settings,
    env: { PATH: process.env['PATH'] ?? '', HOME: home },
  });
}

await test('the board card offers Open board and its link while board.html is a regular file, else its link only', () => {
  withTempHome((home) => {
    const boardFile = join(home, '.config', 'ponytail', 'band', 'board.html');
    const missing = buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER, []).cards[0];
    assert.deepEqual(missing?.buttons, [{ label: 'Copy link', copy: pathToFileURL(boardFile).href }]);

    mkdirSync(join(home, '.config', 'ponytail', 'band'), { recursive: true });
    writeFileSync(join(home, 'other.html'), 'x');
    symlinkSync(join(home, 'other.html'), boardFile);
    assert.equal(buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER, []).cards[0]?.buttons?.length, 1);

    rmSync(boardFile);
    writeBoard(home);
    assert.deepEqual(buildBoardsView({ HOME: home }, DEFAULT_BOARD_FOLDER, []).cards[0], {
      title: 'Local task board',
      detail: 'Ready: the board of your agent sessions.',
      buttons: [
        { label: 'Open board', action: 'open-board' },
        { label: 'Copy link', copy: pathToFileURL(boardFile).href },
      ],
    });
  });
});

await test('without HOME the board card says why and offers nothing', () => {
  assert.deepEqual(buildBoardsView({ HOME: 'relative/home' }, DEFAULT_BOARD_FOLDER, []).cards[0], {
    title: 'Local task board',
    detail: 'HOME is not set, so the board folder cannot be found.',
  });
});

function git(dir: string, args: readonly string[], date = '2026-01-02T10:00:00Z'): void {
  execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], {
    cwd: dir,
    env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_CONFIG_GLOBAL: '/dev/null' },
    stdio: 'ignore',
  });
}

// A clone of acme/app with three shortcuts in two commits and one in an untracked file, and a band ledger of two sessions.
function project(home: string): string {
  const clone = join(home, 'work', 'app');
  mkdirSync(join(clone, 'src dir'), { recursive: true });
  git(clone, ['init', '-q', '-b', 'main']);
  git(clone, ['remote', 'add', 'origin', 'git@github.com:acme/app.git']);
  writeFileSync(join(clone, 'src dir', 'cache.ts'), 'const a = 1;\n// shortcut: one process only, lock it when two run\n');
  writeFileSync(join(clone, 'run.py'), '# ponytail: first 100 rows, page when more\n/* not a marker: keyboard shortcut: ctrl+k */\n');
  git(clone, ['add', '-A']);
  git(clone, ['commit', '-q', '-m', 'one']);
  writeFileSync(join(clone, 'list.ts'), 'x;\n/* shortcut: no retry, retry when the API flakes */\n');
  git(clone, ['add', '-A']);
  git(clone, ['commit', '-q', '-m', 'two'], '2026-03-04T10:00:00Z');
  writeFileSync(join(clone, 'draft.ts'), '// shortcut: untracked, not listed\n');
  const band = join(home, '.config', 'ponytail', 'band');
  mkdirSync(band, { recursive: true });
  writeFileSync(join(band, 'app.csv'), 'key,started,project,name,cost_usd,turns\na,2026-12-01 10:00,app,"Fix it, then ""ship""",1.25,3\nb,2026-12-02 10:00,app,Plain,2.5,1\n');
  return clone;
}

await test('boards prints a card per watched repository: its shortcuts, the oldest first and linked on GitHub, and its band sessions', () => {
  withTempHome((home) => {
    const clone = project(home);
    const empty = join(home, 'work', 'empty');
    mkdirSync(empty, { recursive: true });
    git(empty, ['init', '-q', '-b', 'main']);
    git(empty, ['remote', 'add', 'origin', 'https://gitlab.com/acme/empty.git']);
    const repos = [
      { repo: 'acme/empty', clone: empty },
      { repo: 'acme/app', clone },
      { repo: 'acme/gone', clone: join(home, 'work', 'gone') },
    ];
    const result = run(home, ['boards', JSON.stringify({ repos })]);
    assert.equal(result.status, 0, String(result.stderr));
    const cards = cardsOf(result.stdout);
    assert.deepEqual(cards.map(({ title }) => title), ['Local task board', 'Public benchmark', 'acme/app', 'acme/empty', 'acme/gone']);
    assert.deepEqual(cards[2], {
      title: 'acme/app',
      detail: 'The oldest from 2026-01-02; the 3 oldest:',
      stats: [
        { label: 'Shortcuts', value: 3 },
        { label: 'Sessions', value: 2 },
        { label: 'Session cost', value: '$3.75' },
      ],
      items: [
        { label: 'run.py:1', detail: 'ponytail: first 100 rows, page when more', url: 'https://github.com/acme/app/blob/HEAD/run.py#L1' },
        { label: 'src dir/cache.ts:2', detail: 'shortcut: one process only, lock it when two run', url: 'https://github.com/acme/app/blob/HEAD/src%20dir/cache.ts#L2' },
        { label: 'list.ts:2', detail: 'shortcut: no retry, retry when the API flakes', url: 'https://github.com/acme/app/blob/HEAD/list.ts#L2' },
      ],
      buttons: [{ label: 'Open on GitHub', url: 'https://github.com/acme/app' }],
    });
    assert.deepEqual(cards[3], { title: 'acme/empty', detail: 'No shortcuts deferred.', stats: [{ label: 'Shortcuts', value: 0 }], items: [], buttons: [] });
    assert.match(JSON.stringify(cards[4]), /"detail":"Not read: /);
  });
});

await test('boards without watched repositories shows a projects card that says so', () => {
  withTempHome((home) => {
    const result = run(home, ['boards']);
    assert.equal(result.status, 0, String(result.stderr));
    assert.deepEqual(cardsOf(result.stdout)[2], {
      title: 'Projects',
      detail: 'No watched repository has a clone yet: CedarLoom lists each one it watches here.',
    });
  });
});

await test('boards refuses repositories that are not an owner/repo and an absolute clone', () => {
  withTempHome((home) => {
    for (const repos of [[{ repo: 'acme', clone: '/x' }], [{ repo: 'acme/app', clone: 'x' }], 'acme/app']) {
      const result = run(home, ['boards', JSON.stringify({ repos })]);
      assert.equal(result.status, 1);
    }
  });
});

await test('the board-folder setting names the folder, ~/ under HOME, and a relative one is refused', () => {
  withTempHome((home) => {
    const result = run(home, ['boards'], '{"board-folder":"~/boards/band"}\n');
    assert.equal(result.status, 0);
    assert.deepEqual(cardsOf(result.stdout)[0]?.['buttons'], [{ label: 'Copy link', copy: pathToFileURL(join(home, 'boards', 'band', 'board.html')).href }]);
    const relative = run(home, ['boards'], '{"board-folder":"boards/band"}\n');
    assert.equal(relative.status, 1);
    assert.match(String(relative.stderr), /board-folder must be an absolute path or start with ~\//);
  });
});

await test('open-board refuses a board not generated yet', () => {
  withTempHome((home) => {
    const result = run(home, ['open-board']);
    assert.equal(result.status, 1);
    assert.match(String(result.stderr), /no board at .*board\.html yet/);
  });
});

await test('openFile resolves when the opener exits 0 and fails when it exits otherwise or cannot start', async () => {
  await openFile({ command: process.execPath, args: ['-e', 'process.exit(0)'] });
  await assert.rejects(openFile({ command: process.execPath, args: ['-e', 'process.exit(3)'] }), /failed \(exit 3\)/);
  await assert.rejects(openFile({ command: 'no-such-opener-here', args: [] }), /did not start/);
});

await test('bin/ponytail.mts exits 2 on an unknown command', () => {
  const result = spawnSync(process.execPath, ['bin/ponytail.mts', 'unknown'], { encoding: 'utf8', input: '{}\n' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage: ponytail\.mts boards/);
});
