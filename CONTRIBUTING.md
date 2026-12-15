# Contributing to Fetch

Fetch is in early alpha. Documentation improvements, invented examples and focused bug fixes are welcome.
For a new source, agent, storage choice or redesign, open a short proposal first. Describe what an owner
needs and how an existing copy would keep working. The maintainer decides scope and releases.

Search existing issues first. Keep each pull request to one change. Describe what you saw, what you
expected and how you checked it. Show visual changes with invented data only. If an agent helped, read
its changes and verify them yourself. Treat other contributors respectfully. Use the
[private reporting route](SECURITY.md#reporting-a-problem) for sensitive problems.

Contribute only work you are entitled to submit under [Apache 2.0](LICENSE). Keep third-party
licences and credits intact. See [TRADEMARK.md](TRADEMARK.md) for public forks. For the project’s
structure and change rules read [architecture](docs/architecture.md) and [AGENTS.md](AGENTS.md).

## Set up

Node 24 or later, pnpm 10 and Python 3.

```
pnpm install
npx playwright install chromium
pnpm check
```

`pnpm check` passes on a fresh clone with no account and no private file: every check runs over the stand-in for
Claude's artifact runtime and an invented Notion record (`host/`).

## The checks

| Command | What it proves |
| --- | --- |
| `pnpm check:open` | The open-source guard (`scripts/check-open.mjs`): no tracked file holds a real person's full name, an absolute path, or a live Notion, artifact, scheduled-task or Slack ID, nor any word in the maintainer's git-ignored `private/check-open.local.json` (licensed names, the kit's company, a handle); and `vendor/kit/` matches `VENDOR.json` (`scripts/vendor-kit.mjs --verify`) |
| `pnpm test` | Unit tests through each module's interface: days and the clock (`test/days.test.mjs`), Progress's counts (`signals`), the trail's text helpers (`text`), the record's shape both ways (`shape`), the stand-in's lag and `LAG = 30 s` guard (`lag.test.mjs`), and the save checks (`save.test.mjs` shards `test/save-checks.mjs` in parallel: every change that writes more than one row, with each write refused, hung and late) |
| `pnpm check:quick` | Fast loop during work (`scripts/check.mjs --quick`): `check:open`, `vendor:kit --verify`, and `pnpm test` (~4 s), plus targeted browser smoke (desktop Work list/rail/split, calendar panel keyboard focus, dark Teams cut, 320 px Work/snooze/search and impact help, and split build) when any file under `app/`, `pup/`, `brand/`, `vendor/kit/`, `build/`, `host/` or `checks/` changed (~11 s; pass `-- --ui` to force it). Quiet on pass; prints failing lines, rerun commands, and what was not run |
| `pnpm build` | Rebuilds the page template into the plugin with `SHA256SUMS`, and stops if its config block holds anything but placeholders |
| `pnpm build:stand-in` | `dist/fetch-stand-in.html`: the page over the stand-in, and the same page split into its five files |
| `pnpm check:browser` | `checks/all.mjs`: seven runs side by side under one shared page budget derived from CPU count and memory (`--jobs=N` or `FETCH_JOBS` to change it): `checks/writes.mjs`, full `checks/look.mjs` at desktop width light and dark, phone 390 light and dark, and phone 320 light, plus the split-page check (`--file=../dist/fetch-stand-in/index.html --mode=split`). Quiet and `--no-shots` by default (`--shots` saves `shots/polish/`, `--verbose` prints every `ok` line; failures save a screenshot to `shots/fail/`). Standalone `checks/look.mjs` without `--mode` still runs the full suite and writes `shots/polish/` |
| `pnpm validate` | `claude plugin validate --strict` on the marketplace and the plugin |
| `pnpm check` | All of the above, in order (`scripts/check.mjs`); `pnpm validate` runs when the `claude` CLI is on PATH and is skipped with a line saying so otherwise. The gate before every commit |
| `pnpm check:release` | After a clean rebuild, compare generated files against the Git index, check the plugin version against the template and change history, compare shipped policies and check the four app hashes |

The browser runs should finish with `no errors logged`. A fresh clone runs the generic privacy checks.
The maintainer also runs the private word list before publication. Review and stage any regenerated files,
then run `pnpm check:release` separately. The basic gate is `pnpm check`, which rebuilds files in place.

A browser check moves the page's clock on rather than waiting in real time (`checks/settle.mjs`): every page installs
Playwright's clock, paused, so the page's time moves only when the check moves it and lands on the same second on every
machine. The stand-in still lags as Notion does on it. `pass(page, ms)` lets that much of the page's time go by at once,
its timers firing in order; `settle(page, ms)`, the pause after a press, also ends the transitions due in that time and
waits out a smooth scroll; `until(page, what)` moves the time on in small steps until a selector, locator or condition
holds (in place of `waitForSelector`, which would wait forever on a paused clock). The 5-minute background re-read is
off except in the one case that checks it (`installClock(page, opts, { poll: true })`). Wait in real time only where a
check looks at an animation itself. A new
case in `checks/writes.mjs` is a `check(name, async () => { const { q, c } = await fresh(); …; await c.close(); })`
block beside the ones it belongs with (`checks/cases.mjs` runs them side by side and prints each one's lines together);
`node checks/writes.mjs --only=<words of its name>` runs it alone (words no case's name holds fail the run).

How long the browser runs take depends on the machine: the page budget is about one page per core. On a 10-core Mac
they take about 25 seconds; on GitHub's runner (2 vCPU, a budget of 2) they run two at a time in about three and a half minutes.
`checks/phone-shots.mjs` stays for manual contact sheets (`node checks/phone-board.mjs`).

On every pull request, GitHub runs `pnpm check` and then compares the committed page files with the fresh build it
made (`.github/workflows/check.yml`; a difference means the committed build was stale). Not in the gate yet: the
worst-case datasets ([docs/OPEN.md](docs/OPEN.md)). After a change to how the page draws long or many things, look at it against the
worst cases listed in [docs/design.md](docs/design.md) by hand.

## Data

Made-up data only. Fixtures, screenshots, test names and commit messages hold no real to-do, person, channel,
meeting or message. When a check needs a new kind of row, add it to `host/fixtures.mjs` with invented words.

The stand-in lags the way Notion's SQL does (a property change shows after 15 to 20 seconds, a new row after about a
minute, a fetch by id at once). Keep it that way: the save path's worst bugs showed only against a lagging record.

## Review

- **Code that saves to Notion** (`app/record/`) gets a review by a second model that did not write it, with the save
  checks' three questions: does the screen show what a fresh read of Notion would show, is "Saved" said only over the
  whole change, and does Retry end with every part in Notion exactly once.
- **Instruction text** (the skills, their references, the automation template, `CHANGES.md`) gets a second-model
  review before release, and one run through the installed command in a fresh chat.
- **A change to the automation** is proven by one run on a throwaway Notion record, with the four checks in
  [AGENTS.md](AGENTS.md) ("Change what the scheduled agent does").

## Release

For a plugin-only correction that does not change installed records, automation text or page files,
raise the plugin version and keep the template number. Describe the change in the release notes.
For example, the new review command arrives on plugin refresh without a record migration.

A template release is one commit (or one merge) that holds:

1. The source change, `pnpm check` passing.
2. The rebuilt `plugins/fetch/skills/setup/assets/fetch-page/` files and their `SHA256SUMS`.
3. A `CHANGES.md` entry under a new template version (a released version never gains entries; any new change opens the
   next version): **Before** and **After** pairs for an `automation` change (each holding only the lines it edits and
   the fewest unchanged lines around them needed to find the place exactly once; a large **Before** block turns any
   personal edit inside it into a conflict), the property, option or view for a `record` change, and `**Files:**`
   naming the app's files for a `page` change.
4. `template_version` raised in the Settings block of `automation-work-template.md`.
5. `version` raised in `plugins/fetch/.claude-plugin/plugin.json`, the template version as its major number. Installs
   pin to this version, so a commit that does not raise it reaches nobody.
6. `pnpm validate` and `pnpm check:release` passing. For a directory submission also run
   `claude plugin validate ./plugins/fetch --profile directory`. Verify the installed command from a fresh chat.

Tag the commit with the version. A draft version stays marked as a draft in `CHANGES.md` and as a pre-release in
`plugin.json` (for example `9.0.0-alpha.1`).

Before the first public release, confirm the destination and reporting channel. Review the exact public
files and any history, branches, attachments, logs and discussions that would be visible. Check session links in commit messages and pull requests with their owners.
Verify the setup prompt with the final repository link.
Publish only the stand-in for a demo, with the licence, notices and third-party texts. Never distribute
a personal build or a file copied from an existing artifact.

## The kit and the brand

`vendor/kit/` is a copy of an upstream design kit and is never edited here; re-vendor with
`pnpm vendor:kit <kit checkout>` in its own commit. The brand seam (`brand/`) is where fonts, icons, colour values and
tool marks enter a build; anything added there must be openly licensed and listed in [NOTICE](NOTICE).
