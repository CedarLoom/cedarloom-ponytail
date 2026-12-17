// Resolves the pinned @dietrichgebert/ponytail package without copying its code into this repository.
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PONYTAIL_PACKAGE_NAME = '@dietrichgebert/ponytail';
export const PINNED_PONYTAIL_VERSION = '5.4.0';
export const ALLOWED_HOOKS = [
  'ponytail-activate.js',
  'ponytail-subagent.js',
  'ponytail-mode-tracker.js',
] as const;

export type PonytailHook = (typeof ALLOWED_HOOKS)[number];

export interface ResolvePackageOptions {
  readonly startDir?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly expectedVersion?: string;
}

export interface ResolvedPonytailPackage {
  readonly root: string;
  readonly version: string;
}

const DEFAULT_START_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseJson(raw: string): unknown {
  return JSON.parse(raw);
}

function absEnv(env: Readonly<Record<string, string | undefined>>, key: string): string | undefined {
  const value = env[key];
  return typeof value === 'string' && value.length > 0 && isAbsolute(value) ? value : undefined;
}

function readRegularJson(filePath: string): unknown {
  // Fail closed on platforms without O_NOFOLLOW so symlinks are never followed.
  const noFollow = constants.O_NOFOLLOW;
  if (!noFollow) return null;
  let fd: number;
  try {
    fd = openSync(filePath, constants.O_RDONLY | noFollow | constants.O_NONBLOCK);
  } catch {
    return null;
  }
  try {
    if (!fstatSync(fd).isFile()) return null;
    return parseJson(readFileSync(fd, 'utf8'));
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

export function isAllowedHook(value: string): value is PonytailHook {
  return (ALLOWED_HOOKS as readonly string[]).includes(value);
}

function matchPinnedRoot(candidateDir: string, expectedVersion: string): string | null {
  if (!isAbsolute(candidateDir)) return null;
  let realRoot: string;
  try {
    realRoot = realpathSync(candidateDir);
  } catch {
    return null;
  }
  const pkg = readRegularJson(join(realRoot, 'package.json'));
  if (!isRecord(pkg)) return null;
  if (pkg['name'] !== PONYTAIL_PACKAGE_NAME || pkg['version'] !== expectedVersion) return null;
  return realRoot;
}

function walkNodeModules(startDir: string): string[] {
  const dirs: string[] = [];
  let cur = startDir;
  for (;;) {
    dirs.push(join(cur, 'node_modules', '@dietrichgebert', 'ponytail'));
    const parent = dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return dirs;
}

function nodePathCandidates(env: Readonly<Record<string, string | undefined>>): string[] {
  const raw = env['NODE_PATH'];
  if (typeof raw !== 'string' || raw.length === 0) return [];
  return raw
    .split(delimiter)
    .filter((entry) => entry.length > 0 && isAbsolute(entry))
    .map((entry) => join(entry, '@dietrichgebert', 'ponytail'));
}

function extractInstallPath(entry: unknown): string | null {
  if (!isRecord(entry)) return null;
  const installPath = entry['installPath'];
  return typeof installPath === 'string' && installPath.length > 0 && isAbsolute(installPath) ? installPath : null;
}

function hostCacheCandidates(env: Readonly<Record<string, string | undefined>>): string[] {
  const home = absEnv(env, 'HOME') ?? homedir();
  const configDir = absEnv(env, 'CLAUDE_CONFIG_DIR') ?? join(home, '.claude');
  const pluginsDir = absEnv(env, 'CLAUDE_CODE_PLUGIN_CACHE_DIR') ?? join(configDir, 'plugins');
  const parsed = readRegularJson(join(pluginsDir, 'installed_plugins.json'));
  if (!isRecord(parsed) || !isRecord(parsed['plugins'])) return [];
  const entries = parsed['plugins']['ponytail@ponytail'];
  if (!Array.isArray(entries)) return [];
  return entries.map(extractInstallPath).filter((item): item is string => item !== null);
}

function candidatePackageDirs(startDir: string, env: Readonly<Record<string, string | undefined>>): string[] {
  const explicit = absEnv(env, 'PONYTAIL_PACKAGE_DIR');
  return [
    ...(explicit ? [explicit] : []),
    ...walkNodeModules(startDir),
    ...nodePathCandidates(env),
    ...hostCacheCandidates(env),
  ];
}

export function resolvePonytailPackage(opts: ResolvePackageOptions = {}): ResolvedPonytailPackage | null {
  const env = opts.env ?? process.env;
  const startDir = opts.startDir ?? DEFAULT_START_DIR;
  const expectedVersion = opts.expectedVersion ?? PINNED_PONYTAIL_VERSION;
  const seen = new Set<string>();
  for (const candidate of candidatePackageDirs(startDir, env)) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    const matched = matchPinnedRoot(candidate, expectedVersion);
    if (matched !== null) return { root: matched, version: expectedVersion };
  }
  return null;
}

export function resolvePonytailHook(pkgRoot: string, hookName: PonytailHook): string {
  const realRoot = realpathSync(pkgRoot);
  const hooksDir = realpathSync(join(realRoot, 'hooks'));
  if (!hooksDir.startsWith(`${realRoot}${sep}`)) {
    throw new Error('ponytail hooks directory resolves outside the package root');
  }
  const candidate = join(hooksDir, hookName);
  const stat = lstatSync(candidate);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`ponytail hook ${hookName} must be a regular file`);
  }
  const realHook = realpathSync(candidate);
  if (!realHook.startsWith(`${hooksDir}${sep}`)) {
    throw new Error(`ponytail hook ${hookName} resolves outside hooks directory`);
  }
  return realHook;
}
