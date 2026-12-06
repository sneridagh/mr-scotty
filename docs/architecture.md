# Mr. Scotty architecture

Mr. Scotty transfers content between servers that implement the `plone.restapi` contract.
All source and destination traffic originates from the Aurora server.
The browser only starts jobs and observes their state.

## Initial contract

- A source URL identifies one content object.
- A destination URL identifies an existing destination container and acts as a path prefix.
- The source path relative to its Plone site root is preserved below that prefix.
- Missing structural ancestors are created as minimal Documents before the selected object.
- Source UUIDs are preserved.
  A path or UUID collision aborts preflight before any write occurs.
- Inline image, preview-image, and file fields are downloaded from the source and uploaded as base64 field data.
- Image blocks and image relations are scanned for internal references.
  Referenced content is planned as a dependency and block or relation URLs are rewritten to the destination.
  On a server without `++api++`, such as Nick, a relation is written as a path with the UUID of the item that is there after the run: the existing item's when it is skipped, reused, or updated in place.
  A referenced item skipped for its type is looked for at its destination path: references point to what is there. When nothing is, a relation to it is left out of the payload (neither Plone nor Nick accepts one that does not resolve), and image-block URLs and text links to it keep pointing at the source, where verification lists them.
- Links to items beamed in the same run are rewritten to their destination wherever they appear: text blocks, teasers, link fields, and rich text.
  A link below an item, such as `/doc/@@download/file` or `/doc#part`, follows it.
  Links to items that are not beamed are left as they are, and verification lists them.
  `resolveuid` links are kept, since UUIDs are preserved.
- You do not need to add `++api++` to source or destination URLs.
  Mr. Scotty adds the traversal segment exactly once immediately after the
  server/site root (for example, `/++api++/blog/item`), and removes it from
  canonical URLs used for planning and reports. Mounted Plone sites such as
  `/Plone` are also supported (`/Plone/++api++/item`).
- Aurora's session token is reused only for its configured Plone destination.
  A source or destination may instead use anonymous, bearer-token, or Basic authentication.
- A bearer token is a plone.restapi token. People who log in through Google, GitHub or another provider have no Plone password, so a token is how Mr. Scotty reaches their sites: they log in in the browser and copy it from the site's cookies (`auth_token` on Volto sites, `auth_seven` on Aurora sites).
  - The form reads the token's claims and shows whose it is and when it expires, or that it has expired. The signature is not checked: only the issuing site can do that.
  - Planning refuses an expired token before any request.
  - During a transfer, the destination token is renewed through `@login-renew` when it has less than 10 minutes left, and the new token is used for the rest of the run. If renewal fails, the run carries on with the old token and reports a `token_renewal_failed` warning. With the JWT plugin's `store_tokens` on, renewal ends the token's other uses, such as the browser session it was copied from; it is off by default.
  - A 401 explains what to do: paste a new token, or use a token instead of a password for people who log in through a provider.
  - Logging in through the remote site's own login page is a wish: see [#13](https://github.com/sneridagh/mr-scotty/issues/13).
- When content already exists at its destination path, the conflict policy decides what happens:
  - `fail` (the default) aborts during preflight, before any write.
  - `skip` leaves the existing item untouched and beams the rest.
  - `update` patches the existing item with the source fields (`PATCH`), keeping its UUID, id, history, and position.
    The types must match.
  - `rename` creates the item next to the existing one under the first free id (`<id>-1`, `<id>-2`, …).
    The copy keeps the source UUID unless the destination already holds it, in which case Plone assigns a new one.
    Children and image references follow the new id.
  - `replace` deletes the existing item and recreates it, after a confirmation.
  Structural parents are always reused, and a referenced image already at its path with the same UUID is reused under `fail`, `skip`, and `rename`.
- With **Convert blocks to Aurora's document model (Plate)**, page bodies are written the way Aurora stores them: one Plate document in the `main` region of `blocks`, starting with a title node, and an empty `blocks_layout`.
  The option is on by default when the destination is the Aurora site's own backend, and should stay off for Volto sites.
  - The conversion uses the conversion functions the running Aurora server registers (`contentMigration`, `somersaultBlockMigration`, and `somersaultMigration` utilities), the same ones Aurora runs when it reads classic content, so conversions that other add-ons register are included.
  - Slate text keeps its nodes, with marks, links, and lists brought to Plate's shape. Registered blocks, such as image, teaser, listing, and video, become `ploneBlock` nodes with their data. Image references are rewritten to the destination before converting.
  - Blocks that no conversion handles, such as `gridBlock` or `slateTable`, are left out. The plan names them per page, so they can be beamed without the conversion instead.
  - Content that already has a `main` Plate region, or the older `__somersault__` block, is written as it is.
  - Resolving links to `resolveuid`, link integrity, and full-text indexing of the `main` region need plone.restapi 10.3.0 or later on the destination.
- Content types are checked during preflight against the destination's `@types`.
  An item whose type the destination lacks is flagged, and nothing is beamed until each such type has a choice: beam its items as one of the destination's types, or skip them and everything inside them.
  A mapped item keeps its fields; the plan lists the source fields with a value that the chosen type has no field for, because Plone drops them silently.
  The choice only checks that the type exists, not that the destination folder allows it.
- With **Include everything inside**, Mr. Scotty also beams everything inside the selected item, folder by folder, as the source connection can see it: read anonymously, private items are left out.
  Each folder's children are read a page at a time, in their order, and the destination folder ends up in the same order.
  Referenced items are written before the content that references them, so relations resolve; the folders are then put back in source order.
  One transfer includes at most `MR_SCOTTY_MAX_ITEMS` items (500 by default), counting structural parents and referenced images; a larger folder is refused during preflight.
- A source URL may be a site root (`https://example.org/` or `https://example.org/Plone`) to beam the whole site.
  The source root maps onto the destination container, and the rest of the site keeps its paths below it.
  The root item itself is never created, renamed, or replaced, whatever the conflict policy:
  - When the destination container is a site root too, the source root's fields and blocks (the home page) update it in place (`PATCH`), and it keeps its own type, id, and UUID.
    Its type is not mapped or checked: `Plone Site` on Plone and `Site` on Nick are both roots.
  - Under `skip`, or when the destination is a folder below a site root, the root item is not written: the destination only holds what is beamed.
  Links to the source home page are rewritten to the destination container.
  The root counts as one item against `MR_SCOTTY_MAX_ITEMS`.
- Every item Mr. Scotty writes, structural parents included, is moved to its source workflow state with workflow transitions.
  Plone's REST API lists an item's transitions but not where they lead, so Mr. Scotty picks them by target state from Plone's stock workflows (`publish`, `submit`, `retract`, …), taking up to four steps.
  When the destination workflow cannot reach the state, the item stays where it got to and the report carries a warning; the transfer goes on.
- Publication and expiry dates (`effective`, `expires`), creators, and contributors are copied, and publishing keeps them.
  Plone stores dates to the minute.
  Creation and modification dates are set by the destination, because the REST API does not accept them.

For example, transferring `https://old.example/Plone/news/launch` to `https://new.example/Plone/archive` creates `https://new.example/Plone/archive/news/launch`.

## Transfer pipeline

1. Normalize and validate the HTTP(S) URLs, removing any existing `++api++` traversal segment.
2. Fetch the source object and discover its navigation root.
3. Fetch the destination container and discover its navigation root.
4. Build the source ancestor chain and destination path mapping.
5. Discover referenced image content and add its dependency paths.
6. Check every destination path and UUID without writing.
7. Download inline binary fields and prepare upload payloads.
8. Create missing structural Documents and referenced resources from the root downward.
9. Create the selected object with its original UUID and writable fields.
10. Return a structured report.

The transfer code is independent of React Router UI code.
This boundary will allow the synchronous first slice to move behind a persistent job runner and Server-Sent Events without changing content planning or execution.

## Jobs and live activity

"Inspect transfer" builds the plan in the request, as before.
"Beam content" builds and checks the plan in the request too, so problems such as conflicts still come back at once, and then hands the writing to a background job on the Aurora server.

- Jobs live in memory (`server/jobs.server.ts`): a running job and the history (the last 50 runs) are lost when the server restarts, and each server process only knows its own jobs.
- The executor reports progress before each operation. The `/@@controlpanel/mr-scotty/events` route streams every job update as server-sent events, which the Activity tab shows live: a progress bar, the item being written, and the report when the job ends.
- Cancel stops a job between operations: the item being written finishes, nothing after it is attempted, and the report says how far it got.
- The events route, like the page, is for Managers only.

## Verification

After a run that wrote something and was not cancelled, the job reads every written item back from the destination (`server/verify.server.ts`) and records what it found in the Activity entry. Reused and skipped items are not checked. The checks look at what the destination stored, not at which server it is:

- **Missing:** the item can't be read on the destination.
- **Visibility:** an item anonymous visitors can read on the source must be readable anonymously on the destination too. This catches items that start private on a destination that gives their type a workflow.
- **UID:** the item keeps the UID it was written with. Dashes are ignored, because Nick stores UUIDs with them.
- **Files:** each image and file field is there and has the size of the source file.
- **Source URLs:** no field or block still contains the source site's URL. Summaries of other items (`items`, `parent`, `breadcrumbs`) are skipped. The check is left out when source and destination are the same site.
- **Fields:** a field that had a value arrived empty, such as a relation the destination couldn't resolve. Fields the plan already listed as dropped for a mapped type, unset flags, and fields the server sets itself are left out.
  Each written type's schema is read once from the destination's `@types`. Fields the type has no field for, such as `versioning_enabled` on Nick, are named once per type for the whole run instead of on every item. When the schema can't be read, empty fields are listed per item.

Missing items, visibility, UIDs and files are problems; source URLs and empty fields are warnings. The check makes up to three reads per item, four items at a time, and stops when the job is cancelled.

## Security

The route is gated on the Manager role, not mere authentication: the loader and
action verify the session against the Manager-only `@controlpanels` endpoint of
the configured backend before doing any work.
Explicit credentials are used only in server memory and are never returned in plans or reports.
Parent and navigation-root URLs are rebased to the origin supplied by you, and HTTP redirects are not followed.

Outbound requests are subject to an opt-in SSRF policy, read from the
environment so local development and acceptance tests keep working unconfigured:

- `MR_SCOTTY_ALLOWED_HOSTS` — a comma-separated allowlist; when set, the source
  and destination hosts must match one of its entries exactly.
- `MR_SCOTTY_BLOCK_PRIVATE_NETWORK` — when truthy, refuses loopback, private,
  and link-local hosts (including the cloud metadata address).
- `MR_SCOTTY_MAX_ITEMS` — the most items one transfer may include (500 by
  default).

A destructive `replace` backs up the existing item before deleting it,
downloading its files and images too; if the backup fails, the item is left in
place and the transfer stops (`backup_failed`). If the recreate fails, the
backup is created again, with its UUID, and moved back to its workflow state.
Only the item itself is backed up: anything inside it is deleted with it and
not restored. When an operation fails mid-run, the executor returns a partial
report naming what was written rather than discarding the progress.

Before production use, still add DNS rebinding protection (resolve-and-pin),
request and content size limits, audit logs, encrypted durable secret handling,
and restoring what was inside a rolled-back replace.

## Fidelity roadmap

The first slice supports scalar/custom fields and Volto blocks on Documents.
Image and file fields use the standard `download` metadata and base64 upload shape from `plone.restapi`.

TODO:

- Recreate non-image relations in a second pass.
- Preserve creation and modification dates (needs a backend endpoint), ownership, aliases, translations, local roles, and sharing.
- Add content-type mapping and project-specific transformer registration.
- Add querystring preview.
- Keep jobs across server restarts and processes; retry a failed or cancelled run.
- Transfer external image URLs and images embedded in rich-text HTML.
- Add production resource limits, DNS rebinding protection, and saved
  connections with encrypted secrets (the SSRF allowlist and private-network
  policy are now in place).
