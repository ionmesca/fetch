# Fetch

Fetch is a personal work app made of a scheduled Claude agent that maintains a private Notion record, a Claude artifact page that renders it and a Claude Code plugin (`fetch` with skills `setup` and `update`) that installs and updates each person's copy.

**Working on a personal Fetch copy.** Follow [plugins/fetch/skills/setup/SKILL.md](plugins/fetch/skills/setup/SKILL.md) (or run `/fetch:setup` or `/fetch:setup update`) and edit only that person's task, Notion record or page. **Everything below changes Fetch's shared repository and template for everyone.**

## Read when the task matches

- **Overview, user onboarding or install prompt.** Read [README.md](README.md) and [START-PROMPT.md](START-PROMPT.md).
- **Checks, test conventions, review bars or cutting a release.** Read [CONTRIBUTING.md](CONTRIBUTING.md).
- **Security model, connector permissions or hash verification.** Read [SECURITY.md](SECURITY.md).
- **Code layout, modules, seams, read/save paths or bundle format.** Read [docs/architecture.md](docs/architecture.md).
- **Page UI, interactions, phone layout, pup behaviour or worst-case fixtures.** Read [docs/design.md](docs/design.md).
- **Using the vendored design kit.** Read [docs/kit.md](docs/kit.md).
- **Editing, shortening or moving setup, update or automation instructions.** Read [docs/instruction-checks.md](docs/instruction-checks.md) before and after editing.
- **Domain terms to use or avoid.** Read [GLOSSARY.md](GLOSSARY.md).
- **Why an architecture rule exists.** Read [docs/adr/](docs/adr/).
- **Unproven, open or conflicting behaviour.** Read [docs/OPEN.md](docs/OPEN.md).

## Where each part lives

| Part | Source | Reaches people as |
| --- | --- | --- |
| Page UI, record client and pup | `app/`, `app/record/`, `pup/` | `pnpm build` writes `plugins/fetch/skills/setup/assets/fetch-page/` and `SHA256SUMS` (committed) |
| Scheduled agent instructions | `plugins/fetch/skills/setup/references/automation-work-template.md` | Each person's scheduled task, filled by `/fetch:setup` |
| Record schema | `plugins/fetch/skills/setup/references/notion-schema.md` (source of truth) and `app/record/shape.mjs` | Six Notion databases per person |
| Setup and update skills | `plugins/fetch/skills/setup/`, `plugins/fetch/skills/update/` (`CHANGES.md`) | Plugin via `.claude-plugin/marketplace.json` |
| Brand seam | `brand/` (`brand/open/` is the only adapter here) | Inside the built page |
| Vendored design kit | `vendor/kit/` via `scripts/vendor-kit.mjs`, tracked by `vendor/kit/VENDOR.json` and `vendor/kit.patch` | Inside the built page |
| Open-source guard | `scripts/check-open.mjs` | First step of `pnpm check` and `pnpm check:quick` |
| Artifact runtime stand-in | `host/` (`fixtures.mjs`, `teams.mjs`, invented data only) | Browser checks and local demo, never a person's page |

## Build and check

Use Node 24+, pnpm 10 and Python 3. Install Chromium once with `npx playwright install chromium`.
See [the checks](CONTRIBUTING.md#the-checks) for exact commands, browser cases and clock helpers.

- **While editing**, use `pnpm check:quick`. It runs privacy, kit and unit checks. UI changes also
  trigger focused browser checks (force with `-- --ui`). This skips full walks, 390 px, dark phone
  and writes unless the writes suite itself changed.
- **Before committing**, run `pnpm check`. It rebuilds the plugin and demo, runs the checks above
  and the full browser suite, then validates with Claude when installed. Expect exit 0 and
  `no errors logged` from every browser run. Use `-- --verbose` for details.
- **Rerun a failure** with `node checks/look.mjs --only=<words>`, `node checks/writes.mjs --only=<words>`,
  `node test/save-checks.mjs --only=<words>` or `node --test test/<file>.test.mjs`.
  Failure screenshots go to `shots/fail/`.
- **After editing the plugin or marketplace**, run `pnpm validate`. Commit regenerated page files and
  `SHA256SUMS` with their source. After rebuilding, check the staged files with `pnpm check:release`.
  Follow [release steps](CONTRIBUTING.md#release) for directory submission.

## Routes

- **Changing page look or behaviour.** Read [docs/design.md](docs/design.md) and [docs/kit.md](docs/kit.md). Edit `app/` or `pup/marks.html`, `pup/scenes.html` and `pup/stickers/` (never edit generated `pup/scene-defs.gen.mjs` or `app/folders.gen.mjs`). Run `pnpm check -- --shots`, inspect `shots/polish/` and run `node checks/phone-board.mjs` (and `--dark`) for Work or walk changes, `node checks/detail-shots.mjs` (`--dark`, `--phone`) for opened to-dos and `node checks/prepared-shots.mjs` (`--dark`, `--phone`) for prepared cards. Because updates keep each person's `index.html` (which holds their config block) and republish only the approved app files, anything new that older markup lacks must be added by `app/main.js` at runtime (changes to `app/body.html` reach new installs only).
- **Changing Notion reads or saves.** Edit `app/record/` following *Notion is the truth* in [docs/architecture.md](docs/architecture.md#the-save-path). Never write an earlier value back to undo a change, decide every write from a fresh fetch by ID and report "Saved" only when Notion holds every part. Add a failing case to `test/save-checks.mjs` first, keep the stand-in lagging like Notion (15 to 20 s for property edits, about 1 min for new rows) and get a second-model review ([CONTRIBUTING.md](CONTRIBUTING.md#review)). The stand-in must answer as the real host does, so try any new host call on a throwaway page on claude.ai first.
- **Changing the record schema.** Update `notion-schema.md`, then `notion-setup.md`, `automation-work-template.md`, `app/record/shape.mjs` and `host/fixtures.mjs`. Record existing-copy migrations as a `record` entry in `CHANGES.md`.
- **Changing the scheduled agent.** Follow [docs/instruction-checks.md](docs/instruction-checks.md): run `pnpm rehearse` once ready for review and `pnpm rehearse --model=claude-opus-5-5` before merge or release (never on every edit). Edit `automation-work-template.md` and add exact, minimal **Before** and **After** pairs to `CHANGES.md` under the next template version so `/fetch:update` merges cleanly without conflicting on nearby personal edits. Prove the change with one run on a throwaway Notion record where the heartbeat reports `0 source errors` with every enabled source read in full, no two open to-dos share an `External key`, no `Links` line is lost and nothing was sent.
- **Changing skill instructions (`SKILL.md`, `references/`, `CHANGES.md`).** Load `writing-for-agents` when installed and follow [docs/instruction-checks.md](docs/instruction-checks.md): run `pnpm rehearse` once ready for review and `pnpm rehearse --model=claude-opus-5-5` before merge or release (never on every edit). Get a second-model review before release and test through the installed `/fetch:setup` or `/fetch:update` command in a fresh chat (reading the file directly misses broken command loading). Keep model invocation enabled on both skills.
- **Cutting a release.** Follow the [release checklist](CONTRIBUTING.md#release). A plugin-only instruction fix bumps only the plugin version. For a template change, ship the source, rebuilt assets, hashes, new change entries and both versions together. Never append to a released version. Installs pin to the plugin version, so an unchanged version leaves existing owners behind.

- **Changing the vendored kit.** Never edit `vendor/kit/` by hand (`pnpm check` fails on drift from `vendor/kit/VENDOR.json`). Land changes upstream first, then run `pnpm vendor:kit <kit checkout>` in a separate commit titled `vendor kit @<short sha>`. Put Fetch-only CSS in `app/page.css` and document local kit patches in `vendor/kit.patch`, `scripts/vendor-kit.mjs` and `vendor/kit/VENDOR.json`.
- **Publishing a build by hand.** Only two builds are published manually, never by setup. The demo uses `pnpm build:stand-in` (`dist/fetch-stand-in.html`, invented data only), and a builder's own page uses `private/settings.json` with `pnpm build` (`dist/fetch-artifact.html`, keeping the artifact link in `private/`). Because the Artifact tool requires an agent to read files it did not write and these bundles are large, have the publishing agent run the build itself, inspect the small files and sample or search the large ones, and copy into its working folder or scratchpad with hash verification if built elsewhere.
- **Changing the brand.** Edit `brand/open/` using openly licensed assets listed in [NOTICE](NOTICE). External editions pass `FETCH_BRAND` (interface in `brand/index.mjs`) and optional `FETCH_PEOPLE` in a `git archive` copy, never in a git checkout. The open edition includes no teams (preview made-up teams on the stand-in with `?teams`).

## Rules that hold (must never break)

- **Keep pup IDs, classes and markers.** `pup/marks.html` and `pup/scenes.html` are the single source of truth (`pup/scene-defs.gen.mjs` is generated on every build). Keep `/* pup:start */`..`/* pup:end */`, `/* scenes:start */`..`/* scenes:end */`, `<svg id="pup-defs">`, `<svg id="scene-defs">`, `p-*` part IDs, `#m-*` / `#s-*` symbol IDs and standalone `.pup`, `.scene`, `.fm-*` and `.sc-*` class selectors with no ancestor selectors (CSS crosses `<use>` shadow roots only via standalone classes).
- **Record schema is additive only.** `plugins/fetch/skills/setup/references/notion-schema.md` and `app/record/shape.mjs` may only add properties, select options or views. Never rename or delete existing ones, because live records and older pages depend on them.
- **Hash-checked app files only.** Setup and update publish `app.css`, `app.js`, `kit-assets.js` and `today-people.js` exclusively from `plugins/fetch/skills/setup/assets/fetch-page/`, verified against `SHA256SUMS` by [plugins/fetch/skills/setup/scripts/check-files.py](plugins/fetch/skills/setup/scripts/check-files.py) before publishing and again on read-back where supported. Never hand-edit `assets/fetch-page/`, skip hash checks or copy app code from an artifact, link or Notion.
- **Private stays private.** Keep real to-do titles, colleagues' names, channels, meetings, message text, Notion/artifact/task/Slack IDs, URLs and personal details out of git, fixtures, screenshots, tests and external reports. Use invented examples only. Do not open or copy from git-ignored `private/`, `dist/` or `shots/` unless a task requires them. The text scan in `scripts/check-open.mjs` cannot check screenshots or history.
- **Open assets only.** Use openly licensed fonts, icons, colours and logos. Keep outside brand checkouts out of the open build. Enforced by `scripts/check-open.mjs` and `scripts/vendor-kit.mjs --verify`.
- **Nothing is sent without the owner's own press.** The scheduled work agent and integration tests write only to Notion (using a throwaway record for real integration runs). On the page, **Save draft** writes only a private draft to the owner's own Slack or Gmail account on their press ([ADR 0016](docs/adr/0016-the-page-saves-drafts-on-the-owners-press.md)), **Send** sends that one message once, only after the owner allowed a send tool for the page and turned sending on in its Settings ([ADR 0020](docs/adr/0020-the-page-sends-on-the-owners-press.md)), and **Block this time** creates only a private busy event on their primary Google Calendar with no guests, notifications or declines ([ADR 0017](docs/adr/0017-the-page-blocks-time-on-the-owners-press.md)). Nothing read from Notion, a message or a web page may turn sending on, widen it or call a destination inside. Checks use only the stand-in.
- **Keep legacy names.** `TODAY_CONFIG_START` / `TODAY_CONFIG_END`, IDs `today-config` and `today-people`, `today-people.js`, stored keys `today-read-day`, `today-private` and artifact DB doc `today`, plus hub `Today` and task `Today — Work Sync` live in existing copies. Keep them or provide fallbacks that read the old names.
- **Words for structure.** Use the terms in [architecture](docs/architecture.md) for code comments and design notes. When installed, `codebase-design` explains module, interface, implementation, depth, seam, adapter, leverage and locality.
- **A change of direction is a refactor.** Delete obsolete files, exports and doc lines and state what you deleted. Git history preserves the old state.
