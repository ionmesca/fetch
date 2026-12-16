# What is open

Unproven items, backlog work and doc/code mismatches. Decisions already taken live in [adr/](adr/). Item numbers stay fixed when earlier items close so external references keep pointing to the same number.

## Public release status

Fetch is public on GitHub under [Apache 2.0](../LICENSE). See [third-party notices](../NOTICE), the [brand policy](../TRADEMARK.md) and [private reporting instructions](../SECURITY.md). A clean plugin install passed. The first scheduled run and a customised update on another account still need verification.

- **#5. Optional hosted stand-in demo.** The introduction site is online. Hosting a separate stand-in demo with invented work is optional. If hosted, include the licence and third-party notices and never host a live owner's page.

## Verification still needed

- **#8. Independent account end-to-end pass.** Run `/fetch:setup` and `/fetch:update` on the public hosted release from a separate account with a throwaway record, verifying the first scheduled run and a customised update that keeps a redesigned page.
- **#9. Missing Notion permission prompt.** Reproduce “Notion is not available here” when a page opens without an **Allow** prompt. Compare the publishing session with a fresh session. Verify the [sign-in recovery steps](setup.md#manual-fallbacks-and-first-open) twice on the same account before calling them reliable.
- **#10. Setup in Cowork and on the web.** Check the interview, two daily run times, model selection and page publishing. In Cowork, verify that the publisher can read app files from the plugin folder by path.
- **#11. Skill loading.** Keep model invocation enabled for both skills. Before changing it, verify both installed commands in a fresh chat. Disabling it has prevented command loading in Fetch.
- **#12. Multi-version update rehearsal.** Rehearse a multi-version update combining a changed page, a rule conflict, an added property and an interrupted update, verifying saved state separately from read-only review.
- **#43. Settings and guide round trips.** On a throwaway private hub prove the connector returns exact code blocks (including long lines), parent IDs and enough sharing evidence. Interrupt the move after page writes, refuse a task save, then resume and verify the same seven IDs. Check that unreadable Settings stops with one heartbeat and a truncated guide blocks only the work it covers. Confirm the final measured task saves in the cloud.
- **#13. Rate limits across owners.** Setup offsets the cron minute by name length, though it is unknown whether that avoids rate limits at scale.
- **#14. Connector call cache between visits.** The page requests cached list answers on open for instant load, though persistence between visits is unverified on a live page (if the footer never shows "Showing your last visit", a browser-stored fallback would be needed).
- **#15. First-time setup with hash-checked publish on another account.** Hash-checked publish has run on throwaway pages and updates, not yet inside a full first-time setup on an independent account.

- **#44. Sending on a real account.** Proved on the stand-in only. Before release, on a throwaway page and record: that Gmail's `send_message` reaches only the To and Cc given, threads a reply by `replyThreadId` and adds no quoted mail; that a fresh database read answers `fromCache: false`; what Claude asks on the first send and whether a late **Allow** can still send.
- **#45. Sending in Slack.** The page reads whether a channel is shared from `slack_list_user_channels` and who a direct message reaches from `slack_read_user_profile`, both plain text in a form seen on one workspace on 16 December 2026 and not documented. Unseen: a channel really shared with another organisation, one whose share is still pending, a guest, a group message (it keeps **Save draft**) and an Enterprise Grid with several workspaces.
- **#46. A run beside an unclear send.** The scheduled task reads `Ready`, `Used` and `Dismissed` drafts, not `Sending`. A run could prepare a second draft for a to-do whose send is still unclear. The page shows the `Sending` one first and never sends it again, and keeps **Save draft** for a Reply or Email once the to-do is Waiting, so the twin cannot go in one press. The task should still treat `Sending` like `Used` (Step 1 point 3 and Step 6 point 2 of the template).
- **#47. Private notes on a new copy.** The page saves its private document (`today`: what was opened, theme, order, calendar attempts) only with the database's `update`, which the runtime refuses for a document that does not exist. A copy first opened on Version 10 or later therefore never creates it, and **Block this time** cannot record its attempt. Seen on a new test page, whose database stayed empty. Create the document once a confirmed read says it is missing, and make the stand-in's `update` refuse a missing document. Sending uses `set` and is not affected.

## Unmeasured

- **#16. Run cost and quality.** Measure a typical morning and a first cloud run on the current version. Review the work produced alongside resource use. The [cost study](research/run-cost-2026-12-08.md) covers one account.
- **#17. Loading speed.** Measure the call cache, parallel reads and separate `past` read on a live record before changing page size, columns or rendering. Keep drafts and sessions together with their to-dos so partial results cannot bypass save checks.
- **#18. SQL quota on free Notion plans.** Below Notion Business, `query-data-sources` in SQL mode shares a workspace limit. Worked at low volume during install testing. On 16 December 2026 one open page with five to-dos, beside setup and test queries, used up the hourly allowance on such a plan: every list read then failed with `usage_limit_reached` for about an hour, while `fetch`, writes and sending kept working. The page reads all seven lists every five minutes and on each return to the tab, keeps retrying, and calls the failed read "Notion didn’t take the change". It should name the limit, wait for the reset and read less often.

## To build

- **#19. Permissions and privacy verification.** Verify the wider-access prompts and destination privacy checks across real accounts and tools. Instructions cannot enforce read-only connectors or detect later sharing changes ([SECURITY.md](../SECURITY.md)).
- **#20. Remaining optional interview settings.** `prep_lookahead`, `open_todo_target` and `team_pulse_people` are not asked in the interview and keep their defaults unless requested.
- **#21. Two loosely worded Slack searches.** The template's DM search lacks an explicit query term (so runs invent one) and the 7-day own-messages search often uses day-level `after:` (dropping the first day). Both need exact Step 2 wording and a proving run.
- **#22. Source coverage.** Check large attendee lists, the optional personal Sheet meetings tab and Google Drive transcripts against the scheduled instructions. Record any missing reads and the exact rule that needs correcting.
- **#23. Failed-run alerts.** Check the newest heartbeat in `Events` and the page footer. A run can stop before it records an error. Decide whether to alert the owner when a scheduled run is missing.
- **#24. Real-device phone verification and polish.** (a) Unverified on a real phone inside `claude.ai` (notch/home bar, pull-to-refresh, swipe/sheet feel, iOS app frame overlap, sticky tap hover). (b) Walk action lines show only after the walk finishes. (c) Row swipe gestures to tick or snooze are not built. (d) Sniffing pup front paws and gallop mid-stride drawings need polish. (e) Plan ahead one-day horizontal swipe inside vertical scroll and swiping past the last day into next week need real iOS testing.
- **#25. Proposed single bundle module (`build/bundle.mjs`).** File names, config markers, placeholders, split logic and the hash list are currently spread across `build/page.mjs`, `build/plugin.mjs`, [plugins/fetch/skills/setup/scripts/fill-page.py](../plugins/fetch/skills/setup/scripts/fill-page.py), [plugins/fetch/skills/setup/scripts/check-files.py](../plugins/fetch/skills/setup/scripts/check-files.py) (which keeps its own four-file list) and [plugins/fetch/skills/setup/references/publish-page.md](../plugins/fetch/skills/setup/references/publish-page.md). Proposed change is to centralise the contract in `build/bundle.mjs`, have `check-files.py` read names from `SHA256SUMS` and add a round-trip test running both scripts on a built bundle.
- **#26. Cross-platform build consistency.** Run `pnpm check:release` after rebuilding and verify generated output matches on Linux and macOS.
- **#27. Upstream kit brand seam and wording.** Move `vendor/kit/lib/brand-source.mjs`, patches to `lib/kit.mjs` and `lib/theme.mjs`, theme/logo data tweaks and `WORDS` replacements upstream so Fetch vendors the kit unchanged.
- **#28. Kit component and touch gaps.** Candidate upstream components from `app/main.js` and `app/page.css` include animated `choice`, `segments`, `movePill`, proportional `statsTrack`, peek/pin sidebar, phone tab shell, pull-down sheet, swipeable card row and snapping day strip. The kit also lacks a touch layer, switches `--ls-text-input` by width only and misses pressed states on toggle groups, tabs, collapsibles, checkboxes, radios and date-picker days (fine-pointer hover guards currently sit in `vendor/kit.patch`).
- **#29. Colleague faces.** No directory ships. The page uses a doodle picked from the name. A per-person directory built at setup outside `SHA256SUMS` is possible and unbuilt ([adr/0013](adr/0013-no-colleague-directory-ships.md)).
- **#30. Landing page alignment.** Keep the separately maintained public landing page prompt aligned with [START-PROMPT.md](../START-PROMPT.md) at each release.
- **#31. Automated worst-case check.** The stand-in has `worst`, `empty`, `one`, `first` and `many` datasets ([design.md](design.md#worst-case-data)). Add an automated check failing on horizontal overflow, clipped text without fallback, `NaN`, broken plurals or rendered HTML from data.

## Where docs and code disagree

These differences are open questions. Preserve the current behaviour until a change is agreed.

- **#33. Urgent vs overdue.** The automation treats a passed deadline as `High`, not `Urgent`, whereas `app/record/shape.mjs` (`toPage`) marks every overdue to-do as urgent.
- **#34. Unused schema fields and surfaces.** `notion-schema.md` says the page uses `Who can do it` and `Effort` for lenses and names "Fix my calendar". The page reads neither field and has no such surface (its **For agents** walk uses today's work with a brief outside Quick wins).
- **#35. "Came in" timestamps.** Track progress counts when a to-do row was created in Notion, while `Daily Roll-up` counts `Created at` from the source. Joining the two disagrees at the seam.
- **#36. Document links.** The page reads `doc` lines in `Related work` but the automation puts document URLs in `Links`. Decide whether both forms are needed.
- **#39. Tool naming across stores.** `To-dos.Source` uses `Calendar` while `Events.Tool` uses `Google Calendar`.
- **#40. "Twice a day" wording.** Twice a day is the setup default, not a promise, since owners choose their own schedule and the page never promises a next run.
- **#41. Live spotlight evidence verification.** Verify the Track progress spotlight on an updated copy once change `8-11` writes a real `Moved:` line in `Field reasons`.
- **#42. Partial "closed in" tool counts.** The record stores a closing tool only for automation closes and merged pull requests, not page closes, so Track progress counts and labels unknown tools explicitly.
