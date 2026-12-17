# cedarloom-ponytail

[![Sponsor](https://img.shields.io/badge/Sponsor-eikelandin-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/eikelandin)

A CedarLoom extension that provides the Ponytail agent plugin for workers and a view with links to the local Ponytail task board and the public benchmark.

## What it adds

- **View `boards`** (`/x/ponytail/boards`): lists the local task board (`~/.config/ponytail/band/board.html`, with readiness status) and the public benchmark (`https://ponytail.dev/#benchmark`).
- **Command `boards`**: prints the `boards` list payload as schema-checked JSON for CedarLoom.
- **Agent plugin `ponytail`** (`plugin/`): delegates the Ponytail lifecycle hooks to the pinned `@dietrichgebert/ponytail` package without duplicating its code.

## Install and run

Once listed in the CedarLoom approved extension catalog:

```sh
cedarloom ext add ponytail
cedarloom ext approve ponytail
cedarloom ext run ponytail boards --json
```

Before catalog inclusion, install from the repository URL and confirm by extension id:

```sh
cedarloom ext add https://github.com/CedarLoom/cedarloom-ponytail.git
cedarloom ext approve ponytail --confirm ponytail
cedarloom ext run ponytail boards --json
```

The agent plugin resolves the pinned `@dietrichgebert/ponytail` version (`5.4.0`) from `PONYTAIL_PACKAGE_DIR`, `node_modules`, `NODE_PATH`, or the local plugin cache.

## Development

Requirements: Node.js 22.x at 22.18.0 or later, or Node.js 24.3.0 or later, and Git.

```sh
npm ci --ignore-scripts
npm run check
```

## License

Licensed under the [MIT License](LICENSE).
