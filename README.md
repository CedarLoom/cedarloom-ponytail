# cedarloom-ponytail

[![Sponsor](https://img.shields.io/badge/Sponsor-eikelandin-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/eikelandin)

A CedarLoom extension that provides the Ponytail agent plugin for workers and a page with the local Ponytail task board, the public benchmark and the shortcut debt of each watched repository.

## Install

The CedarLoom approved extension catalog lists `ponytail`: add it by its id, then approve it after reading what the approval shows:

```sh
cedarloom ext add ponytail
cedarloom ext approve ponytail
```

The agent plugin needs `@dietrichgebert/ponytail` `5.4.0` where it can find it ([The pinned package](docs/usage.md#the-pinned-package)).

## Quick start

Open the `boards` view at `/x/ponytail/boards` in the CedarLoom app, or print its cards:

```sh
cedarloom ext run ponytail boards --json
```

## Docs

[Usage](docs/usage.md): what the extension adds, the pinned package, the board folder setting, and development.

## License

Licensed under the [MIT License](LICENSE).
