# private/

Git-ignored: everything in this folder except this file stays on the machine that made it. It is the one place for
what belongs to one person rather than to Fetch, such as their own build settings (`settings.json`, read by
`build/page.mjs` when it exists), notes on what is live and where, and rollback copies.

`build/page.mjs` (run by `pnpm build` and `pnpm check`) reads `settings.json` when it exists, only to bind
`dist/fetch.html` and `dist/fetch-artifact.html` to the builder's own record; `dist/` is git-ignored. The template and
the plugin's committed files never use it. Nothing else reads this folder, apart from the guard below.

`scripts/check-open.mjs` reads `check-open.local.json` here when it exists: the words one maintainer keeps out of
tracked files, which would name them if they were written in the script. Without it the guard runs its generic rules.
