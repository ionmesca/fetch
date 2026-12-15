# Architecture

For contributors. How the code is shaped as it stands on 14 December 2026, in the vocabulary of the `codebase-design`
skill: a **module** has an **interface** (what a caller must know) and an **implementation**; a module is **deep** when
a small interface hides a lot; a **seam** is where behaviour can vary without editing in place, and an **adapter** is
one thing that fills a seam. Why it is shaped this way: [adr/](adr/).

## The tree

```
.claude-plugin/marketplace.json    the marketplace: one plugin, "fetch", source ./plugins/fetch
plugins/fetch/                     the plugin; the only folder Claude Code copies to a person's machine
  .claude-plugin/plugin.json       name "fetch", licence and current plugin version
  LICENSE, NOTICE.md, licenses/   licence and credits shipped with the plugin
  TRADEMARK.md                     use of the name and pup
  skills/setup/                    /fetch:setup
    SKILL.md, references/          the steps; the schema, Notion set-up, publishing, transcripts, areas, the two automation templates
    scripts/                       fill-page.py (the config block), check-files.py (hashes)
    assets/fetch-page/             BUILT AND COMMITTED: index.html, app.css, app.js, kit-assets.js, today-people.js, SHA256SUMS
  skills/update/                   /fetch:update; CHANGES.md holds every template version
app/                               the page's source
  entry.mjs                        the page as a person opens it: start(window.claude)
  start.mjs                        reads the config and directory from the markup, opens the record, starts the page
                                   (with the teams its caller brings, else the build's)
  main.js                          the three views and the walk, state, every control
  body.html, page.css              markup and the page's own styles over the kit's tokens
  folders.gen.mjs                  an edition's own folder pictures and its teams (generated, committed; the open
                                   build has neither)
  days.mjs                         every date: day keys, the injectable clock, the page's reckoning
  capture.mjs                      a to-do typed in Quick action read into a title and its days, pure
  signals.mjs                      the rules Track progress counts by, pure
  progress.mjs                     what Track progress shows, counted from plain lists, pure
  fetched.mjs                      what counts as fetched since the last look, pure
  changes.mjs                      the owner's changes to a to-do, by name, and a read merged into the sitting
  groups.mjs                       a to-do's standing, and Work's grouping and order, pure
  text.mjs                         a trail line's where and how long ago; a prep's text read as a brief, pure
  record/index.mjs                 THE RECORD: openRecord(host, config, { directory })
  record/shape.mjs                 the schema in code: queries, rows to page data, a change to writes
  record/send.mjs                  a message draft's route, read strictly from `Send to`, and the Slack or Gmail draft call
  record/calendar.mjs              the Google Calendar call that blocks a planned time, and the event's id and link from its answer
  record/settings.mjs              the owner's Settings block as text: read, and an edit made keeping its comments, pure
  record/hub.mjs                   the hub page: its Settings read, and one edit saved and read back (adr/0019)
  settings-view.mjs                the Settings view as HTML, pure
pup/                               the pup: marks.html, scenes.html (the drawings), stickers/ (the medals', badges' and paw's
                                   pictures), pup.mjs, scene-defs.gen.mjs (generated, committed)
host/                              the stand-in for Claude's artifact runtime: stand-in.mjs, stand-in-entry.mjs, fixtures.mjs (invented),
                                   teams.mjs (five made-up teams, brought only when the address asks: ?teams)
brand/                             the brand seam: index.mjs picks the adapter; open/ is the only one here
build/                             page.mjs (one build, writes dist/), plugin.mjs (the template into the plugin), people.mjs (an edition's directory),
                                   folders.mjs (an edition's folder pictures and teams, checked)
vendor/kit/                        the design kit's slice, copied by scripts/vendor-kit.mjs; VENDOR.json; vendor/kit.patch
test/                              node --test: days, capture, signals, progress, fetched, changes, groups, text, shape, the save checks
checks/                            browser checks over the stand-in: look, writes, capture, phone shots, phone board, detail shots
scripts/                           vendor-kit.mjs (copy the kit, or --verify it), check-open.mjs (the open-source guard),
                                   area-pictures.mjs (the instructions' table of folder pictures)
private/                           git-ignored; one person's own settings
dist/, shots/                      git-ignored build output and screenshots
```

## Seams

### The host seam (two adapters)

What the page asks of Claude's artifact runtime: `host.use(name)` for `mcp` (the person's Notion connector), `db` (the
artifact's own per-user database) and `user`. The record module takes the host as an argument; nothing else in `app/`
touches it.

- **Adapter 1, Claude's runtime:** `app/entry.mjs` passes `window.claude`.
- **Adapter 2, the stand-in:** `host/stand-in.mjs` answers the page's SQL from the invented record in
  `host/fixtures.mjs`, exactly as the connector would (a query must be one `shape.mjs` writes, or it fails), applies
  writes, and keeps private state in memory. Checks can make any call fail, slow down or lag
  (`window.__notionFail`, `__notionDelay`, `__notionLag`, `__notionPropLag`). It lags like Notion's SQL, measured on a
  real record: a property change shows in queries after 15 to 20 seconds, a new row after about a minute, a fetch by id
  at once. `host/stand-in-entry.mjs` starts the page on it in a browser; `test/harness.mjs` uses it in Node on a
  hand-moved clock. With `?teams` in the address the stand-in's rows carry `Area team` and the entry brings the
  page five made-up teams (`host/teams.mjs`, passed through the build's own check); `?teams=record` is the rows
  alone and `?teams=brought` the teams alone. Without it the stand-in has no teams, as the open edition has none.

Every browser check and the save checks run through adapter 2, so no check needs an account.

### The brand seam (one adapter here)

Where fonts, icon glyphs, colour values and tool marks enter a build. The interface is one object, documented at the
top of `brand/index.mjs`: `name`, `font { family, stack, file(weight) }`, `colours`, `glyph(kitName)`, `logos`,
`logo(source)`.

- **The open adapter** (`brand/open/`): Figtree, Phosphor Regular mapped from the kit's icon names, the palette in
  `tokens.json`, Simple Icons marks. It reads nothing outside `node_modules`.
- **Another adapter** is chosen with `FETCH_BRAND=<path>` and lives outside this repository with whatever it is
  licensed to read.

**An edition** is a build of this code with another adapter, for a group that has its own font, icons and colleague
directory. Five things make one, none of them used by this repository's own builds:

- **The pup and extra CSS**, two optional members of the adapter: `pup(sheet, text)` is handed each of the pup's
  drawings (`'marks'`, `'scenes'`, `'peek'`) before `pup/pup.mjs` packs it and returns the text to use, for a bandana
  in another colour or a mark drawn on it; `css` goes after `app/page.css`, for what another font or icon set needs
  moved.
- **Folder pictures for its own areas**, a third optional member: `folders` is a list of `{ name, d, words, emoji,
  gloss, pair? }`: the picture's name, its path data (one stroked path on the 24 grid, drawn as the page's own are),
  the lower-case whole words in an area's name that choose it (a team's name), the stickers that choose it (may be
  empty), what it suits (for `area-pictures.md`), and which of the eight pairs it wears (0 to 7; without it a stable
  pick from its name). `build/folders.mjs` checks every entry (`d` holds path commands and numbers only and is under
  600 characters, the name is no picture's already, the words are lower-case) and a bad one stops the build with its
  name. `build/page.mjs` writes the checked list into `app/folders.gen.mjs`, which `app/sets.mjs` reads: the page
  takes path data from nowhere else. The pictures are appended after the page's own (`folderSet(own)`, from `OWN`
  on), so every other folder keeps its number, and none is ever picked by chance: an area wears one only when its
  sticker is one of the picture's emoji or its name holds one of its words, and those are tried before the area's
  own sticker and the page's words, so an area named for a team wears the team's picture. In such a build
  `scripts/area-pictures.mjs` lists them after the page's own, and Every mark shows them in a row of their own.
- **Its teams**, a fourth optional member: `teams` is a list of `{ name, cut, folder }`
  ([ADR 0018](adr/0018-a-team-is-text-on-the-to-dos-area.md)). `name` is the team as the record's `Area team` writes
  it. `cut` is its colour cut, one small `<svg>` of shapes and their paint. `folder` is its folder picture: the name
  of one of the page's own pictures (the page draws its own), or `{ d }`, one stroked path on the 24 grid.
  `build/folders.mjs` (`editionTeams`) checks every entry (the cut holds no script, link, image, text, style or
  reference and is under 16,000 characters; the folder names a real picture or holds path data only) and a bad one
  stops the build with its name. A checked cut becomes an image's data address, so the page draws it as an image
  and never as markup. `build/page.mjs` writes the checked list into `app/folders.gen.mjs` beside the folder
  pictures. `folderSet(own, teams)` gives each team eight folders after the edition's own pictures, one in each
  pair, so an area that has a team wears the team's picture in the colour its folder had, and `cutOf(team)` is the
  cut. The page makes its set when it starts (`startPage(source, { teams })`): the build's teams, unless the caller
  brings others, which only the stand-in does. With no teams the set is the open build's, folder for folder.
- **The colleague directory**: `FETCH_PEOPLE=<path>` names a JSON file, first name → `{ name, title, img }`
  (`build/people.mjs`), which becomes `today-people.js`. Unset, the directory is `{}`.
- **Nothing licensed in a tracked file.** An edition builds with `node build/page.mjs --template` in a copy of the
  repository made by `git archive`. `build/plugin.mjs`, which writes the committed template, stops when `FETCH_BRAND`
  or `FETCH_PEOPLE` is set, and `build/page.mjs` stops rather than write drawings an adapter changed into a
  checkout's `pup/scene-defs.gen.mjs`, or the folder pictures and teams it brings into a checkout's
  `app/folders.gen.mjs`.

The kit reaches the seam through one module, `vendor/kit/lib/brand-source.mjs`. That file is Fetch's, at the path
the kit imports its brand from; with the patches to `lib/kit.mjs` and `lib/theme.mjs` it is the only edit to the kit's
code, and `VENDOR.json` lists each with its reason. All of them should go upstream as the kit's own brand seam.

### Not seams

The colleague directory is a parameter, not a seam: `openRecord` takes `{ directory }`, and this repository's builds
pass `{}`, so faces fall back to doodles (`app/sets.mjs`); an edition's build names its own with `FETCH_PEOPLE`. The two automation templates are content the skill chooses between. A
record store other than Notion has no second adapter in sight; `shape.mjs` stays Notion-shaped.

## Modules

| Module | Interface | What it hides |
| --- | --- | --- |
| `app/record/index.mjs` | `openRecord(host, config, { directory })` → the page's source: `now()`, `pref`, `setPref`, `seen`, `save(before, after)`, `edit(prep, text, base)`, `draftable(via)`, `deliver(route, snap)`, `add({ title, due, doOn })`, `zone()`, `freezeBlock(t, slot)`, `block(snap, current)`, `retryLink(id)`, `calendarAccount()`, `rememberBlock(id, value)`, `relistCalendar()`, `refresh()`, `retry()`, `readFailed()`, `start(app)`, `settings` (hub.mjs), `hours()` | Reading (paging, the call cache, side-by-side reads, retries), the save queue and its checks, private prefs, Notion's lag |
| `app/record/send.mjs` | `routeOf(sendTo, kind, target)`, `slackLink(url)`, `draftCall(route, snapshot)`, `subjectOf(route)`, `VIA`, `DRAFT_TOOLS`, `draftNames(via)` | A message draft's route from its `Send to` JSON, refused rather than guessed, and the input of the one draft tool Save draft calls. Pure; `deliver` in index.mjs makes the call, once, and never sends (ADR 0016) |
| `app/record/calendar.mjs` | `blockCall(slot, { title, timeZone })`, `eventOf(payload)`, `acceptsBlock(schema, input)`, `matchesBlock(event, input, start, end)`, `zoneOf(tz)`, `calendarLink(url)` | A planned slot as the Google Calendar call that makes a private busy event, and the event's id and link from its answer. Pure; `block` in index.mjs makes the call, once (ADR 0017) |
| `app/record/settings.mjs` | `blockOf`, `parse`, `read`, `apply`, `holds`, `inverse`, `editsOf`, `hoursOf`, `hoursText`, `SOURCES`, `OPTIONS` | The owner's `Settings` block as text: found in the hub's markdown, read by a small parser for the YAML it uses (no dependency), and each edit the Settings view makes worked out on the text so its comments and layout stay, given only when it reads back as that one field changed and the block held what the person saw, then turned into old → new text, whole lines found once in the page. Pure |
| `app/record/hub.mjs` | `openHub({ call, config, sleep, trouble })` → `{ read, save, url }`; `idOf` | The hub page: found from the config's `hubPageUrl` (else above the to-dos' database), read, and one edit at a time saved as `update_content`, read back, said saved only when the hub holds it, with the edit that undoes what was written; somebody else's value is kept and told; failures come in plain words (adr/0019) |
| `app/settings-view.mjs` | `settingsHTML(state, pieces)`, `savedWords`, `mootWords`, `settingName` | The Settings view as HTML from plain state: the owner's own fields to change, and what Fetch keeps or the task holds, folded; each piece named (`data-part`), so `main.js` draws again only the ones that changed. The words for how a change went. Pure; `main.js` runs its presses and holds what is typed |
| `app/record/shape.mjs` | `queries`, `rowQuery`, `actionQuery`, `keyQuery`, `addTodo`, `inputOf`, `answer`, `toPage`, `toWrites`, `clearWake`, `statusOf`, `STATUS`, `lostLink`, `mendLinks`, and the value writers (`pageId`, `iso`, `list`, `multi`, `dsUrl`, `dsId`) | The schema: which rows the page reads and the SQL for them, rows to page data, a change to the writes that save it. Pure. Its `answer` is what lets the stand-in reply exactly as Notion's SQL would |
| `app/capture.mjs` | `parseCapture(text, { today })`, `saidOf(parsed, today)`, `todayIn(zone)` | How a to-do typed in Quick action is read: which words are a due day, which a day to do it on, the title left, and that said back. Pure; days are day keys |
| `app/days.mjs` | day keys, `now()`, `setNow()`, `todayKey()`, the working day (`DAY_START`, `DAY_END`, `setWorkingDay`), and the reckoning (`fit`, `parseSnooze`, `whenText`, `busyMinutes`, `earlierPages`) | Time zones and the clock; every reckoning takes "now" as an argument so it is tested without waiting |
| `app/sets.mjs` | `palette`, `hash`, `folderOf`, `folder`, `jacket`, `THEMES`, `MOTIF_NAMES`, `PICTURES`, `PLAIN_STICKERS`, `NEUTRAL`, `PLAIN`, `pairOf`, `nameOf`, `folderSet`, `OWN`, `OWN_PICTURES`, `OWN_TEAMS`, `teamKey`, `doodle`, `doodleAt`, `doodlePaper`, `DOODLES` | The drawn sets: an area's folder (its team's picture where the edition brings that team, else the picture its sticker or a word of its name names, the one place words and emoji become pictures), a team's colour cut, and a person's doodle, picked from names, on one palette. `hash` is the stable number they are picked by, and with `exact` the number a meeting prep's read mark is kept under. Pure |
| `app/play.mjs` | `playPup()` → `{ react, schedule }` | The big pup of an empty place: following the pointer, the throw and the catch, its answers to a to-do done |
| `app/signals.mjs` | `pile`, `median`, `streak`, `bestDay`, `LEVELS`, `levelOf`, `waited`, `cleared`, `IMPACT`, `focusOf`, `SHELF`, `UNITS`, `shelfFit` | The rules Track progress counts by and its game's, from plain lists |
| `app/progress.mjs` | `progressOf({ today, days, cols, open, aside, record, met })`, `RANGES`, `rangeOf`, `movedOf`, `spotlightOf`, `startOf`, `bundled`, `closedIn`, `STATES` | Everything Track progress shows, each number with the to-dos it counts: the spotlight and its evidence line, people per area, the shelf by impact, the level and badges, closing times, done against open, what came in, the pile and what nothing explains, open by state, open over a week. Pure; `main.js` draws it (the block headed "Track progress") and `shape.mjs` reads the evidence line with its `movedOf` |
| `app/fetched.mjs` | `fetchedOf`, `lookOf`, `isOpeningDay`, `nothingFetched`, `toolsOf` | What the automation brought since the last look: which to-dos are new, with news or done for you, from which moment, and when the first run's batch is no delivery. Pure; `main.js` binds the page's data to it |
| `app/changes.mjs` | the changes `remember`, `done`, `notMine`, `sent`, `started`, `setState`, `mine`, `replied`, `snooze`, `wake`, `plan`, `stretch`, `unplan`, `putBack`; `merge(held, read, first)`, `letGo(id, items, read)` | What each of the owner's changes does to a to-do (one "plan a time" for the sheet, a drop and a kept suggestion), what Put back and a line's Undo take back (the close alone; the change that gave the line), and what the page holds after a read: lines acted on kept, to-dos closed elsewhere held closed. `main.js` adds the toast, Undo and the walk; the save checks and the harness run the same functions |
| `app/groups.mjs` | the standing `live`, `inWalk`, `stateOf`, `NAME`, `partOf`, `onToday`, `dayOf`, `overdue`, `readyOf`, `RS`; the grouping `GROUPS`, `FOCUS`, `PRI`, `focusKey`, `personKey`, `byDay`, `groupsOf`, `scopeOf`; `LISTS`, `listControls`, `oldFolds` | Where a to-do stands, the day it is on (from a day off, the next working day), which Focus group takes it, the groups of a list by Focus, Person, Area, Priority, Team, Work type or Status, their order and the order inside one, the stored list controls made whole (Team a choice only where the edition brings teams), and the folds a page of version 7 stored read as today's groups. Pure: a group is plain data, and `main.js` draws its mark |
| `app/main.js` | `startPage(source, { teams })` | The DOM: three views and the walk, state, every control through one click handler, Undo for every change. About 2,700 lines behind one function |
| `pup/pup.mjs` | `pup(edit?)` → `{ defs, css, scenes }` | Extraction from the two drawing sheets, and `stickers/` drawn into `css` as `.art[data-art]`; it writes nothing. `build/page.mjs` writes `scene-defs.gen.mjs` |

Tests reach each module through its interface: `test/shape.test.mjs` through `shape.mjs`'s exports (plus `forTests`
for row readers), the save checks through `openRecord` over the stand-in, making each change with `changes.mjs`'s own
functions and taking each read in with its `merge`, as the page does.

## The read path

The page reads on open, on return to the tab and every five minutes while visible. Pressing the fetched time
or choosing Fetch again also starts a read. `readFailed()` records a failed or partial read independently of
save errors and missed sources in the automation. Seven lists over five databases (`shape.mjs`, `queries`; the Daily Roll-up is not read), each one SQL query, fifty rows a call,
paged until a page comes back empty. On the first read the
first call goes alone, because it is the one that asks the person to allow Notion; then every list is read side by
side.

The window: every open to-do, those closed in the last 14 days, the drafts, sessions and activity for them, the last
week's runs, meetings from 14 days back to 28 ahead, and on its own (`past`) to-dos done 15 to 35 days back, which only
Track progress counts. The window's edges are days in the reader's time zone, so an edge is bound as two values: the
instant its local midnight begins, and the day itself.

The connector keeps each list call's answer for up to a week (its call cache, per viewer and artifact, inside Claude).
The first read of a visit asks for those kept answers, so the page opens on the last visit's copy at once, says so, and
reads Notion again behind it.

A read waits for the saves before it, and is thrown away and read again if the person changed something while it ran,
since it would put an older value back on screen. Notion's SQL lags behind writes, so what the page saved is held on
screen until a list read agrees with it. When one database cannot be read, its last good rows stay and the page says
which part is not fresh.

Notion's SQL drops a mention's target: a URL in `Links` or `Related work` that Notion turned into a mention (or a link
on the words) comes back as a line with its label and no URL. A to-do with such a line is read once more by its id
(the connector's fetch, which keeps the URL in its markdown), and the lines take their URLs back from it
(`shape.mjs`, `lostLink` and `mendLinks`; `index.mjs`, `mendRows`). An inline mention or Markdown link already carries its
destination, including in meeting notes and activity. Fetch again checks missing targets even if the labels
look unchanged. Background reads reuse complete repairs until the row changes or an hour passes. An incomplete
lookup is retried on the next read. Each read checks up to 20 rows, least recently attempted first.

What the page reads of a to-do is everything the opened to-do shows: each event's author (the person's own words
too, as `mine`; they are never new to them), each session's state, who started it, when and its result, the meeting a
prep is linked to, and a closed to-do's outcome and the time it was closed. The to-dos closed in the window are held
with the open ones, marked `ended`, so any of them opens (and offers Put back); every count of open work leaves them out.

## The save path

**Notion is the truth.** The page never writes an earlier value back to undo its own change (Undo, which the person
presses, is a change like any other). It decides what to write from the row as Notion holds it, read by id just before
the write, never from its own copy.

A change is one unit per to-do, its parts in order: the to-do's own write, the rows that belong to its meaning (a
draft marked used, a session started or cancelled), its line in `Events`. Units run one at a time, each worked out by
`toWrites` only when its turn comes. A to-do gone, or closed or reopened elsewhere since the page read it, stops the
change and the page says so. A created row carries an `Action ID` and is looked for by it before it is made again. A to-do added in Quick action is a unit of
its own with one part, the create: it carries an `External key` (`fetch:<random id>`), is looked for by it
(`keyQuery`) before it is made again, shows under a temporary id until Notion gives it a page, and is held over
Notion's lagging lists like any row the page created.

A create counts as made when its answer names the new page, or a lookup finds its row. An answer that names none is a
lost answer. The page waits 20 s for an answer but still takes one that comes later (`answered`), which settles the
create whatever the page has said since. A lookup is SQL, where a new row shows only after about a minute, and the
fetch that does not lag needs an id the page lacks, so an empty lookup says a create did not land only 90 s (`LOOK`)
after Notion refused it, or, unanswered, 90 s after the 130 s (`LAND`) Claude's runtime gives a call: 3 min 40 s from
sending. Before that, Retry only looks. After it, an unanswered create may in theory still land: a to-do is added again
only on the person's Add again, with that said; a session or a line of activity on Retry (two sessions with one
`Action ID` show as one, and the page says so).

When a part is refused or does not answer, the page reads what Notion holds, shows it, says the change is not
finished, and offers Retry; Retry reads first and sends only what is missing. "Saved" is said only when Notion holds
every part. `test/save-checks.mjs` holds the page to this with three questions per change: truthful (the screen
shows what a fresh read would), honest ("Saved" only over the whole change) and whole (Retry ends with every part in
Notion exactly once).

A message's words edited on the page (`edit(prep, text, base)`) are written exactly as typed, in turn with the
changes, and only while the draft is Ready and Notion still holds `base`, the words the edit started from, or words the
page itself wrote there whose landing no fetch has confirmed yet (`tried`, per Prepared row: every write or read-back
that did not answer, kept until a fetch shows the words landed, someone else's, or the draft gone; a later write that
fails cleanly takes out only its own words); otherwise nothing is written and the page shows both versions for the
person to choose (changed while you edited), and holds Notion's words on screen over the lists' lag, as it holds its own
saved words over every version a lagging list may still give (`pinText`). So words typed back after an unconfirmed edit (A to B, then back to A) are an ordinary edit written against
what Notion holds (B, or A when B never landed), never a blind write-back; the page (`main.js`, `saveEdit`) takes words
equal to `base` for saved without asking only while its last save there was confirmed (`sure`). The words compared are
a fetch's of the row just before the write, never a list's: a list lags a property change by up to 20 s and would
hide another writer's newer words, or the page's own last write. A fetch gives Notion's markdown (special characters
escaped, a new line as `<br />`), read back to the words by `textOf` (shape.mjs). Markdown it cannot read back for sure
(a tag other than `<br />`, or bare `*`, `_`, `` ` ``, `[`, `]`, or two or more `~` or `$`) may be rich text whose plain
words differ, or only those characters, as in "$5 or $10" or "snake_case_name": the page never guesses
(`wordsIn`, index.mjs). Once the row's last edit is older than `LAG` (30 s, above the lists' measured 15 to 20 s), a
list read of that row gives its plain words, and they are the truth for the comparison; until then nothing is written
or saved and the answer is `checking`, with how long to wait. How recent the edit is comes from the fetch's last
edited time (a whole minute, as Notion's API gives it, counted to its end), else from when the page first fetched
that markdown; never from the list row, whose times lag with it. The page shows "Checking Notion…" and asks again
when the wait is over, up to `CHECKS` (3) times, then says "Couldn’t check Notion" with Try again. Plain words of a
formatted value that differ from `base` are changed while you edited; plain words equal to it are written over, so an edit
on the page keeps the words and drops formatting made elsewhere. The write's answer proves nothing: an answer marked
as the tool's error fails, and the words count as saved only once a fetch of the row holds them (read back the same
way, so words just written whose markdown is ambiguous are `checking` until the lists catch up). Marking a draft or
brief used compares the copied words the same way (the change waits while `checking`, and the page says so), and is
read back by fetch the same way before it counts. Save draft (`deliver`) compares too, after the edits queued before
it: the row must still be Ready and unexpired with the very words and route the press froze (its `Send to`, and a
`Target URL` permalink naming the same conversation and thread), and the declaration, listed again just before the
call, must still give the account the button named; else nothing is called (`checking` asks the page to press on
itself once the wait is over). Which characters the real connector's fetch escapes is taken from one record (8 Dec);
`~` and `$` were not seen there, so the stand-in plays both conventions (`window.__notionMarkdown`: `bare` or
`escaped`) and the save checks run each.

A save cannot be made conditional on what Notion holds, so a narrow window remains between the read and the write.

## The page bundle

`build/page.mjs` packs the app with the kit (`vendor/kit/lib/pack.mjs`) into one page, then splits it into a small
`index.html` (about 10 KB: the markup and the person's config block) and four files beside it: `app.css` (styles and
the font), `app.js` (the app and the UI SDK), `kit-assets.js` (icons and marks) and `today-people.js` (the colleague
directory, empty here). The publish tool has an agent read a page before publishing it; a 10 KB page fits a chat, the
whole bundle does not, so the four files are published by path and checked by hash and sample.

`build/plugin.mjs` builds the template (every config slot left as a `__PLACEHOLDER__` token), copies it into the
plugin, and writes `SHA256SUMS` over the four app files. Set-up fills the slots with `scripts/fill-page.py`, checks the
copies with `scripts/check-files.py`, publishes, and checks again what the page serves.

An update republishes only the app's files; a person's `index.html` is never replaced. So what is new must arrive in
`app.js` or `app.css`: the script adds what an older page's markup lacks when the page opens.

The bundle's contract (file names, markers, placeholders, the split, the hash list) is spread over `build/page.mjs`,
`build/plugin.mjs`, both scripts and `references/publish-page.md`. Deepening it into one module is open
([OPEN.md](OPEN.md)).

## Platform rules

A Claude artifact page runs in a locked sandbox, and Fetch's page keeps its rules
([research/claude-artifacts-2026-11-30.md](research/claude-artifacts-2026-11-30.md)):

- **No network of its own.** The page makes no request to another host. Notion comes through the viewer's own
  connector (`mcp`), private state through the artifact's database (`db`), and the viewer through `user`, all by the
  host seam. Fonts, styles, icons and marks are inlined or published beside the page.
- **A strict CSP.** `pack()` writes the page's Content-Security-Policy for the whole page; the published fragment
  carries an empty `<meta property="csp-nonce">`, under which UI SDK uses constructed stylesheets.
- **The whole screen on a phone.** `<meta name="claude:viewport-fit-sides" content="cover">` asks the host for the
  whole screen. The host's frame pads the page for the notch and the home bar; what the page pins to its foot (the
  tabs, a walk's bar, the sheet, toasts) and fixes over itself (search) pads for them on its own, with
  `env(safe-area-inset-*, 0px)`, which is nothing where the host has padded. The host owns the viewport, the status
  bar and `theme-color`: the published page carries no `<meta name="viewport">` of its own, and nothing anywhere turns
  zoom off (`pnpm test` checks it).
- **Size.** A page may be 16 MB. Fetch's is about 0.8 MB, but an agent reads a page before publishing it, so the page
  itself is kept to about 10 KB and the four files go beside it (the page bundle, above).
- **No browser dialogs.** No `alert`, `confirm`, `prompt`, print, real form submit or frame of another site; Undo and
  the page's own dialogs stand in.
- **Light, dark and 390 px wide**, checked by `pnpm check`.

## Names kept for people's pages

A person's published page keeps its `index.html` from set-up, and stored state outlives every update. These names stay
as they are:

- in the page's markup: `<!-- TODAY_CONFIG_START -->` / `<!-- TODAY_CONFIG_END -->`, the ids `today-config` and
  `today-people`, the file `today-people.js`;
- in stored state: the artifact database document `data/users/<id>` → `today`, and the `localStorage` keys
  `today-read-day` and `today-private`;
- in set-up: a hub named `Today` and a task whose name starts `Today — Work Sync` are found and reused.

Names that live only in this repository were renamed freely (build outputs, the page's `fetch:adopted` event).
`--ls-` is the kit's token prefix and stays, so the kit vendors cleanly.

## Where state lives

| State | Where | Who can read it |
| --- | --- | --- |
| To-dos, drafts, sessions, events, meetings, roll-ups | The person's Notion record | The person, and whoever they share the hub with |
| What was opened, theme, folded groups, divider, Progress range and what it has shown (`winSeen`), folded side, when the ball was taken | The artifact's database, under the viewer's id | That viewer |
| A copy of the theme and layout, the day of the last read | The browser's `localStorage` | That device |
| The last visit's list answers | The connector's call cache, inside Claude | That viewer, for that artifact |
| To-dos on screen, pending saves | Memory | That tab |
| One builder's own settings | `private/settings.json`, read by `build/page.mjs` when present | Never committed |

## The vendored kit

`vendor/kit/` is the slice of an upstream design kit a build reads: `lib/` (pack, kit, gen, theme, assign, motion,
logo, colour, page, indicator), every component (pack reads them all), the theme and base styles, the icon map and the
CC0 marks. `pnpm vendor:kit <kit checkout>` copies it from a clean checkout, replaces the theme's colour values with
the open palette, drops the marks the kit read from a licensed source, applies `vendor/kit.patch`, and writes
`VENDOR.json` (the kit commit, every file's sha256, and each local change with its reason). The kit's own brand
adapter is never copied.

Besides the brand seam, the copy changes only words: `WORDS` in the script rewords the places the kit names the company
it was made in, its private repositories, its maintainer and its licensed font and icon set, so this repository names
none of them. `pnpm check` runs `scripts/vendor-kit.mjs --verify`, which fails when a vendored file differs from
`VENDOR.json`.

`pack()` resolves its root from `vendor/kit/lib/kit.mjs`, so it reads `vendor/kit/components/` and `vendor/kit/kit/`
unchanged, and `@ui-sdk/*` resolves from the root `node_modules`. How the page uses the kit: [kit.md](kit.md).

## The open-source guard

`scripts/check-open.mjs`, the first step of `pnpm check`, reads every tracked file for what must never be here: licensed
font and icon names, the kit's company and private repositories, a maintainer's handle or name, absolute paths, and
live Notion, artifact, scheduled-task and Slack IDs. Example IDs are made up in ways it recognises (`0123456789abcdef…`,
`collection://00000000-0000-4000-8000-…`, `example.com`). Not checked yet: that the committed page files match a fresh
build ([OPEN.md](OPEN.md)).
