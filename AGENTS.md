# AGENTS.md

This repository holds the CedarLoom Ponytail extension (`cedarloom-ponytail`). Sources run directly on Node.js 22.x at 22.18.0 or later, or Node.js 24.3.0 or later, with native TypeScript type stripping; there is no build step.

## Commands

- `npm ci --ignore-scripts`: install TypeScript, Node.js typings, Oxlint and markdownlint.
- `npm run typecheck`: verify every tracked tsconfig meets the strict standard (`scripts/tsconfig-standard.mts`) and run `tsc --noEmit`.
- `npm run lint`: run Oxlint with type-aware rules and the size limits in `.oxlintrc.json`.
- `npm run lint:md`: run `markdownlint-cli2` over tracked Markdown files.
- `npm test`: run the Node.js test suite (`test/*.test.mts`).
- `npm run check`: run `typecheck`, `lint`, `lint:md` and `test`.

## Rules

- Every TypeScript configuration stays strict (`scripts/tsconfig-standard.mts`).
- Never copy an external package's code into this repository: depend on it pinned in `package.json`.
- Never execute shell commands from extension code; use fixed argument lists with `execFile` or `spawn` (`shell: false`).
- Pull request titles follow Conventional Commits (`feat:`, `fix:`, `chore:`, ...); main is squash-merged and release-please builds releases from them.
- Every GitHub Action and reusable workflow is pinned to a full commit SHA with its version comment; each job gets the least `permissions` it needs.
- No em dashes or emojis in tracked text.
- Public text never names other tools or products; attribution is only "Eike Landin maintains ...".
- Every file is MIT through `REUSE.toml`.
- Add a test only when it fails with the change reverted and checks the behavior directly.
