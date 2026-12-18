# Contributing to Fetch

Fetch is in early alpha. Documentation improvements, invented examples and focused bug fixes are welcome. Before building a new source, agent, storage backend or redesign, open a short proposal describing what an owner needs and how existing copies keep working. The maintainer decides scope and releases.

Search existing issues first. Keep each pull request to one change and treat contributors respectfully. Describe what you saw, what you expected and how you checked it, using invented data for all visual changes. If an agent helped, read and verify its changes yourself. Use [the private reporting route](SECURITY.md#reporting-a-problem) for security issues.

Submit only work you are entitled to contribute under [Apache 2.0](LICENSE) and keep third-party notices intact. See [TRADEMARK.md](TRADEMARK.md) for public forks, [docs/architecture.md](docs/architecture.md) for code structure and [AGENTS.md](AGENTS.md) for change rules and invariants.

## Set up

Requires Node 24 or later, pnpm 10 and Python 3.

```sh
pnpm install
npx playwright install chromium
pnpm check
```

`pnpm check` passes on a fresh clone with no account and no private files because every check runs over the local stand-in and invented Notion record in `host/`.

## The checks

See `package.json`, [scripts/check.mjs](scripts/check.mjs) and [checks/all.mjs](checks/all.mjs) for exact flags and definitions.

| Command | What it runs and proves |
| --- | --- |
| `pnpm check:open` | Runs `scripts/check-open.mjs` (blocks real names, machine paths, live IDs, non-example emails and any rules in git-ignored `private/check-open.local.json`) and `scripts/vendor-kit.mjs --verify` (confirms `vendor/kit/` matches `vendor/kit/VENDOR.json`) |
| `pnpm test` | Runs `node --test "test/*.test.mjs"` across all unit, instruction, lag and parallel save checks (`test/save-checks.mjs` replays every multi-row write refused, hung and late) |
| `pnpm check:quick` | Runs `scripts/check.mjs --quick` for fast local iteration (`check:open`, `vendor:kit --verify`, `pnpm test`, plus targeted browser smoke when page, pup, brand, kit, build, host or check files changed, pass `-- --ui` to force). Prints skipped suites and exact rerun commands on failure |
| `pnpm build` | Runs `build/plugin.mjs`, rebuilding `plugins/fetch/skills/setup/assets/fetch-page/` and `SHA256SUMS`, failing if the config block holds anything except placeholders |
| `pnpm build:stand-in` | Runs `build/page.mjs --stub`, writing single-file `dist/fetch-stand-in.html` and split `dist/fetch-stand-in/` over the stand-in |
| `pnpm check:browser` | Runs `checks/all.mjs` across all 8 browser suites under a CPU/memory page budget (`--jobs=N` or `FETCH_JOBS`), covering `writes.mjs`, `capture.mjs`, full `look.mjs` (desktop light, desktop dark, phone 390 light, phone 390 dark, phone 320 light) and split-page `look.mjs`. Quiet and `--no-shots` by default (`--shots` writes `shots/polish/`, `--verbose` prints every `ok`, failures save to `shots/fail/`) |
| `pnpm validate` | Runs `claude plugin validate --strict` on the marketplace and `./plugins/fetch` |
| `pnpm check` | Runs the privacy and kit checks, build, unit tests, demo build and full browser suite. Validates the plugin when `claude` is on PATH. Required before committing. |
| `pnpm check:release` | Runs `scripts/check-release.mjs` after a clean rebuild, checking generated files against the Git index, version alignment across `plugin.json`, template and `CHANGES.md`, shipped policy copies and `SHA256SUMS` |

Browser runs must finish with `no errors logged`. A fresh clone runs generic privacy checks, while the maintainer also runs the private word list before publishing. Stage any regenerated build files and run `pnpm check:release` separately after `pnpm check`.

**Browser clock and cases.** Every browser check installs Playwright's paused clock via `checks/settle.mjs` so time advances deterministically while preserving Notion's stand-in lag. Use `pass(page, ms)` to advance timers, `settle(page, ms)` after clicks (finishes transitions and smooth scrolls) and `until(page, what)` instead of `waitForSelector` (which hangs on a paused clock). The 5-minute background poll is disabled unless enabled with `installClock(page, opts, { poll: true })`. Wait in real time only when inspecting an animation itself. Add write checks as `check(name, async () => { ... })` blocks in `checks/writes.mjs` and run one case with `node checks/writes.mjs --only=<words>`.

The browser budget allocates roughly one page per core (~1 minute on a 10-core Mac, ~7 minutes on a 2-vCPU GitHub runner). Use `node checks/phone-shots.mjs` and `node checks/phone-board.mjs` for manual phone contact sheets.

On every pull request and push to `main`, GitHub runs `pnpm check -- --ci`. It builds the plugin once, fails if the checkout changed and runs the same checks as `pnpm check:release` before the unit and browser tests. Use this command in a clean checkout to reproduce the workflow locally.

Inspect [worst-case visual datasets](docs/design.md#worst-case-data) by hand after layout changes. The browser checks don't cover them yet.

## Data

Use invented data only across fixtures, screenshots, test names and commit messages. Add new row kinds to `host/fixtures.mjs` with made-up text. Keep the stand-in's lag matching Notion SQL (15 to 20 seconds for property changes, about 1 minute for new rows, instant fetch by ID) because the hardest save bugs only appear under lag.

## Review

- **Save path (`app/record/`).** Requires review by a second model that did not write it, checking that the screen matches a fresh read of Notion, "Saved" appears only after every part lands and Retry leaves every part in Notion once.
- **Instructions (`SKILL.md`, `references/`, `automation-work-template.md`, `CHANGES.md`).** Requires a second-model review, `pnpm rehearse` once ready for review ([docs/instruction-checks.md](docs/instruction-checks.md); never on every edit), and `pnpm rehearse --model=claude-opus-5-5` plus one fresh-chat run through the installed command before merge or release.
- **Automation changes.** Requires one proving run on a throwaway Notion record passing the four checks in [AGENTS.md](AGENTS.md#routes).

## Release

For a plugin-only instruction fix that requires no record, automation or page migration, run `pnpm rehearse --model=claude-opus-5-5`, bump `version` in `plugins/fetch/.claude-plugin/plugin.json` while keeping the template version unchanged, and note the change in release notes.

A template release ships as one commit (or merge) containing all of the following.

1. Source changes with `pnpm check` passing.
2. Rebuilt `plugins/fetch/skills/setup/assets/fetch-page/` files and `SHA256SUMS`, and `assets/RELEASED` brought up to the last release with `node scripts/released-pages.mjs`.
3. A new version section in `plugins/fetch/skills/update/CHANGES.md` (never append entries to a released version), with minimal **Before** / **After** blocks for `automation` changes (small enough to avoid conflicting on personal edits), exact properties/options/views for `record` changes and `**Files:**` for `page` changes.
4. `template_version` bumped in `plugins/fetch/skills/setup/references/automation-work-template.md`.
5. `version` bumped in `plugins/fetch/.claude-plugin/plugin.json` with the template version as its major number (installs pin to this version).
6. `pnpm validate`, `pnpm check:release` and (for instruction changes) `pnpm rehearse --model=claude-opus-5-5` passing (plus `claude plugin validate ./plugins/fetch --profile directory` for directory submissions), verified from a fresh chat using the installed command.
7. Open a brand-new throwaway copy of the page on claude.ai (never an existing copy and not the stand-in), open a to-do, switch between light and dark, reload, and confirm the artifact's database holds the notes (the stand-in was once kinder than the real store and hid a bug).

Tag the commit with the version. Keep draft releases marked as drafts in `CHANGES.md` and pre-release in `plugin.json` (for example `10.0.2-alpha`).

For a public demo, distribute only the stand-in (`dist/fetch-stand-in.html`) with the licence, notices and third-party texts. Never distribute a personal build or files copied from a live artifact, and check commit messages, pull requests and attachments for private session links or data.

## The kit and the brand

Never edit `vendor/kit/` by hand. Update the upstream kit first and re-vendor with `pnpm vendor:kit <kit checkout>` in its own commit. Everything added under `brand/open/` must be openly licensed and credited in [NOTICE](NOTICE).
