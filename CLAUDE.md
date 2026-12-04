# Mr. Scotty

A Plone Aurora add-on (`packages/mr-scotty`) that beams content between Plone sites through `plone.restapi`, from a Manager-only control panel.
Pick a source item and a destination folder: it plans the transfer, checks it, writes it, and reads it back.
Details live in `docs/architecture.md`; keep it current when behaviour changes.

## Design decisions

- **The server does the work.** All traffic to source and destination comes from the Aurora server; the browser only starts jobs and watches them over server-sent events. Credentials stay in server memory.
- **Plan, then write.** Preflight checks every path, UUID, type and conflict before the first write. A plan that would fail aborts with nothing written.
- **Faithful copies.** Paths below the destination prefix, UUIDs, workflow states, dates, creators and folder order are kept. Missing parents are created, and referenced images are beamed first so relations resolve.
- **Check what the server does, not which product it is.** Probe for `++api++` (and fall back to the plain API, as on Nick), read `@types`, and follow the destination's own data shapes. Don't branch on product names.
- **Verify after every run.** Written items are read back and compared: missing, not visible, UID changed, file size, source URLs left, fields stored empty.
- **Transfer logic is independent of the UI.** `server/*.server.ts` holds no React Router code and is unit-tested with a fake `fetch`.
- **Released Aurora only.** `@plone/aurora` is pinned through `configDependencies` in `pnpm-workspace.yaml`. Upgrade with `pnpm add --config @plone/aurora@<version>`.

## Rules

- Do not edit `CHANGELOG.md`; add a fragment file in `packages/mr-scotty/news/` instead.
- Do not hand-edit `pnpm-lock.yaml`; let `pnpm` update it when dependencies change.
- Run `make i18n` after changing translatable strings, and `make ci-i18n` to check they are in sync.
- Run `make help` to list the available commands instead of guessing script names.
