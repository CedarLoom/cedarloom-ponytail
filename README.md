# cedarloom-ponytail

[![Sponsor](https://img.shields.io/badge/Sponsor-eikelandin-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/eikelandin)

A CedarLoom extension that provides the Ponytail agent plugin for workers and a view with links to the local Ponytail task board and the public benchmark.

## What it adds

- **View `boards`** (`/x/ponytail/boards`): lists the local task board (`~/.config/ponytail/band/board.html`, with readiness status) and the public benchmark (`https://ponytail.dev/#benchmark`).
- **Command `boards`**: prints the `boards` list payload as schema-checked JSON for CedarLoom.
- **Agent plugin `ponytail`** (`plugin/`): delegates the Ponytail lifecycle hooks to the pinned `@dietrichgebert/ponytail` package without duplicating its code.

## Install and run

The CedarLoom approved extension catalog does not list `ponytail` yet, so install it from the repository URL and confirm the approval by its id:

```sh
cedarloom ext add https://github.com/CedarLoom/cedarloom-ponytail.git
cedarloom ext approve ponytail --confirm ponytail
cedarloom ext run ponytail boards --json
```

The agent plugin runs the hooks of the pinned `@dietrichgebert/ponytail` version (`5.4.0`), which it finds through `PONYTAIL_PACKAGE_DIR`, a `node_modules` folder above the plugin, `NODE_PATH`, or the local plugin cache. Install that version where one of them reaches it; without it, each hook stops with a message that names the version.

The `boards` view reads the board under `$HOME/.config/ponytail/band/`. The hooks this extension registers do not write `board.html`. The pinned package writes it through its band module (`hooks/band/register.tsx`, listed in `hooks/claude-band.json`), which this extension does not register. With `XDG_CONFIG_HOME` set, that module writes under `$XDG_CONFIG_HOME/ponytail/band/` instead (CedarLoom/cedarloom-ponytail#7).

## Development

Requirements: Node.js 22.x at 22.18.0 or later, or Node.js 24.3.0 or later, and Git.

```sh
npm ci --ignore-scripts
npm run check
```

## License

Licensed under the [MIT License](LICENSE).
