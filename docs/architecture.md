# Architecture

Start with the [read path](#the-read-path) for stale data, the [save path](#the-save-path)
for edits or retries, and the [page bundle](#the-page-bundle) for updates to existing copies.
The [decisions](adr/) explain the trade-offs.

## Repository tree

```text
.claude-plugin/marketplace.json    marketplace definition for the single plugin "fetch"
plugins/fetch/                     plugin directory copied to an owner's machine
  .claude-plugin/plugin.json       plugin metadata, licence and version
  LICENSE, NOTICE.md, licenses/    licence and third-party notices shipped with the plugin
  TRADEMARK.md                     name and pup brand policy
  skills/setup/                    /fetch:setup skill, references, scripts and built assets
    scripts/                       fill-page.py, check-files.py, check-areas.py, instructions-page.py, move-settings.py
    assets/fetch-page/             BUILT AND COMMITTED: index.html, app.css, app.js, kit-assets.js, today-people.js, SHA256SUMS
    assets/RELEASED                the hash and newest version of every page file released before, by scripts/released-pages.mjs
  skills/update/                   /fetch:update skill and CHANGES.md version history
    scripts/                       merge.py
app/                               page source
  entry.mjs                        live entry point calling start(window.claude)
  start.mjs                        reads config and directory from markup, opens the record and starts the page
  main.js                          three views, walk, state, controls and Undo behind startPage()
  body.html, page.css              base markup and Fetch-specific styles over kit tokens
  folders.gen.mjs                  generated edition folder pictures and teams (empty in open builds)
  days.mjs                         date keys, injectable clock and schedule reckoning
  capture.mjs                      pure Quick action to-do parser
  signals.mjs, progress.mjs        pure Track progress rules and aggregations
  fetched.mjs                      pure since-last-look delivery classification
  changes.mjs                      pure owner mutations and read merging
  groups.mjs                       pure Work grouping, sorting and list-control normalisation
  text.mjs                         pure trail formatting and prep brief parsing
  settings.mjs, settings-view.mjs  the Settings catalogue (pure) and its dialog
  record/                          Notion host client (index.mjs), schema/SQL (shape.mjs), drafts and sending (send.mjs), who a message reaches (audience.mjs), calendar (calendar.mjs), Settings page lines (settings-page.mjs)
pup/                               hand-drawn pup sheets (marks.html, scenes.html), stickers/, extractor (pup.mjs), generated scene-defs.gen.mjs
host/                              artifact runtime stand-in (stand-in.mjs, stand-in-entry.mjs, invented fixtures.mjs, optional ?teams in teams.mjs)
brand/                             brand seam (index.mjs selector, open/ adapter)
build/                             page.mjs (dist/ builds), plugin.mjs (committed plugin assets), people.mjs, folders.mjs
vendor/kit/                        upstream kit and its VENDOR.json manifest
vendor/kit.patch                   local changes applied during import
test/                              unit, instruction, lag and save checks (test/*.test.mjs)
checks/                            Playwright suites over the stand-in (all.mjs, look.mjs, writes.mjs, capture.mjs, shot scripts)
scripts/                           check.mjs, check-open.mjs, check-release.mjs, vendor-kit.mjs, area-pictures.mjs
private/, dist/, shots/            git-ignored personal settings, build outputs and screenshots
```

## Seams

### The host seam

The page asks Claude's artifact runtime only for `host.use(name)` covering `mcp` (Notion and any approved Slack, Gmail or Calendar tools), `db` (per-viewer artifact storage) and `user`. Only `app/record/` touches the host.

- **Claude's runtime.** `app/entry.mjs` passes `window.claude`.
- **The stand-in.** `host/stand-in.mjs` executes `shape.mjs` SQL queries against invented rows in `host/fixtures.mjs`, applies writes, keeps the hub and its pages (`?no-settings`: a hub with no Settings page), stores private state in memory and exposes fault hooks (`window.__notionFail`, `__notionDelay`, `__notionLag`, `__notionPropLag`, `__notionMarkdown`). It simulates measured Notion SQL lag (15 to 20 seconds for property edits, about 1 minute for new rows, immediate fetch by ID). `host/stand-in-entry.mjs` mounts it in the browser, and `test/harness.mjs` runs it in Node on a manual clock. Appending `?teams` loads five made-up teams from `host/teams.mjs` (`?teams=record` rows only, `?teams=brought` team definitions only).

All browser and save checks run over the stand-in, so no check requires an account.

### The brand seam

`brand/index.mjs` defines the single object that supplies fonts, icon glyphs, colour tokens and tool marks (`name`, `font`, `colours`, `glyph`, `logos`, `logo`).

- **Open adapter (`brand/open/`).** Uses Figtree, Phosphor, the open palette and [tool marks](../brand/open/logos/NOTICE.md). See the [adapter](../brand/open/index.mjs) for package and bundled sources.
- **External adapter.** Selected via `FETCH_BRAND=<path>` outside this repository.

**An edition** builds this codebase with an external adapter and optional extra hooks, none of which run in this repository's own builds.

- **Pup and CSS overrides.** Optional `pup(sheet, text)` transforms `'marks'`, `'scenes'` or `'peek'` before `pup/pup.mjs` packs them, and optional `css` appends after `app/page.css`.
- **Edition folder pictures.** Optional `folders` entries (`{ name, d, words, emoji, gloss, pair? }`) are validated by `build/folders.mjs` (path commands and numbers only under 600 characters, unique names, lowercase words) and written into `app/folders.gen.mjs` for `app/sets.mjs`. They append after built-in folders and match only explicit emoji or whole words before built-in fallbacks.
- **Edition teams.** Optional `teams` entries (`{ name, cut, folder }`, [ADR 0018](adr/0018-a-team-is-text-on-the-to-dos-area.md)) are validated by `build/folders.mjs` (`editionTeams` rejects scripts, links, images, text, styles or references and caps `cut` under 16,000 characters, converting cuts into data URLs drawn as images, never markup) and written into `app/folders.gen.mjs`. Each team receives eight colour-paired folders so areas keep their colours while wearing the team's folder picture and colour cut.
- **Colleague directory.** `FETCH_PEOPLE=<path>` points `build/people.mjs` at a JSON map (`first name -> { name, title, img }`) written to `today-people.js`. When unset, the directory is `{}` and faces render as doodles.
- **No licensed artifacts in git.** Build editions with `node build/page.mjs --template` inside a `git archive` copy. `build/plugin.mjs` refuses to run with `FETCH_BRAND` or `FETCH_PEOPLE` set, and `build/page.mjs` stops rather than overwrite tracked `pup/scene-defs.gen.mjs` or `app/folders.gen.mjs` in a checkout.

The kit accesses the seam through `vendor/kit/lib/brand-source.mjs` plus patches to `lib/kit.mjs` and `lib/theme.mjs`, each tracked in `vendor/kit/VENDOR.json`.

### Not seams

The colleague directory is a build parameter (`{ directory }` passed to `openRecord`), the two automation templates are skill content and `app/record/shape.mjs` stays Notion-specific because no second record store is planned.

## Modules

| When you change | Start here | Responsibility |
| --- | --- | --- |
| Notion access | [record/index.mjs](../app/record/index.mjs) | `openRecord` owns the host calls, paging, queue, retries, preferences and read lag. |
| Row formats | [record/shape.mjs](../app/record/shape.mjs) | `queries`, `toPage` and `toWrites` translate between the schema and the page. The stand-in uses `answer`. |
| Private drafts | [record/send.mjs](../app/record/send.mjs) | Validate `Send to` and prepare a Slack or Gmail draft call. Only `deliver` calls the tool ([ADR 0016](adr/0016-the-page-saves-drafts-on-the-owners-press.md)). |
| Sending | [record/audience.mjs](../app/record/audience.mjs), [record/send.mjs](../app/record/send.mjs) | Decide inside, outside or unknown, and prepare the one send call. Only `dispatch` makes it ([ADR 0020](adr/0020-the-page-sends-on-the-owners-press.md)). |
| Calendar blocks | [record/calendar.mjs](../app/record/calendar.mjs) | Prepare and validate the event. Only `block` creates it ([ADR 0017](adr/0017-the-page-blocks-time-on-the-owners-press.md)). |
| Adding a to-do | [capture.mjs](../app/capture.mjs), [days.mjs](../app/days.mjs) | Parse dates and titles against a clock the tests can set. |
| Work | [changes.mjs](../app/changes.mjs), [groups.mjs](../app/groups.mjs) | To-do state transitions, merging fresh reads, sort order and saved list preferences. |
| Activity and drafts | [text.mjs](../app/text.mjs), [fetched.mjs](../app/fetched.mjs) | Parse activity and prep text. Classify New, With news and Done for you since the last look. |
| Settings | [settings.mjs](../app/settings.mjs), [settings-view.mjs](../app/settings-view.mjs), [record/settings-page.mjs](../app/record/settings-page.mjs) | The catalogue of settings, the dialog, and the Settings page's yaml lines ([the Settings page](#the-settings-page)). |
| Track progress | [progress.mjs](../app/progress.mjs), [signals.mjs](../app/signals.mjs) | Build chart data, parse evidence, score progress and size the shelf. |
| Artwork | [sets.mjs](../app/sets.mjs), [pup.mjs](../pup/pup.mjs), [play.mjs](../app/play.mjs) | Choose folders, team cuts and doodles. Extract pup artwork and run the Catch interaction. |
| Screen behaviour | [main.js](../app/main.js) | `startPage` renders all views and handles walks, keys, clicks and Undo. |

Tests call modules through their public interfaces (`test/shape.test.mjs` uses exports plus `forTests`, and `test/save-checks.mjs` drives `openRecord` over the stand-in with `changes.mjs`).

## The read path

The page reads every list on open and whenever the owner presses the fetched time or chooses **Fetch again**. On tab focus return and every five minutes while visible it first asks whether `Events` holds a row it has not met (`anyNews`), which every automation run and every copy of the page writes for a change. With news, on a new day or after half an hour it reads every list again; otherwise a return reads To-dos, Prepared and Sessions (what a person edits in Notion), and the timer only Sessions while one is open. `readFailed()` tracks read errors independently of save errors and missed automation sources.

Reads run seven SQL queries across five databases (`shape.mjs`, `queries`, skipping `Daily Roll-up`), paged at 50 rows until a page holds as many rows as its own count says were left (`ROWS_LEFT`; the connector's `has_more` is not trusted).

Notion's plans below Business allow few SQL calls an hour, shared by the workspace. When one is refused for that, the same lists are read through each database's own unfiltered view (`throughView`, `viewIn`, `fromView`), which that limit does not count, filtered in the page by each query's `test`. A database with no such view keeps the rows read before, and the page names the limit.

On the first visit read, the first query runs alone so Claude's Notion permission prompt fires cleanly, then the remaining queries run in parallel.

[The queries](../app/record/shape.mjs) use local midnight and day strings in the reader’s time zone.

- Show every open to-do. Keep the last 14 days of closed rows in `ended` for **Put back**, outside the open count.
- For Track progress, `past` reads only `Done` rows from 15 to 35 days ago.
- Read `Ready` drafts, active and recently updated sessions, recent activity and the last week of automation runs.
- Read meetings from 14 days ago through 28 days ahead.

On initial open, the page requests the Notion connector's per-viewer call cache (up to a week old) to paint immediately, labels the cached state and refreshes in the background.

Reads wait for queued saves and restart if the owner makes an edit mid-read. Saved values stay pinned over Notion's SQL lag until a list query matches them. If one database fails, its previous good rows remain visible with a stale-part notice.

Because Notion SQL strips URLs from mention-formatted lines in `Links` and `Related work`, `mendRows` (`shape.mjs` `lostLink` and `mendLinks`) fetches affected rows by ID (up to 20 per read, least recently attempted first) to restore URLs from markdown.

Background reads cache complete repairs for an hour or until the row changes, incomplete repairs retry next read and **Fetch again** re-checks missing targets even if labels look unchanged.

## The save path

**Notion is the truth.** The page never writes an old local snapshot back to undo a change (pressing Undo creates a new forward change). Every write decides what to send from a fresh fetch by ID right before writing.

Each to-do mutation runs as one queued unit in order (to-do update, related draft or session row, then `Events` row), computed by `toWrites` when its turn arrives. If the to-do disappeared or changed closure state elsewhere, the unit stops and informs the owner.

Created rows carry an `Action ID` (or `External key` `fetch:<random id>` for Quick action adds via `keyQuery`) and are looked up before retrying creation. Quick action adds display under a temporary ID until Notion returns a page ID, then stay pinned over list lag.

A create succeeds once its response returns a page ID or a lookup finds the row. The page waits 20 seconds for an answer while still accepting a late response (`answered`). Because SQL lookups lag by about a minute and fetch-by-ID needs an unknown ID, an empty lookup allows another attempt only 90 seconds (`LOOK`) after a refusal or 90 seconds after Claude's 130-second tool timeout (`LAND`), totalling 3 minutes 40 seconds.

Before that window elapses, Retry only looks.

Afterward, Quick action adds require the owner's **Add again** confirmation (warning of a possible duplicate), while sessions and events retry directly (duplicate sessions sharing an `Action ID` display as one with a note).

If any part fails or times out, the page reads Notion, shows what actually landed, reports an incomplete save and offers **Retry** (which reads first and writes only missing parts). "Saved" appears only once Notion holds every part. `test/save-checks.mjs` verifies three invariants across every multi-row mutation (truthful screen, honest "Saved" and whole Retry).

**Draft editing (`edit(prep, text, base)`).** Edits run in queue order only while the draft stays `Ready` and a fresh fetch by ID matches `base` or an unconfirmed prior write by this page (`tried`, cleared once confirmed, overwritten by someone else or cleanly rejected). Otherwise nothing is written and the card shows both versions ("Changed while you edited") while pinning Notion's words over lagging lists (`pinText`). Reverting text back to `base` skips writing only when the last save was confirmed (`sure`).

### Checking draft text

Because fetch returns Notion markdown, `textOf` decodes unambiguous text while `wordsIn` treats unescaped formatting tokens (tags other than `<br />`, bare `*`, `_`, `` ` ``, `[`, `]`, or two or more `~` or `$`) as ambiguous.

When ambiguous text was edited within `LAG` (30 seconds, using the fetch's last-edited minute or first-fetch time, never lagging list times), `edit` returns `checking` ("Checking Notion…") and retries up to `CHECKS` (3) times until a list read gives authoritative plain text (after `LAG`) or surfaces "Couldn't check Notion" with Try again.

Plain text matching `base` overwrites external formatting while differing plain text triggers conflict resolution. Writes count as saved only after a read-back confirms them.

Marking a draft used and **Save draft** (`deliver`) use the same `checking` guard, and `deliver` also verifies the frozen route, `Target URL` conversation/thread and live account declaration before calling the draft tool once. Because `~` and `$` escaping was unobserved in live captures, the stand-in tests both `bare` and `escaped` markdown modes in `test/save-checks.mjs`.

Notion has no conditional write primitive, so a narrow race window remains between read and write.

### Sending a message

`preflight(snap)` runs the read-only checks during the hold, in the save queue, each from a fresh read: the sending choice (this browser and the private database, the narrower of the two), the draft, the to-do, the declared account and who it reaches. `dispatch(snap, current, early)` sends what the card drew, once ([ADR 0020](adr/0020-the-page-sends-on-the-owners-press.md)), with `snap` frozen at the press. It reuses `early` (the preflight) when it passed less than 15 seconds ago, else runs `preflight(snap)` again. In the save queue it then takes a short lease on the draft's attempt (`data/users/<id>/sent-<draft id>`), notes the attempt `open`, marks the draft `Sending` in Notion, reads the draft and the to-do once more unchanged, and reads the sending choice last of all. The call itself runs outside the queue, so a slow answer holds up no save, and is never bounded, repeated or aborted.

- **Sent** needs an ID or a link in the answer. The page then saves the to-do with `sentHere` (`changes.mjs`) through the ordinary save path. **Update Fetch** repeats that save only.
- **Refused** needs an error code that proves the call never ran (`NEVER_RAN`). The draft goes back to `Ready`. `tool_error` does not prove it.
- **Unclear** is everything else. The draft stays `Sending`, and `sendState` says when the owner can be asked.

A draft whose attempt is `open` or `sent` is never sent again, even if its row says `Ready`. `test/send-checks.mjs` and `checks/send.mjs` assert on what the stand-in would have delivered (`window.__sent`), not only on the screen.

### The Settings page

The owner's choices live on a private child page of the hub, titled exactly `Settings`, as one `yaml` block of one-line JSON values ([settings-page.mjs](../app/record/settings-page.mjs) reads the block and picks the line a change replaces). `openRecord` finds it in the hub the config names (`hubPageUrl`): only the hub's own child counts, never a page found elsewhere. Its ID is remembered in the private state (`settingsPage`) so the next visit fetches it beside the hub, and is used only once the hub lists it. The page reads it after the record's first read (so it never holds the first paint back) and again on every read the owner or the clock starts. No Settings page (a copy that has not moved) is state `none`: nothing is written.

A change is one line, saved through the same queue, calls and fetch as a to-do:

- **Decided from a fresh fetch by ID.** The line Notion holds must be one the page knows: the line the screen showed when the owner changed it (for typed words, when the typing began: a read may bring a newer line meanwhile, and the field then keeps the words and says so), or one this page wrote or tried there since. The change is bound to the page it was made for: a fetch of the hub beside it must still list that page as its Settings child, else nothing is written, on **Retry** too, and the page reads Settings again. Any other is someone else's newer line. It is shown, said, and never written over, on **Retry** too.
- **The smallest safe edit.** `notion-update-page` with `update_content`, the old line and the new one each between their line breaks. It can change only that line, and changes nothing once Notion no longer holds the old one. Other lines, unknown keys and the owner's own words stay as they are. A key the block lacks goes before its first line. A line written twice, or split across Notion's blocks (code text it holds as several blocks in a row), is not written.
- **Saved only when held.** A fetch after the write must hold the line, and the field says Saved only for the words it sent (the same line asked again while it is saved waits for that save). A refused write is read back at once and an unanswered one after `SETTLE` (it may land late). Held is saved, otherwise not finished, with Retry, which decides again from a fresh fetch. A newer change of the same line waits for the one before it, outside the queue so that one's check can run, and takes the place of one shown as not finished. Undo is a new change.
- **Areas.** An area is one `  - {…}` entry line, found by the line the page knows, else by its name. A rename writes `"was"` with the old name, and the page drops `was` (a quiet write that says nothing) once no to-do row of a whole read holds the old name (a to-do under another and one closed weeks ago count, not only what is listed), since the run never writes to the Settings page.

## The page bundle

`build/page.mjs` packs the app and kit via `vendor/kit/lib/pack.mjs`, then splits the artifact fragment into a small `index.html` (markup and owner config block) plus four sibling files (`app.css`, `app.js`, `kit-assets.js` and `today-people.js`). Because the Artifact publish tool requires an agent to read files it publishes and the full single-file bundle is too large for a chat read, splitting keeps `index.html` small enough to inspect whole while the four asset files publish by path under hash verification.

`build/plugin.mjs` writes the placeholder template into `plugins/fetch/skills/setup/assets/fetch-page/` alongside `SHA256SUMS`. Setup fills placeholders with [plugins/fetch/skills/setup/scripts/fill-page.py](../plugins/fetch/skills/setup/scripts/fill-page.py), verifies hashes with [plugins/fetch/skills/setup/scripts/check-files.py](../plugins/fetch/skills/setup/scripts/check-files.py), and checks publication as described in [the publishing guide](../plugins/fetch/skills/setup/references/publish-page.md). Missing or changed files block use. If no read-back is possible, disclose that only the pre-publication check ran.

Updates keep the owner's `index.html` and replace `app.js`, `app.css` and `kit-assets.js` together.
Include `today-people.js` only when an accepted change names it. Add new markup in `app/main.js` so it reaches older pages.

The bundle contract is currently split across `build/page.mjs`, `build/plugin.mjs`, both Python scripts and `plugins/fetch/skills/setup/references/publish-page.md`. Consolidating it into a proposed `build/bundle.mjs` is tracked in [OPEN.md](OPEN.md) (`#25`).

## Platform rules

Fetch's artifact page follows Claude's artifact sandbox constraints ([platform notes](research/claude-artifacts-2026-11-30.md)).

- **No direct network.** Every external call goes through the host seam (`mcp`, `db`, `user`), and all fonts, styles, icons and marks are bundled or published beside `index.html`.
- **Content Security Policy.** `pack()` writes a strict Content-Security-Policy meta tag (updated with the minified `<style>` SHA-256 hash) into standalone HTML builds (`dist/fetch.html` and `dist/fetch-stand-in.html`). Published artifact fragments (`dist/fetch-artifact.html` and split `index.html`) omit that meta tag to rely on Claude's host CSP and carry an empty `<meta property="csp-nonce">` under which UI SDK injects constructed stylesheets.
- **Full-bleed phone viewport.** `<meta name="claude:viewport-fit-sides" content="cover">` requests full-screen rendering while pinned footers, sheets, toasts and Quick action pad with `env(safe-area-inset-*, 0px)`. The host owns `<meta name="viewport">`, status bar and `theme-color`, and nothing disables zoom (verified by `pnpm test`).
- **Bundle split for publish.** Although artifacts allow up to 16 MB, the page splits into a small `index.html` plus four hash-checked sibling files so agents can inspect and publish reliably.
- **No browser dialogs.** Avoid `alert`, `confirm`, `prompt`, `print`, real form submissions and iframes, using in-page dialogs and Undo instead.
- **Themes and narrow widths.** Light, dark, desktop, 390 px and 320 px layouts are checked by `pnpm check`.

## Names kept for people's pages

Existing published pages keep their original `index.html` and stored keys across updates, so these identifiers remain permanent unless paired with read fallbacks.

- **Markup.** `<!-- TODAY_CONFIG_START -->`, `<!-- TODAY_CONFIG_END -->`, IDs `today-config` and `today-people` and filename `today-people.js`.
- **Stored state.** Artifact DB doc `data/users/<id>` -> `today` and `localStorage` keys `today-read-day` and `today-private`.
- **Setup discovery.** Legacy hub title `Today` and task prefix `Today — Work Sync`.

Internal repo names (such as `fetch:adopted`) and the vendored kit's `--ls-` CSS token prefix stay as they are so kit vendoring remains clean.

## Where state lives

| State | Location | Who can read it |
| --- | --- | --- |
| To-dos, drafts, sessions, events, meetings, roll-ups | Owner's Notion record | Owner and anyone with Notion access |
| The owner's choices (Settings page) | A child page of the owner's hub in Notion | Owner and anyone with Notion access |
| Open item, theme, folds, divider, Progress range, `winSeen`, sidebar pin, ball timestamp, the Settings page's ID | Artifact database under viewer ID | That viewer |
| The sending choice | Browser `localStorage` (`fetch-send:<viewer id>`) and the artifact database (`send`), the narrower counting | That device, that viewer |
| Attempts to send (`sent-<draft id>`: state, time, link, never the words) | Artifact database under viewer ID | That viewer |
| Theme/layout cache and last-read day | Browser `localStorage` | That device |
| Last visit's list answers | Requested from the host’s connector cache | Retention and isolation depend on the host |
| Live view state and pending saves | Tab memory | That tab |
| Personal build settings | `private/settings.json` (git-ignored) | Local builder only |

The page writes its private document (`data/users/<id>` -> `today`) with the store's `update`, only after reading it (or confirming it is missing), so it never overwrites fields written by another tab or newer version. Two rules of that store shape how it writes: an `update` of a missing document is refused, so on a new copy the page creates the document once under a short lease (`thereNow`) with `since` alone before updating it; and `update` merges nested objects so an omitted key stays stored, so a removed key (such as a meeting prep marked unread in `prepRead`) is written as `''` and read as gone.

## The vendored kit

`vendor/kit/` holds the subset of the upstream design kit read by builds (`lib/`, `components/`, `kit/` theme/base styles, icon map and CC0 marks, never the upstream brand adapter). Running `pnpm vendor:kit <kit checkout>` copies from a clean checkout, substitutes the open colour palette, drops licensed marks, rewrites upstream company/repo/maintainer/licensed names via `WORDS`, applies `vendor/kit.patch` and records commit SHA, file hashes and local reasons in `vendor/kit/VENDOR.json`. `scripts/vendor-kit.mjs --verify` fails `pnpm check` on any hand edit. `pack()` resolves `vendor/kit/` relative to `vendor/kit/lib/kit.mjs` and loads `@ui-sdk/*` from root `node_modules`. See [kit.md](kit.md) for usage rules.

## The open-source guard

`scripts/check-open.mjs` runs first in `pnpm check` and `pnpm check:quick`, scanning every tracked text file for licensed names, upstream private names (from git-ignored `private/check-open.local.json`), real full names outside invented fixtures, machine paths, non-example emails and live Notion, artifact, Claude session, scheduled-task or Slack IDs. Example IDs use recognised placeholders (`0123456789abcdef…`, `collection://00000000-0000-4000-8000-…`, `example.com`).

After building the plugin, `pnpm check -- --ci` requires a clean checkout and runs `scripts/check-release.mjs` to verify the generated files, versions, policy copies and hashes.
