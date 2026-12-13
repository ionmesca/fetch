# What is open

As of 11 December 2026. Each item is written to become an issue once the repository has a public home: a title, what is
known, and what would close it. Decisions already taken are in [adr/](adr/); how things work is in the other docs.

## Before the first public release

1. **Choose Fetch's licence.** No public licence is granted yet (while private, [README.md](../README.md) grants invited
   people interim permission to run and modify their own copy without redistributing). Settle the vendored kit's licence
   at the same time (`vendor/kit/`, see [NOTICE](../NOTICE)), and update `NOTICE` and `plugins/fetch/NOTICE.md`. The
   plugin directory's own check (`claude plugin validate --profile directory`) fails until a `LICENSE` file or a
   `license` in `plugin.json` exists.
2. **A security contact.** [SECURITY.md](../SECURITY.md) needs a private address for reports.
3. **The marketplace's name and owner.** `.claude-plugin/marketplace.json` names the marketplace `fetch-marketplace`
   and its owner `Fetch`. A GitHub marketplace is fetched by `<owner>/<repo>`; pick names that will not clash with
   another author's, and update the install lines in the README and `docs/setup.md`.
4. **A plugin icon.** `pnpm validate` passes with one warning: the plugin has no icon (`.claude-plugin/icon.png`, a
   square PNG of 512 to 2048 px).
5. **A hosted demo.** The stand-in page (`pnpm build:stand-in`) shows the app over invented data; publish it as a
   public page so people can see Fetch before installing.
6. **Release version 7.** Version 7 is the first release from this repository (versions 5 and 6 never left draft) and is still a draft (`7.0.0-alpha`).
   Before it leaves draft: a read of the wording of changes 5-1 and 5-2, a second-model review of the instruction
   text, what is left of security findings 2 and 3 (item 19), and one set-up in a fresh chat through the installed
   command (item 8). The template's Settings already say `template_version: "5"`; until the release, a set-up made
   from this source claims a version that is not out.
7. **Who the commits say wrote them.** Every commit's author and committer is the maintainer's GitHub no-reply
   address, which names their GitHub account. That is right if the repository is published under that account. If it
   is published elsewhere, rewrite the authorship once before the first push, while the history is short.

## Unproven

8. **`/fetch:setup` and `/fetch:update` from this marketplace.** The skills were renamed (`setup`, `update`) and the
   command wrappers dropped when Fetch moved here. Neither has been run through the installed command in a fresh chat
   since. Close by installing from a clean machine and running a whole set-up and an update.
9. **The first Notion "Allow" on the page is often missed.** People opening a new page have read "Notion is not
   available here", and reconnecting Notion did not help. What worked: open the page in a new Claude session, or
   switch Notion's read tools to blocked and back to allowed. Why the ask is missed is not established (most likely the
   page was first opened in the session that published it), and the fix has not been confirmed twice on one account.
10. **Set-up from other surfaces.** Untested: whether a chat's scheduled-task tool takes both times in one schedule line
   and takes the model; the question tool, the scheduled-task tool and the publish tool in Cowork and the web app;
   publishing the app's files by path from the plugin's folder in Cowork. All testing so far was in Claude Code and
   one desktop-app session.
11. **Why the skills need model invocation on.** With it off, the command could not load the skill. Other plugins use
    that pattern and reportedly work; the difference is unexplained.
12. **`/fetch:update`'s untried paths:** a merge into a copy its owner has changed, a `record` change, and a person more
    than one version behind.
13. **Rate limits** when many people's runs start at nearby minutes. Set-up spreads the minute by name length; whether
    that is enough is unknown.
14. **The connector's call cache between visits.** The page asks the Notion connector for the last visit's answers so
    it opens at once. Whether the connector keeps them between visits is not verified on a real page: if the footer
    never says "Showing your last visit", it does not, and the fallback would be a copy kept in the browser.
15. **A first-time set-up with the hash-checked publish, on another account.** The publish-and-check steps have run on
    throwaway pages and in updates; a whole first-time set-up with them has not.

## Unmeasured

16. **What a real morning costs, and how good it is.** Scheduled runs on version 2 are estimated at $1 to $3 each from
    their logs; none has been judged for quality, a first run in the cloud has not been measured, and no cut to what a
    normal run reads has worked yet (the lead's own context is about $3 of it). Evidence:
    [research/run-cost-2026-12-08.md](research/run-cost-2026-12-08.md).
17. **Loading on a real record.** Built: the call cache, side-by-side reads, `past` read apart. Waiting for a timing from
    a real page: fewer columns per read, more rows per call, ending a list on a short page instead of an empty one, and
    lighter redraws (about fifty web-component nodes per card). Not to build: drawing to-dos before their drafts and
    sessions arrive (it shows wrong buttons), and refreshing part of the to-dos (it mixes a fresh and an old list inside
    the save guard).
18. **SQL quota on free Notion plans.** Below Notion's Business plan, `query-data-sources` in SQL mode shares a
    workspace query limit. Verified to work at low volume in an install test; unmeasured under daily page opens and
    scheduled runs.

## To build

19. **Security findings 2 and 3** ([SECURITY.md](../SECURITY.md)). (2) Set-up connects whole services without asking
    for send and write tools to be off. (3) Set-up accepts a hub as the person's own on the strength of an email written
    inside it.
20. **The interview does not ask the remaining optional settings:** `prep_lookahead_working_days`, `open_todo_target`,
    `team_pulse_people`. They take their defaults unless asked.
21. **Two Slack searches the template words loosely.** The direct-message search names nothing to search for, and the
    tool refuses that, so runs add a stand-in of their own; the person's own messages over seven days are often asked
    for with a day-level `after:`, which leaves out the first day. Both want exact wording in Step 2 and a proving run.
22. **Review findings carried from an earlier second-model review:** attendees of large meetings, the personal Sheet's
    meetings tab, transcripts read from Google Drive, and wording.
23. **An alert for a failed run.** None is sent today; a failed run shows only in `Events` and the page's footer.
24. **The phone.** (a) Not yet felt on a real phone inside claude.ai: the home bar and notch, a pull at the top of a
    list, the swipe and the sheet, whether the Claude iOS app’s frame covers the pup or tab tray, and whether a tap
    leaves a hover lit anywhere (the 12 Dec mobile-native pass is checked from code and emulation only). (b) Lines of what was acted on in a walk show only once the walk is done. (c) Swiping
    a row to tick or snooze is not built. (d) The weakest drawings are the sniffing pup's front paws and the gallop's
    mid-stride. (e) Plan ahead on a phone (one day to swipe, planned by tap) is checked in emulation only: whether
    the sideways swipe inside the hours' up-and-down scroll feels right on iOS, and whether the day strip should also
    reach the next week by a swipe past its last day.
25. **Deepen the page bundle into one module.** File names, config markers, placeholders, the split and the hash list
    are spread over `build/page.mjs`, `build/plugin.mjs`, `scripts/fill-page.py`, `scripts/check-files.py` (which keeps
    its own list of the four files) and `references/publish-page.md`. Proposed: `build/bundle.mjs` owns them,
    `check-files.py` reads its names from `SHA256SUMS`, and a test builds a bundle and runs both scripts on it.
26. **A stale-build guard in `pnpm check`.** The gate now runs the open-source guard, checks `vendor/kit/` against
    `VENDOR.json` and runs `pnpm validate`. Not checked: that the committed page files match a fresh build. Two builds
    on one machine are byte for byte the same; across machines it is unconfirmed. Close by building on a second
    machine, then adding a compare against a build in a temporary folder.
27. **Upstream the brand seam and the wording to the kit.** `vendor/kit/lib/brand-source.mjs`, the patches to
    `lib/kit.mjs` and `lib/theme.mjs`, and the data changes to the theme and `logos.json` should become the kit's own
    seam, and the kit should drop the names `WORDS` rewords here (its company, private repositories, maintainer and
    licensed font and icons), so Fetch can vendor the kit unchanged.
28. **Kit gaps in lists and navigation.** Candidate pieces in `app/main.js` and `app/page.css` include animated
    checkbox and radio states (`choice`), segmented radio groups (`segments`), a reorder handle (`movePill`),
    a proportional `statsTrack` with artwork and counts, and the sidebar with separate peek and pin states.
    The delivery count, folders and grouping rules belong to Fetch.
    **Kit gaps the phone added.** A phone shell with tabs (built in `app/page.css`), a sheet that pulls down, a row of
    cards to swipe, a day strip over a row of days that snaps (Plan ahead on a phone);
    the kit's base has no touch layer, `--ls-text-input` switches by width only, and several pieces (toggle group,
    tabs, collapsible, checkbox, radio, the date picker's days) have a hover but no pressed state. They belong to the
    kit. Hover for fine pointers only (`lib/assign.mjs`, Button, Chip, List) is carried in `vendor/kit.patch` until the
    kit takes it.
29. **Faces.** No colleague directory ships, so faces are initials. A per-person directory built at set-up, outside
    the hash list, is possible; nothing is built ([adr/0013-no-colleague-directory-ships.md](adr/0013-no-colleague-directory-ships.md)).
30. **The landing page.** The public page that introduces Fetch stayed in the kit's repository: its markup, script,
    styles, its hand-lettering font (Gochi Hand, SIL OFL 1.1) and its build, which takes the pup from `pup/marks.html`
    and product shots of the stand-in page. Its install section names the old command and steps, so carrying it waits
    on the marketplace's name (item 3). Close by carrying it as `landing/` with `build/landing.mjs`, a shot script over
    the stand-in (no colleague directory, invented data), a check of its own, and a route in `AGENTS.md`.
31. **Worst-case check.** The stand-in now has worst, empty, one, first and many records
    ([design.md](design.md), worst-case data). Close by adding a repeatable
    check that fails on what a machine can see (sideways scroll, text cut with no way to read it, "NaN", wrong
    plurals, markup from data).

## Where the docs and the code disagree

Recorded, not resolved: behaviour is unchanged until each is decided.

32. **The page's window.** `notion-schema.md` says the page loads to-dos closed in the last 14 days and the Daily
    Roll-up. The code reads no roll-up, reads done to-dos 15 to 35 days back as a separate `past` read, and reads the
    last week's runs.
33. **Urgent against late.** The automation's rule: a passed deadline is `High`, not urgent. The page marks every to-do
    whose due day has passed as urgent (`app/record/shape.mjs`, `toPage`).
34. **Fields the schema says the page uses.** `notion-schema.md` says the page needs `Who can do it` and `Effort` for
    lenses, and names surfaces such as "Fix my calendar". The page reads neither field and has no such surface; its
    For agents walk uses today’s work that has a brief, outside Quick wins.
35. **"Came in" counts two times.** Track progress counts a to-do as come in when its row was written; the Daily
    Roll-up counts from `Created at`, the source's time. Charts that join the two disagree at the seam.
36. **Kinds read and never written.** The page reads a `Decision` draft and a `doc` line in `Related work`; no step of
    the automation writes either.
37. **The colleague directory.** `notion-schema.md` says names and avatars live in a kit file refreshed weekly from
    Slack. No directory ships here (item 29).
38. **Default areas differ.** `notion-schema.md` gives `Product, Design system, Operations, Other`; `notion-setup.md`
    and the template give `Product, Operations, Team, Other`.
39. **Tool names differ by store.** `To-dos.Source` says `Calendar`; `Events.Tool` says `Google Calendar`.
40. **"Twice a day."** The set-up skill's default schedule is twice a day, while each owner sets their own and the page
    promises no next run. Keep wording that names twice a day as the default, not a promise.
41. **Nothing writes the evidence line yet.** Track progress opens on a spotlight only when a finished to-do's
    `Field reasons` holds a whole `Moved:` line ([GLOSSARY.md](../GLOSSARY.md), evidence line). The page reads it;
    no step of the automation writes it, so every real page opens on the count and the folders until the template
    teaches it (a `CHANGES.md` entry of its own). The stand-in's record carries two such lines.
42. **Where a to-do was closed is known for few.** The record keeps the tool of the automation's own closing and
    merged pull requests; a to-do the owner closed on the page has neither, so Track progress's "closed in" tools
    cover only part of what was done, and say so by their counts.
