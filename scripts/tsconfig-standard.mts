// Fails when a tracked tsconfig misses the strict TypeScript standard: strict with no strict flag turned off, plus required checks.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ResolvedTsConfig {
  readonly compilerOptions?: Readonly<Record<string, unknown>>;
  readonly references?: readonly unknown[];
  readonly files?: readonly unknown[];
  readonly include?: readonly unknown[];
}

const REQUIRED_FLAGS = ['strict', 'noUncheckedIndexedAccess', 'noImplicitOverride', 'noFallthroughCasesInSwitch'] as const;
const STRICT_FLAGS = [
  'alwaysStrict',
  'noImplicitAny',
  'noImplicitThis',
  'strictBindCallApply',
  'strictBuiltinIteratorReturn',
  'strictFunctionTypes',
  'strictNullChecks',
  'strictPropertyInitialization',
  'useUnknownInCatchVariables',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseJson(raw: string): unknown {
  return JSON.parse(raw);
}

function toResolvedTsConfig(value: unknown, file: string): ResolvedTsConfig {
  if (!isRecord(value)) throw new Error(`${file}: expected JSON object from tsc --showConfig`);
  const compilerOptions = isRecord(value['compilerOptions']) ? value['compilerOptions'] : undefined;
  const references = Array.isArray(value['references']) ? value['references'] : undefined;
  const files = Array.isArray(value['files']) ? value['files'] : undefined;
  const include = Array.isArray(value['include']) ? value['include'] : undefined;
  return {
    ...(compilerOptions ? { compilerOptions } : {}),
    ...(references ? { references } : {}),
    ...(files ? { files } : {}),
    ...(include ? { include } : {}),
  };
}

export function checkResolvedConfig(file: string, config: ResolvedTsConfig): string[] {
  if (config.references && !config.files && !config.include) return [];
  const options = config.compilerOptions ?? {};
  return [
    ...REQUIRED_FLAGS.filter((flag) => options[flag] !== true).map((flag) => `${file}: ${flag} is not true`),
    ...STRICT_FLAGS.filter((flag) => options[flag] === false).map((flag) => `${file}: ${flag} is false`),
  ];
}

function resolveTscPath(): string {
  const require = createRequire(import.meta.url);
  const pkgPath = require.resolve('typescript/package.json');
  const pkg = parseJson(readFileSync(pkgPath, 'utf8'));
  const bin = isRecord(pkg) && isRecord(pkg['bin']) ? pkg['bin']['tsc'] : undefined;
  if (typeof bin !== 'string' || !bin) throw new Error('typescript package.json is missing bin.tsc');
  return join(dirname(pkgPath), bin);
}

function run(): void {
  const tsc = resolveTscPath();
  const files = execFileSync('git', ['ls-files', '-z', '*tsconfig*.json'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const failures: string[] = [];
  for (const file of files) {
    const raw = execFileSync(process.execPath, [tsc, '-p', file, '--showConfig'], { encoding: 'utf8' });
    const config = toResolvedTsConfig(parseJson(raw), file);
    failures.push(...checkResolvedConfig(file, config));
  }
  if (failures.length > 0) {
    process.stderr.write(`${failures.join('\n')}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
