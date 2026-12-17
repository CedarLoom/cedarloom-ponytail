#!/usr/bin/env node
// Entrypoint for `cedarloom ext run ponytail boards`.
import { buildBoardsView } from '../lib/boards.mts';

const MAX_STDIN_BYTES = 64 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readBoundedStdin(): Promise<string> {
  if (process.stdin.isTTY) return Promise.resolve('');
  return new Promise((resolveStdin, rejectStdin) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    process.stdin.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      bytes += buf.length;
      if (bytes > MAX_STDIN_BYTES) {
        process.stdin.destroy();
        rejectStdin(new Error('stdin exceeds 64 KiB limit'));
        return;
      }
      chunks.push(buf);
    });
    process.stdin.on('end', () => { resolveStdin(Buffer.concat(chunks).toString('utf8')); });
    process.stdin.on('error', () => { rejectStdin(new Error('failed to read stdin')); });
  });
}

function validateSettingsStdin(raw: string): void {
  if (!raw.trim()) return;
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed)) throw new Error('stdin settings must be a JSON object');
}

async function main(): Promise<number> {
  const command = process.argv[2] ?? '';
  if (command !== 'boards') {
    process.stderr.write('usage: ponytail.mts boards\n');
    return 2;
  }
  validateSettingsStdin(await readBoundedStdin());
  process.stdout.write(`${JSON.stringify(buildBoardsView(process.env))}\n`);
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
