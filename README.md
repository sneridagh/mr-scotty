# Mr. Scotty (mr-scotty)

Mr. Scotty takes care of beaming Plone content up and down.

[![npm](https://img.shields.io/npm/v/mr-scotty)](https://www.npmjs.com/package/mr-scotty)
[![Code analysis checks](https://github.com/sneridagh/mr-scotty/actions/workflows/code.yml/badge.svg)](https://github.com/sneridagh/mr-scotty/actions/workflows/code.yml)
[![Unit tests](https://github.com/sneridagh/mr-scotty/actions/workflows/unit.yml/badge.svg)](https://github.com/sneridagh/mr-scotty/actions/workflows/unit.yml)
[![Acceptance tests](https://github.com/sneridagh/mr-scotty/actions/workflows/acceptance.yml/badge.svg)](https://github.com/sneridagh/mr-scotty/actions/workflows/acceptance.yml)

Mr. Scotty is a [Plone Aurora](https://github.com/plone/aurora) control panel that beams content from one Plone site to another through `plone.restapi`.
Pick a source item and a destination folder, inspect the transfer plan, and beam it.
The transfer runs on the Aurora server, with live progress, and can be cancelled.

## Features

- Server-side transfer between `plone.restapi` compliant servers.
- Source-relative path and UUID preservation.
- Whole folders can be beamed with everything inside, in their order.
- Workflow state, publication dates and creators are kept.
- Preflight conflict detection and automatic structural parent creation.
- Conflict policies for content that already exists: fail, skip, update in place, keep both under a new id, or replace.
- Inline image/file fields and internal image-block dependencies are transferred with their content.
- Links to pages beamed in the same run are rewritten to their new place on the destination.
- Content types the destination lacks are flagged before anything is written, and can be beamed as another type or skipped.
- Page bodies can be converted to Aurora's document model (Plate) on the way.
- Transfers run as background jobs with live progress in the Activity tab, and can be cancelled.
- After a run, every written item is read back from the destination and checked: visible to the same people as on the source, the same UID, files of the same size, no URLs left that point at the source site, and no field that arrived empty. Fields the destination's type doesn't have are named once per run.
- Works with servers that serve the REST API without `++api++`, such as Nick.
- Anonymous, bearer token, or username and password connections. Bearer tokens work for people who log in through Google, GitHub or another provider, and are renewed during long transfers.

See the [architecture and current transfer contract](docs/architecture.md).

## Requirements

- A Plone Aurora project.
- Servers that implement the `plone.restapi` contract, for the source and the destination: Plone 6 with `plone.restapi`, or Nick.
- A user with the Manager role on the Aurora site: the control panel is only open to Managers.

## Installation

Add `mr-scotty` to your Aurora project's dependencies:

```shell
pnpm add mr-scotty
```

Register it in your project's `registry.config.ts`:

```ts
import { addons } from '@plone/aurora/registry.config';

addons.push('mr-scotty');

export { addons };
```

Restart Aurora.
Mr. Scotty appears in Site Setup, in the Content group, and opens at `/@@controlpanel/mr-scotty`.

## Configuration

Mr. Scotty reads these environment variables on the Aurora server.
All are optional.

- `MR_SCOTTY_ALLOWED_HOSTS`: a comma-separated list of the only hosts Mr. Scotty may read from or write to.
- `MR_SCOTTY_BLOCK_PRIVATE_NETWORK`: when set to a true value, Mr. Scotty refuses loopback, private and link-local hosts.
- `MR_SCOTTY_MAX_ITEMS`: the most items one transfer may include. The default is 500.

On a public deployment, set `MR_SCOTTY_ALLOWED_HOSTS` or `MR_SCOTTY_BLOCK_PRIVATE_NETWORK`, so the server can't be used to reach internal hosts.
See the [security notes](docs/architecture.md#security).

Transfer jobs are kept in the memory of the Aurora server process.
A restart loses running jobs and the Activity history, and with several server processes, each one only shows its own jobs.

## Development

This repository is a Plone Aurora app that installs the add-on from `packages/mr-scotty`.
It's a standard React Router app: `app/`, `react-router.config.ts` and `vite.config.ts` come with `@plone/aurora`, from npm.
The add-on and the app take their dependency versions from the pnpm catalog of `@plone/aurora`, with `catalog:`.
The version of `@plone/aurora` is in the `configDependencies` of `pnpm-workspace.yaml`, and `.pnpmfile.cjs` loads its catalog.
To upgrade Plone Aurora, run `pnpm add --config @plone/aurora@<version>`, then `make install`.


### Pre-requisites

-   [Node.js](https://6.docs.plone.org/install/create-project.html#node-js)
-   [Make](https://6.docs.plone.org/install/create-project.html#make)
-   [Docker](https://6.docs.plone.org/install/create-project.html#docker)

Install and enable the latest Corepack. Corepack will resolve the pnpm version
pinned by this repository's `packageManager` field.

```shell
npm install --global corepack@latest
corepack enable
```


### Make convenience commands

Run `make help` to list the available commands.

```text
help                             Show this help
install                          Installs the add-on in a development environment
start                            Starts Plone Aurora in development mode, reloading the add-on on changes
build                            Build a production bundle for distribution of the project with the add-on
typecheck                        Check the types of the app and the add-on
i18n                             Sync i18n
ci-i18n                          Check if i18n is not synced
format                           Format codebase
lint                             Lint, or catch and remove problems, in code base
release                          Release the add-on on npmjs.org
release-dry-run                  Dry-run the release of the add-on on npmjs.org
test                             Run unit tests
ci-test                          Run unit tests in CI
backend-docker-start             Starts a Docker-based backend for development
acceptance-frontend-dev-start    Start acceptance frontend in development mode
acceptance-frontend-prod-start   Start acceptance frontend in production mode
acceptance-backend-start         Start backend acceptance server
ci-acceptance-backend-start      Start backend acceptance server in headless mode for CI
acceptance-source-backend-start  Start the source backend acceptance server
ci-acceptance-source-backend-start Start the source backend acceptance server in headless mode for CI
install-acceptance               Install the Playwright browsers used by the acceptance tests
acceptance-test                  Start the acceptance tests in interactive (UI) mode
ci-acceptance-test               Run the acceptance tests in headless mode for CI
```

### Development environment set up

Install package requirements.

```shell
make install
```

### Start developing

Start the backend.

```shell
make backend-docker-start
```

In a separate terminal session, start the frontend.

```shell
make start
```

### Develop against an unreleased Plone Aurora

The app installs the released Plone Aurora packages from npm.
To develop against a branch of Plone Aurora that isn't released yet, check it out in `core/`.

```shell
make core
```

It clones the `main` branch of Plone Aurora in `core/`, links every `@plone/*` package to the one in `core/packages`, and builds them.
Choose another branch, or your fork, with `CORE_BRANCH` and `CORE_REPOSITORY`.

```shell
make core CORE_BRANCH=my-feature CORE_REPOSITORY=git@github.com:me/aurora.git
```

`make start` then uses the source of the checkout, and reloads when you change it.
After you pull changes in `core/`, run `make install build-core`.

`pnpm-lock.yaml` doesn't change while `core/` exists, so you can't commit the checkout's versions by mistake.
`.pnpmfile.cjs` does the linking, and only when `core/` exists.
CI and the Docker image use the released packages: a frozen install refuses the checkout, and `.dockerignore` leaves it out.

To use the released packages again, remove the checkout.

```shell
make remove-core
```

### Lint code

Run ESlint, Prettier, and Stylelint in analyze mode.

```shell
make lint
```

### Format code

Run ESlint, Prettier, and Stylelint in fix mode.

```shell
make format
```

### i18n

Extract the i18n messages to locales.

```shell
make i18n
```

### Unit tests

Run unit tests.

```shell
make test
```

### Run acceptance tests

Run each of these steps in separate terminal sessions.

In the first session, start the frontend in development mode.

```shell
make acceptance-frontend-dev-start
```

The tests beam content between two sites, so they need two backends.
In the second session, start the destination backend acceptance server, on port 55001.

```shell
make acceptance-backend-start
```

In the third session, start the source backend acceptance server, on port 55002.

```shell
make acceptance-source-backend-start
```

In the fourth session, start the acceptance test runner (Playwright UI).

```shell
make acceptance-test
```

## License

The project is licensed under the MIT license.

## Credits and Acknowledgements 🙏

Crafted with care by Victor Fernandez de Alba.
Generated using [Cookieplone (2.0.0)](https://github.com/plone/cookieplone) and [cookieplone-templates (5e54eda)](https://github.com/plone/cookieplone-templates/commit/5e54eda4ccc3a9500fc8469c931710ac97b3787a).
A special thanks to all contributors and supporters!
