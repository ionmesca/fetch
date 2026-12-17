# Fetch — Notion Schema

Single source of truth for the Notion record behind the Fetch page and automations. Other documents point here instead of restating properties.

## Layout

Each person owns one private Notion hub page named **`Fetch`** (kept private, never moved to a shared teamspace) with private child pages ([Settings and its guides](./instructions-page.md)) and six databases. The automation reads the pages and writes only to the databases. The Fetch page can edit Settings. The task holds those links, identity, record IDs, enabled sources and set-up details.

| Database | Holds | Retention |
| --- | --- | --- |
| **To-dos** | Every work and personal-channel to-do, including subtasks and follow-ups | Permanent; page loads the active window |
| **Prepared** | Draft replies, nudges, emails, agent briefs, decision sheets, and prep sheets (meetings, reviews, reading) | Linked to a to-do; stale rows expire |
| **Sessions** | Agent runs (Claude Code, Cursor, Claude) attached to a to-do | Linked to a to-do |
| **Events** | Append-only activity log and automation run heartbeats | Window loaded on page; older rows stay in Notion |
| **Meetings** | Calendar meetings (past and upcoming) with context-only prep and links to prep to-dos | 14 days back to 28 days ahead (rolled up before pruning) |
| **Daily Roll-up** | One finalized summary row per past day for long-term trends | Permanent |

### Page window and out-of-Notion stores

- **Window loaded by the page.** Read all open to-dos and those closed in the last 14 days. Track progress also reads `Done` rows from 15 to 35 days ago. The page reads `Ready` and `Sending` drafts, active and recently updated sessions, recent activity, the last week of `Automation run` rows and meetings from 14 days ago through 28 days ahead. The page does not read `Daily Roll-up`.
- **People directory (not in Notion):** no colleague directory ships with Fetch, so faces on the page are doodles picked from each name. `To-dos.People IDs` and `To-dos.People` are still written so an owner who adds their own directory can match on them.
- **Page-private state (not in Notion):** each viewer's last-seen timestamps per to-do (for unread dots), meeting prep read timestamps (`prepRead`, keyed by occurrence, day and text hash, kept for 14 days), pending offline write queue, send choice and attempt records (with the send choice also confirmed in browser storage on each device), and UI layout preferences (theme, divider width, folded bands) live in the Claude artifact's private `db`.

---

## 1. To-dos

One row per to-do. Subtasks (`Parts`) and follow-ups (`Follows`) are rows in this same database linked by self-relations.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `Title` | Title | Short action-oriented title | Automation, Page (a to-do added on the page), Person | Row title, card heading, ⌘K search |
| `Status` | Select | `Maybe`, `Not started`, `In flight`, `Waiting`, `Done`, `Not mine` | Automation, Page, Person | Status box, All work bands, Progress, walks. Uses `Select` (not Notion `Status`) so all six states are created cleanly via MCP |
| `Priority` | Select | `High`, `Medium`, `Low`. A deadline makes a to-do `High` only when it is the person's to do (`Not started`, `In flight`, `Waiting`); a `Maybe` to-do is never raised for a deadline alone | Automation (default), Person (locks) | Priority bars, list ordering |
| `Urgent` | Checkbox | `true` / `false` | Automation only | Mid-walk urgent banner (separate from Priority and Due) |
| `Urgent reason` | Text | One sentence naming the deadline or incident; required when `Urgent` is `true`, empty when `false`. Urgent means a live incident, a same-day escalation, or a deadline within the next four working hours counted from the run | Automation only | Urgent banner text |
| `Due` | Date | `YYYY-MM-DD` | Automation, Page (a to-do added on the page), Person | `Late` (red when `< today`), `Due today`, `Due <day>` |
| `Do on` | Date | `YYYY-MM-DD`; empty for undated open work | Automation (dated work only), Page, Person | On today (the day's sentence) and Calendar placement; slipped badge when `< today` |
| `Plan start` | Date (with time) | ISO 8601 datetime | Page, Automation (suggestions) | Calendar block start; Fix my calendar |
| `Plan end` | Date (with time) | ISO 8601 datetime | Page, Automation (suggestions) | Calendar block end; Fix my calendar |
| `Plan set by` | Select | `Person`, `Agent` | Page (`Person`), Automation (`Agent`) | Solid slot (`Person`) vs dashed suggestion (`Agent`), conflict handling |
| `Calendar block ID` | Text | Verified Google Calendar event ID. Replanning keeps it. | Page sets, Automation clears only on confirmed cancellation or deletion | Match the focus block to its to-do |
| `Calendar block URL` | URL | Verified HTTPS Google Calendar event link | Page saves with the ID, Automation clears with it | Open in Google Calendar |
| `Estimate` | Number | Positive integer minutes; required on every open to-do | Automation, Person | Quick wins lens (≤ 20 min), day load, slot length |
| `Effort` | Select | `Light`, `Deep`; required on every open to-do | Automation, Person | Energy/gap lenses, slot pairing |
| `Who can do it` | Select | `Me`, `Delegate`, `Agent`; required on every open to-do | Automation, Person | "For agents" lens, delegation triage |
| `Area` | Select | Person's named fields of work — what the work is for, never a kind of work; each carries a `covers` line in `Settings`, with `Other` last for one-offs | Automation (from `Settings`, adding only an area listed there), Person | Grouping, Progress butterfly chart, search |
| `Area sticker` | Text | Single emoji for `Area` from `Settings` (chosen as the first emoji of a picture in `area-pictures.md`; anything outside it draws a plain folder) | Automation (matching `Settings`), Person | Area visual cue on bands, Details, Progress |
| `Area team` | Text | Team name for `Area` from `Settings`, or empty when the area has no team. Travels with `Area` on every row so the page can group and draw teams from the record; has no lock of its own and stays unchanged when `Area` is locked | Automation (matching `Settings`), Person | Team grouping in Work and team drawings in editions that bring teams |
| `Type` | Select | What kind of work the to-do is (orthogonal to `Area`); default: `Deep work`, `Review`, `Decision`, `Communication`, `Meeting prep`, `Planning`, `Admin`, `Automation` (tailorable per person) | Automation, Person | Type badge, default start framing, Progress |
| `Project` | Text | Name of one project from `projects:` in `Settings`, or empty (a to-do has one project or none; a project may span areas). Text rather than Select so replacing the list loses nothing; kept on old rows after a project ends | Automation (from `Settings` by best fit, never creating one), Page, Person | Track progress project grouping inside an area, Details |
| `Project kind` | Text | The project's `kind` from `Settings` (free text, e.g. `Epic`, `Goal`, `Roadmap item`, `Project`), or empty. Travels with `Project` on every row so the page can show it from the record; needs no lock of its own | Automation (matching `Settings`), Person | Project kind label on Track progress |
| `Impact` | Select | `High`, `Medium`, `Low`. Estimated from how far the result travels; hours and size do not count. `High` when delivered so customers or the team live with it (once the result reaches them, proof of delivery is enough, with no reaction needed) or when it unblocked or decided something that mattered; a launch counts once on the to-do that put it live. Otherwise `Medium` if one person or a small group such as a colleague or small pilot would have noticed without it, and `Low` if nobody else would have noticed or nothing changed. Set when closed and re-rated for 14 days on new evidence unless locked; empty on to-dos done before the record had it | Automation, Person | Track progress "What mattered?" (done work weighted by impact) |
| `Side` | Select | `Work`, `Personal` | Automation (`Work`; `Personal` for personal Sheet rows), Page (`Work`) | Separates work items from personal-channel items |
| `Origin` | Select | `Asked`, `Self-started` | Automation, Page (`Self-started`, on a to-do added on the page) | Progress "More signals" (who sets the agenda) |
| `Source` | Select | `Slack`, `Notion`, `Linear`, `GitHub`, `Calendar`, `Gmail`, `Personal Sheet`, `Manual` (plus any tool names added from `sources.other`) | Automation, Page (`Manual`) | Progress "More signals" (where work enters) |
| `Sources` | Multi-select | Same options as `Source` | Automation | Tool marks across every place the to-do surfaced |
| `People` | Multi-select | Canonical full names (e.g. `Maya Chen`, `Sam Patel`), lead first (who asked, or whom it is for or handed to) | Automation, Person | Grouping by person (by first name), avatars, meeting moment |
| `People IDs` | Text | Comma-separated Slack user IDs matching `People` when Slack is on | Automation | Exact person match (avatars only when a directory is added) |
| `Waiting on` | Text | `Name (what is awaited)`; required when `Status` is `Waiting` | Page, Automation, Person | Waiting row label, Waiting card, nudge drafting |
| `Waiting since` | Date (with time) | ISO 8601 datetime; set when `Status` enters `Waiting`; from the automation, the time of the person's message that handed the work over, not the time of the run | Page, Automation | Days waited; triggers nudge after 2 working days |
| `Snooze until` | Date (with time) | ISO 8601 datetime; empty when active | Page (sets), Automation (clears on wake) | Hides snoozed item until wake time (snooze is not a state) |
| `State before snooze` | Select | Same six values as `Status`; empty when not snoozed | Page (sets), Automation (restores on wake, then clears) | Restoring exact pre-snooze state on wake |
| `Wake reason` | Text | One sentence + optional URL; cleared once acknowledged | Automation (sets on wake), Page (clears) | "Back" badge on the to-do after wake |
| `Next step` | Text | One concrete action the person can take next | Automation, Person | Fallback card action when no live `Prepared` row exists |
| `Context` | Text | 1–3 sentences of background | Automation | Details → About |
| `Decided` | Text | Semicolon-separated list of settled points (agreed or called by the person who decides); empty when none, and no `;` inside a point | Automation | Details → Decided / Still open table |
| `Still open` | Text | Semicolon-separated list of unresolved questions, preferences, proposals or suggestions (with who holds them); empty when none, and no `;` inside a point | Automation | Details → Decided / Still open table |
| `Outcome` | Text | Short result recorded when closed (`Done` or `Not mine`) | Automation, Page, Person | Done history, Calendar earlier weeks |
| `Links` | Text | One per line: `Label \| URL` (bare plain-text `https://` URL, never a Notion mention or Markdown link) for everything that is not a ticket or pull request (Slack threads, documents, notes, designs); excludes the to-do's own Notion URL | Automation, Person | Details → Links buttons with tool marks |
| `Related work` | Text | One per line: `kind \| label \| state \| url` (bare plain-text `https://` URL) for every ticket and pull request the to-do depends on (`kind`: `ticket`, `pr`; the page also reads `doc`, which the automation does not write. `state`: `todo`, `flight`, `waiting`, `done`, refreshed every run) | Automation | Nested rows under a to-do for external tickets/PRs with live state |
| `Part of` / `Parts` | Relation (dual self) | Parent to-do ↔ child subtasks | Automation, Person | Nested subtasks and `done/total` counts |
| `Follows` / `Followed by` | Relation (dual self) | Closed to-do ↔ follow-up to-do | Automation, Person | Follow-up chains after `Done` |
| `Related to-dos` | Relation (self) | Peer to-dos | Automation, Person | Related work section |
| `Meeting` | Relation (dual) | Linked row(s) in `Meetings` (`Meetings.To-dos`) | Automation | Meeting moment and meeting prep without title guessing |
| `Person-locked fields` | Multi-select | Any of: `Status`, `Priority`, `Area`, `Area sticker`, `Type`, `Due`, `Do on`, `Plan`, `Estimate`, `Effort`, `Who can do it`, `Waiting on`, `Urgent`, `Impact`, `Project` | Page, Person | Automation preserves every listed field unchanged |
| `Field reasons` | Text | One per line: `Field: short reason` for agent-chosen values | Automation | Explains why the agent set a value |
| `Created at` | Date (with time) | ISO 8601 datetime with time; set once on creation, never overwritten. On a to-do logged for work already finished, the time its source shows | Automation, Page | Progress "came in" and age columns |
| `Done at` | Date (with time) | ISO 8601 datetime, always with the time, never a bare date (a row that holds only a day is rewritten as noon of that day); when the work finished: from the automation, the time its source shows (the message, merge or close), not the time of the run; otherwise the moment `Status` becomes `Done` or `Not mine` | Automation, Page, Person | Progress "done", Calendar earlier weeks, 14-day window cutoff |
| `Last updated` | Date (with time) | ISO 8601 datetime, always with the time, never a bare date; updated on every change | Every writer | Window queries and freshness |
| `External key` | Text | Stable source dedup key (`slack:<channel>:<ts>`, `linear:<id>`, `gh:<repo>#<num>`, `sheet:<id>`, `notion:<page_id>`, or `<tool>:<id>` for `sources.other` such as `jira:PROJ-42`, or `fetch:<random id>` on a to-do the person added on the page) | Automation, Page (`fetch:`) | Idempotent upsert; prevents duplicates across runs and personal Sheet syncs |

---

## 2. Prepared

One row per draft or preparation prepared ahead for the person. Copying a draft is never sending it; the person marks a row `Used` after sending or starting. On the person's press of Save draft, the page puts a message in their own Slack or Gmail drafts; once the person turns sending on, the page can also send a prepared message on their press. The automation never sends and never saves drafts.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `Headline` | Title | One-line summary of why this draft matters now | Automation | Prepared block header |
| `To-do` | Relation | Row in `To-dos` | Automation | Attaching the prepared block to its to-do |
| `Kind` | Select | `Reply`, `Nudge`, `Email`, `Brief`, `Prep`, `Decision` | Automation | Chooses prepared block layout and button label (`Copy reply`, `Copy nudge`, `Copy email`, `Copy brief`, `Copy prep`, `Copy decision`) |
| `Text` | Text | Exact copy-ready body (message, email body, self-contained agent brief, decision sheet, or prep sheet for a meeting, review, or reading) | Automation, Page (when refined) | Prepared block content and clipboard copy |
| `To` | Text | Recipient name, the person's own name (for self-directed prep), or agent target (e.g. `Maya Chen`, `Claude Code`) | Automation | Prepared sentence ("Reply to Maya Chen in #project-alpha") |
| `Where` | Text | Exact destination: the channel, the person, the meeting/PR/doc, or the agent (e.g. `#project-alpha`, `DM Sam Patel`, `Thread in #project-alpha`, `Meeting "Weekly sync"`, `PR #42`, `Personal Gmail`; for a `Brief`, the agent that runs it, such as `Claude Code`); never only the tool, such as `Slack`. Required | Automation | Prepared sentence and destination icon |
| `Target URL` | URL | Bare `https://` permalink to the Slack message or thread, email, meeting, PR, ticket or doc the draft answers or prepares for. Required on every draft | Automation | "Open thread" / "Open" button |
| `Send to` | Text | Where a `Reply`, `Nudge` or `Email` goes, as one JSON object, written only from ids, addresses and subjects read in the source (never guessed); empty otherwise. Slack: `{"via":"slack","conversation":"C…, D… or G… id","kind":"dm\|group\|private\|public","mode":"post\|thread","root":"<thread ts, 10 digits.6 digits; thread only>","outside":true\|false,"name":"#channel or person"}`. Gmail: `{"via":"gmail","mode":"new\|reply","to":["…"],"cc":["…"],"subject":"…","message":"<id of the message answered; reply only>","thread":"<thread id; reply only>","outside":true\|false}` (for a reply, `subject` is the thread's own). Another email client: `{"via":"outlook"\|"email","to":["…"],"cc":["…"],"subject":"…","outside":true\|false}`. `outside` is true when any address is not on `person.email`'s domain or is a personal mail domain, or the Slack conversation is shared with another organisation; unknown counts as true. When sending, the page works out inside or outside itself, and `outside` never makes a message inside. The page refuses anything else (an unknown key, a missing field or one of the wrong type, a Slack route on an `Email`, a Slack route whose conversation or thread is not the one a Slack permalink in `Target URL` names) and offers Copy only | Automation | Save draft, sending once turned on (Slack and Gmail only), the card's top line and an email's subject |
| `Source version` | Text | Timestamp or ID of the newest source message/update this draft reflects | Automation | Detecting stale drafts when the source moves on; avoiding redrafting dismissed items |
| `State` | Select | `Ready`, `Sending`, `Used`, `Dismissed`, `Expired`. The page marks a draft `Sending` just before it sends it, and leaves it `Sending` while the outcome is unclear; only the page writes `Sending`, and the scheduled agent leaves such a row alone | Automation (`Ready`, `Expired`), Page (`Sending`, `Used`, `Dismissed`; back to `Ready` on a refused send) | Live prepared work (`Ready`) and in-progress or unclear sends (`Sending`) |
| `Made at` | Date (with time) | ISO 8601 datetime | Automation | Ordering and catch-up staleness check |
| `Expires at` | Date (with time) | ISO 8601 datetime | Automation | Expiring time-bound acknowledgements, nudges, and preps |
| `Used at` | Date (with time) | ISO 8601 datetime; also holds when the page marked a draft `Sending` | Page | Showing what was handled today and when a send began |

---

## 3. Sessions

One row per agent session linked to a to-do. Without an automated runner, `State` stays `Started` ("started by you") until the person or automation updates it.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `Label` | Title | Short session name (e.g. `Draft onboarding flow`) | Page, Runner, Automation | Nested row and In-flight card label |
| `Action ID` | Text | Unique key the creator gives the row (`page-<uuid>` from the page); never changes; empty on rows from a runner that sets none | Page (on create), Runner (optional) | Finding a session the page started whose creation was not confirmed, so a retry never makes a second one |
| `To-do` | Relation | Row in `To-dos` | Page, Runner, Automation | Attaching session to its to-do |
| `Tool` | Select | `Claude Code`, `Claude`, `Cursor`, `Other` | Page, Runner, Automation | Tool logo on nested row |
| `Link` | URL | Session permalink (if available) | Page, Runner | "Open session" button |
| `State` | Select | `Started`, `Running`, `Needs you`, `Finished`, `Failed` | Page (`Started`), Runner (all) | In-flight status callout; promotes to review card on `Finished`/`Needs you` |
| `Started by` | Select | `Person`, `Runner` | Page (`Person`), Runner (`Runner`) | Distinguishes "started by you" from live runner status |
| `Updated at` | Date (with time) | ISO 8601 datetime | Every writer | Freshness of session status |
| `Result` | Text | Short summary or link to output/PR | Runner, Automation | Review card body when session completes |

---

## 4. Events

Append-only log of material changes and automation run heartbeats. Drives "Earlier" timelines, "Show activity" snippets, unread dots, "As of" timestamps, conflict detection mid-walk, and idempotent retries.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `What` | Title | Concise summary of the event (one sentence). On an `Automation run` heartbeat: the run's counts, ` · read: `, and its coverage line, one part per enabled source with what was read out of how many (`slack 15/15 channels + dms + mentions + own; calendar 118 events (24 Nov–5 Jan); linear 16/16 tickets; notes 3; waiting threads 7/7`), then `; errors: ` and each shortfall with its cause when a source was not read in full | Every writer | "Earlier" timeline entry and "Show activity" line; on the heartbeat, how much the run read |
| `Action ID` | Text | Unique deterministic key (`run-<ISO>-<todo>-<kind>` or `page-<uuid>`) | Every writer | Idempotent retries; prevents duplicate events |
| `To-do` | Relation | Row in `To-dos` (empty for `Automation run` heartbeats) | Every writer | Grouping trail per to-do |
| `Kind` | Select | `Source activity`, `Status change`, `Reply`, `Wake`, `Urgent`, `Draft ready`, `Session update`, `Person edit`, `Automation run` | Every writer | Unread rules, mid-walk change notice, "As of" heartbeat |
| `Who` | Text | Person's canonical full name, `Automation`, or `Runner` | Every writer | Who said it in the opened to-do's latest activity; unread check (events by the person themselves never mark unread) |
| `Where` | Text | Short location (`#project-alpha`, `Slack DM Sam Patel`, `Meeting note "Weekly sync"`, `Linear`, `GitHub`, `Page`) | Every writer | Activity line location label |
| `Tool` | Select | `Slack`, `Notion`, `Linear`, `GitHub`, `Google Calendar`, `Gmail`, `Claude`, `Personal Sheet`, `Page` (plus any tool names added from `sources.other`) | Every writer | Tool icon in timeline and activity line |
| `URL` | URL | Direct link to the source message, note, ticket, or PR. Required on every event seen in a source and on `Draft ready` (the draft's `Target URL`); empty only for a timed `Wake`, the `Automation run` heartbeat and `Person edit` rows the page writes | Every writer | "Open" button on timeline event |
| `When` | Date (with time) | ISO 8601 datetime, always with the time (a row that holds only a day is rewritten as noon of that day) | Every writer | Relative timestamp (`25m`, `3h`), timeline order, "As of" |

---

## 5. Meetings

Calendar events from 14 days back to 28 days ahead (working-location markers and out-of-office blocks excluded; the person's focus blocks kept, as `Kind = Focus`). Replaces title-matching with explicit attendee lists and `To-dos` relations.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `Title` | Title | Calendar event title | Automation | Calendar grid, next-meeting bar, meeting moment |
| `Event ID` | Text | Calendar event ID (for recurring events, instance ID) | Automation | Idempotent upsert when meetings move or cancel |
| `Start` | Date (with time) | ISO 8601 datetime (or `YYYY-MM-DD` when `All day` is `true`) | Automation | Calendar grid, free-time reckoning, 15-min meeting moment |
| `End` | Date (with time) | ISO 8601 datetime; when `All day` is `true`, `YYYY-MM-DD` of the event's last day (Calendar gives the day after) | Automation | Calendar grid, free-time reckoning |
| `All day` | Checkbox | `true` / `false`; `true` for all-day events and for day markers: an invite the person has not answered that lasts four hours or more (a meeting-free day), or an event of eight hours or more with no other attendees. An accepted invite with other attendees is a timed meeting at any length | Automation | All-day header strip above the hour grid |
| `Kind` | Select | `Meeting`, `Focus`. `Focus` for a focus-time event and for an event the person made with no other attendees that is not a day marker; `Meeting` for every other event. Empty on rows written before it existed, read as `Meeting` | Automation | Calendar draws focus blocks in their own colour; a focus block is no meeting: no `Meeting minutes`, no slot moved off it, no prep |
| `Attendees` | Multi-select | Canonical full names of other participants | Automation | Meeting moment ("what is open with this person") |
| `Organizer` | Text | Organizer's name or email | Automation | Fix my calendar (deciding whether event can be moved directly); the meeting's panel in Plan ahead |
| `RSVP` | Select | `Accepted`, `Tentative`, `Needs action`, `Declined` | Automation | Free-time reckoning (every timed meeting except `Declined` blocks time, an unanswered invite included; day markers and focus blocks take none); Fix my calendar |
| `Recurring` | Checkbox | `true` / `false` | Automation | Fix my calendar (single occurrence vs series rule); the meeting's panel in Plan ahead (Repeats) |
| `Meeting URL` | URL | Video call or calendar event link | Automation | Quick-join from meeting moment and the meeting's panel in Plan ahead (Open meeting) |
| `Notes URL` | URL | Link to the Notion meeting notes/transcript page once recorded | Automation | Post-meeting follow-up and evidence links; the meeting's panel in Plan ahead (Open notes) |
| `Prep` | Text | Context-only prep written by the automation (Full: blank-line sections with bare headings `About`, `Read first` as `Label \| https://…`, `What to know`, `Bring`, omitting empty parts; or one plain sentence). Left empty when a linked open to-do carries a Ready `Prep` draft (`Where = Meeting "…"`), kept verbatim when unchanged so the page preserves its read state, and cleared at `End` or when declined, superseded, or obsolete | Automation | Calendar meeting prep panel when no linked `Prep` draft exists; read timestamps live in page-private `prepRead` |
| `To-dos` | Relation (dual) | Linked rows in `To-dos` (`To-dos.Meeting`) | Automation | Prep cards and open items for a meeting |

---

## 6. Daily Roll-up

One permanent row per completed day. Written once by the work automation after the day closes and an earlier run has read all of it; finalized rows are never recomputed.

| Property | Notion type | Allowed values / format | Written by | Needed on page for |
| --- | --- | --- | --- | --- |
| `Day` | Title | `YYYY-MM-DD` | Automation | Lookup key for trends beyond the 14-day window |
| `Date` | Date | `YYYY-MM-DD` | Automation | Chronological sorting on Progress |
| `Done count` | Number | Integer count of `Done` to-dos whose `Done at` falls on this day | Automation | Progress "is the pile shrinking" chart |
| `Came in count` | Number | Integer count of to-dos created on this day | Automation | Progress "is the pile shrinking" chart |
| `Open end of day` | Number | Integer count of open to-dos at day close | Automation | Pile size trend line |
| `Meeting minutes` | Number | Total minutes in non-all-day meetings on this day whose `RSVP` is not `Declined` and whose `Kind` is not `Focus`, overlaps counted once; day markers, stored as all-day, and focus blocks add nothing | Automation | Time in meetings vs free time |
| `By area` | Text | JSON object: `{"Area": {"done": n, "came_in": n, "open": n}}` | Automation | Progress "where the work went" beyond 14 days |
| `By type` | Text | JSON object: `{"Type": {"done": n, "came_in": n, "open": n}}` | Automation | Progress by type beyond 14 days |
| `By source` | Text | JSON object: `{"Source": {"came_in": n}}` | Automation | Progress "More signals" (by source) |
| `By origin` | Text | JSON object, exactly `{"Asked": n, "Self-started": n}` with both keys: to-dos created that day by `Origin` | Automation | Progress "More signals" (who sets the agenda) |
| `Finalized` | Checkbox | `true` once the day has passed and been rolled up | Automation | Prevents recomputing closed days |
