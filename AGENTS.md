# Fetch

Fetch is a personal work app: a scheduled Claude agent keeps a private Notion record of one person's to-dos, a Claude
artifact page shows it, and a Claude Code plugin (`fetch`, skills `setup` and `update`) installs and updates each
person's copy.

**Setting up or customising your own Fetch:** follow [plugins/fetch/skills/setup/SKILL.md](plugins/fetch/skills/setup/SKILL.md)
(or run `/fetch:setup` / `/fetch:setup update`) and edit your own scheduled task, Notion record or page. **The routes
below change Fetch's shared repository and template for everyone.**

## Read when you need

- **User-facing overview and install:** [README.md](README.md) (paste-ready onboarding prompt: [START-PROMPT.md](START-PROMPT.md))
- **Code structure, modules, seams, read/save paths:** [docs/architecture.md](docs/architecture.md)
- **Page behaviour, moments, phone layout, pup rules, worst-case data:** [docs/design.md](docs/design.md)
- **Building UI with the vendored kit:** [docs/kit.md](docs/kit.md)
- **Domain vocabulary (exact terms to use and avoid):** [GLOSSARY.md](GLOSSARY.md)
- **Architecture decisions and reasons:** [docs/adr/](docs/adr/)
- **Unproven, open or conflicting items:** [docs/OPEN.md](docs/OPEN.md)

## Where each part lives

| Part | Source | Reaches people as |
| --- | --- | --- |
| The page | `app/` (views, state, styles), `app/record/` (reading and saving Notion), `pup/` (the drawings) | `pnpm build` writes the template into `plugins/fetch/skills/setup/assets/fetch-page/` with `SHA256SUMS`; committed |
| The scheduled agent's instructions | `plugins/fetch/skills/setup/references/automation-work-template.md`; the task's pointer to them is `automation-pointer.md` beside it | each person's private instructions page under their hub, filled by `/fetch:setup`; their scheduled task holds the pointer ([ADR 0020](docs/adr/0020-the-instructions-live-on-a-notion-page.md)) |
| The record's schema | `plugins/fetch/skills/setup/references/notion-schema.md` (single source); the same schema in code is `app/record/shape.mjs` | six Notion databases per person |
| Set-up and update | `plugins/fetch/skills/setup/`, `plugins/fetch/skills/update/` (`CHANGES.md` holds every template version) | the plugin, through the marketplace in `.claude-plugin/` |
| Fonts, icons, colours, tool marks | `brand/` (the brand seam; `brand/open/` is the only adapter here) | inside the built page |
| The design kit | `vendor/kit/`, copied by `scripts/vendor-kit.mjs`; `VENDOR.json` and `vendor/kit.patch` record every local change | inside the built page |
| The open-source guard | `scripts/check-open.mjs` (licensed names, private strings, absolute paths, live IDs in tracked files) | the first step of `pnpm check` |
| The stand-in for Claude's artifact runtime | `host/` (an invented record in `host/fixtures.mjs`, made-up teams in `host/teams.mjs`) | the browser checks and the demo, never a person's page |

## Build and check

Node 24 or later and pnpm. Run `npx playwright install chromium` once.

- `pnpm check:quick` is the fast loop while editing: open-source guard, kit check, and all unit tests (including save and lag checks, ~4 s), plus targeted browser smoke when any file under `app/`, `pup/`, `brand/`, `vendor/kit/`, `build/`, `host/` or `checks/` changed (~11 s; pass `-- --ui` to force it). Smoke runs desktop Work list/rail/split, calendar panel keyboard focus, dark Teams cut, 320 px Work/snooze/search and impact help, and the split build — it does not run 390, dark phone, full desktop/dark/320 walks, or `writes.mjs` (unless `writes.mjs` itself changed). Run `pnpm check` before committing. Prints failures and exact single-case rerun commands (`node checks/look.mjs --only=<words>`, `node checks/writes.mjs --only=<words>`, `node test/save-checks.mjs --only=<words>`, `node --test test/<file>.test.mjs`).
- `pnpm check` is the gate before a commit: runs `pnpm check:open`, `pnpm build`, `pnpm test`, `pnpm build:stand-in`, `pnpm check:browser` (8 browser runs side by side: `writes.mjs`, `capture.mjs`, full `look.mjs` desktop light and dark, full `look.mjs` phone 390 light and dark, full `look.mjs` phone 320, and the split-page check), and `pnpm validate` when the `claude` CLI is on PATH. Quiet by default (~60 s on a Mac; pass `-- --shots` to write `shots/polish/`, `-- --verbose` for every `ok` line). Every step prints `ok`, browser runs end with `no errors logged`, and it exits 0. Check `package.json` for exact commands.
- `pnpm build` runs `build/plugin.mjs`, rewriting `plugins/fetch/skills/setup/assets/fetch-page/` and `SHA256SUMS`
  together. Commit rebuilt files with the source that changed them; a change there with no source change means the
  committed build was stale.
- `pnpm validate` runs `claude plugin validate --strict` on the marketplace and the plugin. Run it after any change
  under `.claude-plugin/` or `plugins/`.
- After a clean build run `pnpm check:release` to check the staged generated files, versions, licences and hashes.
  For directory submission run `claude plugin validate ./plugins/fetch --profile directory` too.
- Screenshots go to `shots/` (git-ignored). Pass `-- --shots` to `pnpm check` (or run standalone `node checks/look.mjs`) when you want fresh `shots/polish/` pictures to inspect. Failure screenshots save to `shots/fail/` automatically.

## Routes

**Change how the page looks or behaves.** Read [docs/design.md](docs/design.md) and [docs/kit.md](docs/kit.md). Edit
`app/` or `pup/marks.html`, `pup/scenes.html` and `pup/stickers/` (never `pup/scene-defs.gen.mjs` or `app/folders.gen.mjs`, which are generated on every build).
Run `pnpm check`, then inspect `shots/polish/` and, for the phone, `node checks/phone-board.mjs` (and `--dark`) for a
contact sheet in `shots/phone/`. Check the phone whenever a change touches All work or a walk. A change to an opened to-do: `node checks/detail-shots.mjs` (with `--dark`, `--phone`) pictures every kind in `shots/detail/`. A change to a prepared card: `node checks/prepared-shots.mjs` (with `--dark`, `--phone`) pictures every kind and state, with a contact sheet at `shots/prepared/index.html`. A change reaches people
through a release (below): new set-ups publish the rebuilt files, and existing pages take them as a `CHANGES.md` entry
with `**Files:**` through `/fetch:update`.

**What is new must arrive in the app's files.** A person's page keeps the `index.html` it was set up with (it holds
their config block), and an update republishes only the app's files. Anything new the script or styles need that an
older page's markup lacks must be added by the script when the page opens (as `app/main.js` does for the pup's scenes).
A change to `app/body.html` alone reaches new installs only.

**Change how the page reads or saves Notion.** Edit `app/record/`. The rule it holds is *Notion is the truth*: the page
never writes an earlier value back to undo its own change, decides each write from the row as Notion holds it, and says
"Saved" only when Notion holds every part ([docs/architecture.md](docs/architecture.md), the save path). The save checks
(`test/save-checks.mjs`, run by `pnpm test`) replay every multi-row change with each write refused, hung and late; add a
check there that fails before your change. Keep the stand-in lagging the way Notion does (a property change 15 to 20
seconds, a new row about a minute); a stand-in that answers at once hides the bugs this path has had.

**Change the record's schema.** Edit `notion-schema.md`, then `notion-setup.md` (how set-up creates it), the automation
template (what writes it), `app/record/shape.mjs` (what the page reads and writes) and `host/fixtures.mjs`. Existing
records take an addition as a `record` change in `CHANGES.md`.

**Editing, shortening or moving setup, update or scheduled instructions?** Follow
[the instruction checks](docs/instruction-checks.md) before editing and compare the results afterward.

**Change what the scheduled agent does.** Edit `automation-work-template.md`. Add the change to `CHANGES.md` under the
next template version as exact **Before** and **After** pairs that `/fetch:update` can merge into a person's copy; keep
each pair to the lines it edits and the fewest unchanged lines around them needed to find the place exactly once (a
large **Before** block turns any personal edit inside it into a conflict).
Prove it with one run on a throwaway Notion record: the heartbeat's coverage line ends `0 source errors` with every
enabled source read in full, no two open to-dos share an `External key`, no `Links` line is lost, and nothing was sent.

**Change the skills' instructions** (`SKILL.md`, `references/`, `CHANGES.md`). Load the `writing-for-agents` skill
first (when installed in your environment). Every instruction change gets a review by a second model before release. Test through the installed command
(`/fetch:setup` in a fresh chat), the way a person arrives: a test that reads the skill file directly passes while the
command is broken. Keep model invocation on for both skills; with it off, the command could not load the skill.

**Release.** A plugin-only change to set-up or update instructions raises the plugin version without changing the
template version when no change to an installed record, automation or page is needed. A template release is one commit: the source change, the rebuilt page files and `SHA256SUMS`, a `CHANGES.md` entry under a new
template version (a released version never gains entries; new ones open the next version), `template_version` in the
automation template's Settings, and `version` in `plugins/fetch/.claude-plugin/plugin.json`. The plugin's version pins
what people get: a commit that does not bump it reaches nobody. Steps: [CONTRIBUTING.md](CONTRIBUTING.md).

**Change the kit.** `vendor/kit/` is never edited by hand (`pnpm check` fails when a file differs from `VENDOR.json`).
A kit change goes to the upstream kit first, then comes here by `pnpm vendor:kit <kit checkout>` in a commit of its own
titled `vendor kit @<short sha>`. What only Fetch needs stays in `app/page.css`. Fetch's local changes to the kit live
in `vendor/kit.patch` (the brand seam's code, and design fixes decided for Fetch that wait for the kit) and in
`scripts/vendor-kit.mjs` (the data changes and `WORDS`); each file they touch is listed with its reason under `local`
in `VENDOR.json`.

**Publish a build.** Two builds are published by hand, never by set-up: the demo (`pnpm build:stand-in`, then
`dist/fetch-stand-in.html`, invented data only) and a builder's own page bound to their record
(`private/settings.json`, then `pnpm build`, which writes `dist/fetch-artifact.html`; publish it to your own artifact's
link and keep that link in `private/`, never in git). The Artifact tool has an agent read a file it did not write before
publishing it, and these files are too large to read whole. Brief the publishing agent to run the build itself and
inspect the output (read the small files, sample and search the large ones) so it publishes what it has seen. The tool
takes files only from the session's working folders or its scratchpad: an agent working elsewhere copies the build there
and checks the copies' hashes first.

**Change the brand.** Edit `brand/open/`. Everything there must be openly licensed and named in [NOTICE](NOTICE). A
build with another brand points `FETCH_BRAND` at an adapter module outside this repository; the interface is at the top
of `brand/index.mjs`, with what an edition may also change (the pup's drawings, extra CSS, folder pictures for its
own areas, its teams, the colleague directory through `FETCH_PEOPLE`) and why it builds in a copy of the repository,
never in a checkout. The open edition brings no teams; to see or check them, open the stand-in with `?teams`.

## Rules that hold (must never break)

- **Keep the pup's ids, classes and markers.** `pup/marks.html` and `pup/scenes.html` are the single source of truth;
  `pup/scene-defs.gen.mjs` is generated on every build. `pup/pup.mjs` extracts from `/* pup:start */`…`/* pup:end */`,
  `/* scenes:start */`…`/* scenes:end */`, `<svg id="pup-defs">`, `<svg id="scene-defs">`, `p-*` part ids, and `#m-*` /
  `#s-*` symbol ids. Its `.pup`, `.scene`, `.fm-*` and `.sc-*` CSS rules must remain standalone class selectors with no
  ancestor selector, because CSS reaches inside `<use>` shadow trees only through standalone classes. Removing or
  renaming any id, class or marker breaks the build, `app/main.js` or older published pages.
- **The record's schema is additive only.** `plugins/fetch/skills/setup/references/notion-schema.md` is the single
  source of truth, mirrored in `app/record/shape.mjs`. Only add properties, select options or views; never rename or
  remove existing ones, because existing owners' records and older pages depend on them.
- **Hash-checked app files only.** Set-up and update publish `app.css`, `app.js`, `kit-assets.js` and `today-people.js`
  from `plugins/fetch/skills/setup/assets/fetch-page/` and nowhere else, checked against `SHA256SUMS` by
  `scripts/check-files.py` before publishing and again on what the page serves. `pnpm build` writes the files and
  `SHA256SUMS` together: never hand-edit files in `assets/fetch-page/`, skip the hash check, or add a route that copies
  app code from an artifact, a link or Notion.
- **Private stays private.** No real to-do titles, colleagues' names, channel names, meeting titles, message text,
  Notion, artifact or scheduled-task IDs or URLs, or personal details go into git, fixtures, screenshots, test output,
  reports or anything sent to an outside service. Example content is invented. `private/` is git-ignored and holds one
  person's own settings; `dist/` and `shots/` are git-ignored build output. Open none of them when a task does not need
  them, and copy nothing from them into tracked files. Enforced by `scripts/check-open.mjs` (`pnpm check:open`).
- **Nothing licensed.** No font, icon set, colour value or logo that is not openly licensed enters the repository or a
  build made here. Nothing is read from a brand checkout outside the repository. Enforced by `scripts/check-open.mjs`
  and `scripts/vendor-kit.mjs --verify`.
- **Nothing is sent for anyone.** The scheduled agent and every test write to Notion only: no chat message, email,
  ticket edit, calendar change or push notification. Tests that need a real record use a throwaway one. The page
  never sends either: on the person's own press of Save draft it may put a prepared message in their own Slack or
  Gmail drafts, a private draft in their own account, which is not sending
  ([ADR 0016](docs/adr/0016-the-page-saves-drafts-on-the-owners-press.md)). Checks use only the stand-in's Slack, Gmail
  and Google Calendar. On the owner's press the page may put a private busy block on their own calendar.
  It invites, notifies and declines no one
  ([ADR 0017](docs/adr/0017-the-page-blocks-time-on-the-owners-press.md)).
- **Keep the legacy names.** `TODAY_CONFIG_START` / `TODAY_CONFIG_END`, the ids `today-config` and `today-people`, the
  file `today-people.js`, the stored keys (`today-read-day`, `today-private`, the artifact database doc `today`), and
  the `Today` hub / `Today — Work Sync` task names live in people's published pages, hubs and stored state. Renaming
  them breaks existing copies; any rename needs a fallback that reads the old name.
- **Words for structure.** In comments and docs about the code's shape, use module, interface, implementation, depth,
  seam, adapter, leverage and locality as the `codebase-design` skill defines them (when installed).
- **A change of direction is a refactor.** Delete what the old direction left (files, exports, doc lines) and say what
  you deleted. Git history keeps the old state.
