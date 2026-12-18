# AGENTS.md

This repository holds the CedarLoom Ponytail extension (`cedarloom-ponytail`): `cedarloom-extension.json` is the manifest, `bin/ponytail.mts` and `lib/` provide the `boards` command and its cards view and the `open-board` action, and `plugin/` provides the agent plugin backed by the pinned `@dietrichgebert/ponytail` dependency. Sources run directly on Node.js 22.x at 22.18.0 or later, or Node.js 24.3.0 or later, with native TypeScript type stripping; there is no build step.

## Commands

- `npm ci --ignore-scripts`: install `@dietrichgebert/ponytail` (pinned), TypeScript, Node.js typings, Oxlint and markdownlint.
- `npm run typecheck`: verify every tracked tsconfig meets the strict standard (`scripts/tsconfig-standard.mts`) and run `tsc --noEmit`.
- `npm run lint`: run Oxlint with type-aware rules and the size limits in `.oxlintrc.json`.
- `npm run lint:md`: run `markdownlint-cli2` over tracked Markdown files.
- `npm test`: run the Node.js test suite (`test/*.test.mts`).
- `npm run check`: run `typecheck`, `lint`, `lint:md` and `test`.

## Rules

- Every TypeScript configuration stays strict (`scripts/tsconfig-standard.mts`).
- Never copy `@dietrichgebert/ponytail` or any other external package's code into this repository: depend on it pinned in `package.json`.
- Keep `bin/ponytail.mts`, `lib/`, and `plugin/` dependent on Node.js built-ins only at runtime so the extension runs from a clean git checkout without `node_modules`.
- Keep `plugin/` free of symbolic links and gitlinks so CedarLoom's approved agent plugin verifier accepts every tracked file.
- Never execute shell commands from extension code; use fixed argument lists with `execFile` or `spawn` (`shell: false`).
- Pull request titles follow Conventional Commits (`feat:`, `fix:`, `chore:`, ...); main is squash-merged and release-please builds releases from them.
- Every GitHub Action and reusable workflow is pinned to a full commit SHA with its version comment; each job gets the least `permissions` it needs.
- No em dashes or emojis in tracked text.
- Public text never names other tools or products; attribution is only "Eike Landin maintains ...".
- Every file is MIT through `REUSE.toml`.
- Add a test only when it fails with the change reverted and checks the behavior directly.

## CI deviations

- CI runs its pull request checks in `checks.yml` and the title check through `reusable-pr-title.yml` of CedarLoom/.github instead of calling the shared `gates.yml` of LandinHaus/workflows, as the CI checklist in LandinHaus/workflows [`docs/ci-conventions.md`](https://github.com/LandinHaus/workflows/blob/main/docs/ci-conventions.md) asks. [CedarLoom/.github#49](https://github.com/CedarLoom/.github/issues/49) moves them to `gates.yml` after the docs pass.
