# Designing the page

Specification for contributors changing how Fetch looks or behaves. See [kit.md](kit.md) for vendored kit components, [architecture.md](architecture.md) for code modules, [how-it-works.md](how-it-works.md) for the user overview and [GLOSSARY.md](../GLOSSARY.md) for exact terms.

## Quick jump

| Area | Sections |
| --- | --- |
| Frame and navigation | [Shell and header](#shell-and-header) · [Command bar and adding a to-do](#command-bar-and-adding-a-to-do) · [Settings](#settings) · [The phone](#the-phone) |
| Primary views | [Work](#work) · [Plan ahead](#plan-ahead) · [A to-do, opened](#a-to-do-opened) · [Track progress](#track-progress) |
| Rules and visuals | [Scenarios](#scenarios) · [Drawn sets](#drawn-sets) · [The pup](#the-pup) · [Taste rules](#taste-rules) · [Worst-case data](#worst-case-data) |

## Shell and header

**Work** chooses what to do next, **Plan ahead** places work around meetings and **Track progress** reports what got done, what came in and what is stuck. Each view has one fixed top bar (Work puts one over the list and a separate top bar on the open detail pane, divided by a line). Scrolling content fades behind bars via a narrow masked blur, falling back to a solid tint when blur is unsupported. Plan ahead fades hours under pinned day headers and gives **No time yet** its own fade.

Desktop opens with a collapsed icon rail (24 px top margin, 40 px footer space). Moving to the left edge or tabbing into the rail overlays item labels without shifting layout. The footer toggle or `[` pins or unpins the rail (changing available width and persisting per viewer). The pup toggles light/dark theme, **Quick action** opens the command bar and the active view uses a filled icon.

Pressing **Fetched** and its timestamp (at the end of Work on a phone) re-reads Notion without triggering an automation run. The timestamp reflects the last automation run. Failed or partial page reads add **Try again** until a full read succeeds, missed automation sources stay on the timestamp line and failed saves keep their own **Retry**. The page states only what the record or clock proves, saying explicitly when a run has not happened or a read failed.

## Work

### Header track and list controls

All three bars use a small title and quiet actions. Work's title, open count and proportional grouping track share one baseline. Hovering, focusing or tapping **Work** opens the full track and key (one row per group with its mark, name and count in list order).

Segment widths reflect counts, using each group's existing colour (area folder paper, person doodle paper, late red, today sun ink, state box colour, ink-to-pale scale for Priority, Work type and Team, and pale grey for empty values). Pressing a key row unfolds and scrolls that group to the top while clearing the ball filter. Escape dismisses the card. Ball filtering leaves the open count unchanged. An area opened from Quick action or Track progress keeps its own name, folder, count and clear button.

Sliders sit beside the grouping pills. **Focus**, **Person**, **Area** and **Priority** start visible, while **Work type**, **Status** and (only in editions that bring teams) **Team** (placed after Priority, off by default) are optional.

In **List controls**, at least one pill must stay enabled. Reorder pills by dragging a grip, pressing Up/Down on a grip, pressing two grips in turn or using Home/End. Controls also set **Open with**, **Order** (Smart or Priority) and optional **Latest activity**, persisted per person on the device independently of **No time yet**. The first two groups start expanded (three for Person, all groups when filtered).

### Grouping rules

- **Focus** places each open to-do once in priority order (1. Late or due today, 2. Ready or planned today using a confirmed slot only, never a suggestion alone, 3. In flight, Up next, Waiting on others and Maybe by status).
- **Person** creates one group per person (the awaited person while waiting, otherwise the lead person listed first in `People`), showing face, name and count while the opened detail lists everyone involved. **Just me** holds solo to-dos, and colleagues sharing a first name share a group.
- **Team** uses `Area team` and appears only when the edition brings teams ([ADR 0018](adr/0018-a-team-is-text-on-the-to-dos-area.md)). Groups order largest first with the team's colour cut in the heading (unknown teams show name only, **No team** sits last). Unchecking Team while active switches to the first visible pill.
- Every grouping sums to the open count. **Snoozed** and **Done in the last 7 days** (inclusive of today, independent of Track progress) start folded below a divider. **Not mine** stays hidden.

### Rows, headings and spacing

- **Spacing.** `xxs` (4 px) between items, `xs` (8 px) inset and `s` (12 px) between groups, with keyboard-only focus rings.
- **State squares.** Beside any open awake to-do (Work, Plan ahead, No time yet, walk index, detail), the square marks it done while the title opens it. In Quick action, Track progress and related work, the whole line is one link and the square only displays state. Open finished rows to use **Put back** while still in the window. In an opened to-do, the square, title, plan and footer bar share one left edge, and the footer ends with the text.
- **Work rows.** Show state box (Maybe uses a dashed box with `?`), title, ready sticker (`pup/stickers/ready-*.svg`, askew on a paper rim, omitted when nothing is ready), time mark (Late, Due today or Today) and high priority. Rows omit type, area, person and tool (showing only `On <name>` while waiting). Optional latest activity sits under the title with face (or pup for Fetch), tool mark, message and relative time.
- **Sorting.** Smart orders Late, Due today, Today, then the rest, sorting within each by planned time then high priority. Priority sorts by priority level first and breaks ties with Smart. Dragging belongs in Plan ahead.
- **Group headings.** Carry the area folder, type icon, person face, team cut, Focus mark (red late flag, today sun, state box), Priority bars, Snoozed moon or Done tick in a uniform slot so group names align (empty groups such as No area, No priority, No team and Just me show no mark). Walks wear the group mark before the title.

### Walks (Go through), pup and Fetched ball

**Go through** walks a group's remaining actions in list order (including rows past **Show more**), skipping items already acted on in this sitting. Its quiet ghost button shows the words `Go through` alone in reserved heading space (revealed on hover or keyboard focus for hover pointers, always visible on touch, omitted when no actions remain).

Position counts remaining items including the active one (marking 1 of 7 done moves to 1 of 6). Edits keeping the row in the group update in place, while edits removing it advance to the next remaining row (or previous at the end, ending the walk when empty). Ticking another row in the index keeps focus on the active card, background reads never advance the walk and Escape returns to the group.

A reversible walk action shows a toast with **Undo**, crosses out the index row and appends an Undo line below the detail (at the walk's end on a phone). Undo takes back only what the action changed and focuses the to-do even after the walk ended. Once a read shows the to-do changed in Notion since, the line goes, or its Undo says so and changes nothing.

Beside the list, the **pup** gives one suggestion or summary matched to the active grouping (starting point for Focus, ask topic for Person, today's completions with folders for Area using neutral counts when authorship is unknown, highest priority, one Work type batch or In flight for Status) and plays Catch.

The **Fetched** ball counts **New**, **With news** and **Done for you** since the last look (hidden at zero). Pressing it filters Work in place and keeps `×` to clear. New and With news regroup freely while Done for you stays separate. The pup shows the split, timestamp and per-bucket shortcuts (pressing an active shortcut returns to the full delivery), and any urgent line opens its to-do directly.

## Command bar and adding a to-do

Open **Quick action** with `⌘K`, the sidebar button or the phone tray magnifier (placeholder `"Find a to-do or a view, or type one to add…"`, shortened to `"Find or add a to-do…"` on a phone). Before typing, it offers **Go to** (Work `1`, Plan ahead `2`, Track progress `3` with live hints), **Next today** (up to three remaining items in Smart order), **Walk through today**, **Fetch again**, the opposite theme switch and **Undo** (explaining when nothing is undoable).

Typing searches the full index across title, people, area, work type and state, showing state square, ready sticker and timing. Matching people offer **Go through**, and **Quick wins** and **For agents** launch walks over those subsets of today's work. Areas, views and actions stay searchable, **Waiting on others** lives in Focus and Status and **Done** appears last (opening full cards or earlier summaries). Arrow keys wrap past disabled rows, Enter opens, Escape clears then closes and result counts announce to screen readers.

### Adding a to-do

Whatever is typed also appears as `"Add to-do: <title>"` with parsed dates echoed beside it (leading the list when no strong match exists, otherwise last, one Up arrow from the top). Pressing `N`, **Add a to-do** in the sidebar or `+` on the phone tray opens Quick action in add mode (empty input, add row pinned first with hint `"like “Send the deck by Friday”"`).

- **Date parsing.** `by`, `before` or `due` sets **Due**. Standalone `on` or a leading/trailing day sets **Do on**. Days embedded inside the title stay in the title (`Prepare Friday demo`), and the last phrase for a field wins. Supported days are `today`, `tonight`, `tomorrow`, `next week` (Monday), weekdays (next occurrence, `next Fri` for next week), `in N days`, `in N weeks`, `3 Jan`, `Jan 3rd` and ISO dates (`2027-01-04`), reckoned in the config time zone. A date-only line disables the add row and explains why.
- **Creation and failures.** Pressing Enter saves one to-do (`Not started`, `Self-started`, `Source = Manual`, parsed days locked), closes Quick action and opens the card immediately (`Adding to Notion…`, confirming `Saved to Notion` once stored). While pending, mutations to that row wait and explain why. Adding from Plan ahead opens on the right there (or phone sheet), while adding from anywhere else navigates to Work.

  Refused writes hide the row and offer **Retry** (checking `External key` first). Unanswered creates keep checking for up to four minutes before offering **Add again** with a duplicate warning (late responses still settle). New to-dos have no Undo of their own. **More** > **Delete** takes one off the page with Undo and leaves its Notion row as **Not mine**, because the page never deletes Notion rows. Only to-dos the owner typed offer it (one a source gave would come back).

## Settings

Quick action's **Settings** (`,`) opens a dialog over the owner's **Settings page** in Notion (the hub's child page titled `Settings`, one `yaml` block). Sections sit on the left (a row of tabs on a phone): **Drafts**, **To-dos**, **Instructions**, then under *Your work* **Sources**, **Areas** and **You**. `app/settings.mjs` is the catalogue (key, words, choices, Fetch's own value); `app/settings-view.mjs` draws it.

- **Saving.** A choice saves at once, as its own line of the page, and the toast says `Saved. Used from the next run` with **Undo** (a new change) only once a fresh fetch holds the line. Typed words save on Save, Enter or leaving the field, and the field shows **Saved** then. A line someone changed in Notion since the page read it is never written over: the dialog shows the newer value and the toast says so. A refused or unanswered save shows what Notion holds and offers **Retry** ([the save path](architecture.md#the-settings-page)). **Use defaults** appears on a section whose settings differ from Fetch's own and saves each back, a line each.
- **Only what is real.** **Name** and **Time zone** come from the page config (set-up writes them) and are shown, not changed. **Connected tools** lists the sources the last run's heartbeat names, each `Read in the last run` or `Not read in full`, beside where to add or remove tools in Claude. **Areas** are the page's `areas` entries as folders, with the open to-dos under each name (or its `was`); a press opens the name and twenty pictures. A rename writes `was` (the name the to-dos still hold, which the run moves) and the toast says how many to-dos the next run moves. A count of days a toggle does not offer shows with none pressed.
- **Before the page is read, or without one.** Each section holds one plain line in place of its rows: `Reading your settings from Notion…`; `Your Fetch has no Settings page in Notion yet. Run /fetch:update in Claude to add it.` (a copy that has not moved, `?no-settings` on the stand-in); a page with no block; or a failed read, with **Try again**. Nothing in the dialog changes anything then.
- **Sending** sits under Drafts and is the one group not kept in Notion: **Off**, **Inside only**, **Everyone** and **Company domains**, for this device. Without a declared send tool it holds one line saying what to ask Claude.
- **Working hours** shape Plan ahead's day: the Settings page's `hours`, else the config's `workingHours`.

## Plan ahead

The bar shows the week range, week picker between arrows, **Today** when away and a ghost **Keep N suggestions** button only when visible days have suggestions. The legend stays under the grid and in **Key**.

The week picker shows the active week's days (filled circle on today) above per-day bars for other weeks (scaled done counts for past weeks, meeting-share bars from today onward, hatching for unread days and partial-read counts). Both pickers mark selection with quiet fill, bold ink and a check, start keyboard focus on the selection (arrows, Enter, Escape) and omit focus rings on pointer open.

Above 960 px, **No time yet** sits left of the grid with its own Area, Status and Work type controls. Selecting a to-do, meeting, focus block or all-day entry opens the right detail pane (all three panes stay visible at 1,300 px and up, No time yet steps aside below 1,300 px and the grid steps aside at 1,100 px and below, restoring scroll on close).

Meetings render grey and focus blocks (`Meetings.Kind = Focus`, which stay free for focused-day scoring and suggested slots) render calm teal beside overlapping to-dos. Each day displays planned count and a 9:00 to 18:00 meeting-share bar (hover/tap for minutes and count, `Not read yet` for unread days). Earlier Done rows open (read-only summary past two weeks). Crowded concurrent meetings widen a day with horizontal scroll inside Plan ahead.

### Calendar entry panel

Pressing a meeting, focus block or all-day badge opens the standard side panel (pull-down sheet on a phone, leaving `J`/`K` for to-dos). Top to bottom it shows kind swatch and label (`Meeting`, `Focus block`, `All day`), title, time, RSVP (`Accepted`, `Tentative`, `Not answered`, omitted on focus blocks), `Repeats`, attendees (up to six names, `"and N more"` past eight), organiser (`you` on own meetings), prep with **Mark read** and linked open to-dos (each opening that to-do). A one-to-one also lists the other open to-dos with that person under **Open with <name>**, the same ones its block counts. The guest list decides who that is, and the title only when there is no guest list. Footer links show **Open notes**, **Open meeting** or (only for Google Calendar links on focus blocks) **Open in Google Calendar**. Closing via button, Escape, scrim or re-clicking the entry restores focus to the entry.

### Plan sheet

Pressing **Plan** or the scheduled time opens one draft picker below the row on desktop (bottom sheet on a phone), paging 15 working days five at a time. Each day shows free minutes between 9:00 and 18:00 after meetings and confirmed plans (counting overlaps once, leaving focus blocks free, noting unread dates).

Quarter-hour starts fit the chosen duration (today starts at least five minutes from now), crossed-out slots name the conflict when pressed and dashed outlines mark Fetch suggestions.

Changing duration keeps the start if it still fits, choices include the estimate and current duration and impossible fits prompt a shorter duration or another day.

**Plan for** saves one undoable change, **No time yet** clears the slot and closing discards the draft.

## A to-do, opened

Opens beside Work or Plan ahead (bottom sheet on a phone) and inside walks, ordered top to bottom as a briefing.

- **Top bar.** Checkbox, state menu (open states, **Mark done**, **Not mine**), list position (`4 / 49`), `J`/`K` arrows and Close (in Plan ahead, state scrolls with title). Previous/Next follow the source list or grid order.
- **Title and properties.** Area folder, type icon, stacked people faces with names, estimate, high priority, plan trigger ([Plan sheet](#plan-sheet)) and due date (red only when late). The title is its own field on any open to-do. Click it, or choose **More** > **Rename**. Enter or leaving it saves, Escape or an empty title restores the old one, and a title changed in Notion in the meantime is kept (checked against the title the edit began from, even when a read brought the newer one while it was edited). Two colleagues who share a first name are each named in full.

  On its own line under a future planned slot, **Block this time** gives five seconds to cancel before creating a private busy event on the owner's primary Google Calendar (no guests, notifications or declines, checked against last run's meetings/focus blocks), then saves the link as **Open in Google Calendar**. Replanning leaves the calendar event untouched, lost answers ask the owner to check Calendar and failed link saves offer **Retry link**.
- **Status and activity.** Snooze/waiting banner in waiting amber (with **They replied**) or wake reason. A long banner moves its action below the text. Latest activity shows the initial ask and newest message (faces, `You`, or `Fetch` with the pup, tool mark and time) on one line, where the place gives way first and the time never does, with **Earlier activity** expanding everything between them in place. **Still open** comes first, a question mark and a line per point, then **Decided**, a tick per point (the latest three, the rest behind **n earlier**). A long bracket at a point's end reads as a smaller line under it, and a semicolon inside brackets or quotes splits nothing. Where the record says "nothing yet", nothing is decided and what stands beside it is still open. Addresses show what they open when they say so (**Slack message**, **MOB-214**, with the tool's mark), else shortened, with the whole one on hover, and Copy takes it whole.
- **Sheets.** A prep, a decision and a brief share one layout (`prepText`): quiet headings over their words, what is asked of the person first over a line, a name before a colon stronger in a list, and a draft answer on its own surface. `Heading` alone, `Heading:` and `Heading: words` all read as headings. Text that follows no pattern shows as written.
- **What is ready.** One card with a single linked source header (Slack channel/thread/owner, email recipients/Cc/subject/`Re:`, brief agent, meeting date/time or decision venue), optional warning badge **Outside** when leaving the organisation, body text, one primary action, at most one secondary action and extras under `•••`. Messages lead with **Save draft** when enabled and valid (moving Copy under `•••`) else **Copy reply/nudge/email**, transitioning to **Mark sent** (or **Open draft** + **Mark sent** for saved Gmail drafts). Briefs lead with **Copy brief** -> **Mark started**, preps with **Copy prep** (+ **Mark read** on meetings) and decisions with **Copy decision**. Nothing sends unless the owner turned sending on.
- **Inline draft editing.** Click or tab into a message to edit at full height with the same typography, hover tint and focus ring. Replace actions with **Done** and a live status.
  - Save on pause or blur, preserving trailing spaces. Show `Saving to Fetch…`, then `Saved in Fetch`. If empty, show `Add a message · Undo clear` and disable Copy and Save draft.
  - Keep the layout steady through a click on Done or status. Done and Escape focus the primary action. Undo clear returns focus to the text.
  - **Changed while you edited** shows **Your edit** and **Now in Notion**. Offer **Use new version** and **Keep my edit**. Keep **Copy my edit** available on **This draft was replaced or closed**.
  - Retry **Checking Notion…** automatically. On failure show **Couldn't check Notion · Try again** or **Couldn't save your edit · Try again · Copy my edit**, as appropriate.
  - **Save draft** reports the result inline with one action and Copy still available. Handle permission requests, reconnect and **Nothing saved** there. On an uncertain result offer **Open drafts** without automatically retrying.
  - **Send** ([ADR 0020](adr/0020-the-page-sends-on-the-owners-press.md)) leads only when the page itself found the message inside, with **Save draft** and **Copy** under `•••` and nothing else. One button, in one place and at one width, goes **Send**, **Undo** (five seconds), **Sending**, **Sent**; words stand beside it only when the owner has something to do. With **Everyone**, **Review** covers outside messages (showing every address for email, then **Send outside**) and Slack messages whose recipients the page cannot confirm (a group message, a hidden email or an unreadable answer, saying "Can't confirm who this reaches", then **Send anyway**), starting the same five seconds of **Undo** on the owner's second press; with **Inside only**, an unconfirmed Slack message keeps **Save draft**. A Slack channel shared with another company never offers Send under any choice, because Slack's connector cannot post there: it keeps **Save draft** and says "Slack doesn't allow this in shared channels". A card that can send is never folded and shows the checked addresses or conversation name (never a count), or says when Slack recipients cannot be confirmed. A Slack card also shows `Sent using Claude` faintly under the words, because Slack adds that line to every message sent through its connector.
  - **Presses that do not count.** On Send, Review, Send outside and Send anyway: within half a second of the button appearing or changing, a held key, the second click of a double click. None is the walk's Enter action. Leaving the to-do, Escape (still stopping it after the hold, until the call starts) or a late timer sends nothing.
  - **Afterwards.** `Sent` has no Undo. Nothing around the card moves while the owner stays on it, and the waiting line shows when they come back. An unclear result links to where to check first, then asks **Sent** or **Not sent**.

- **Sheets, sessions and empty states.** Preps render structured headings, `Label | https://…` tool-marked link groups, shortened bare URLs, `- ` lists and linked open to-dos under meeting preps (Copy always copies full raw text, long sheets fold under **Read full draft**). Agent sessions show live state (`running`, `started by you`, `needs you`, `finished`, red `failed`) with **Open session**. Empty cards show `Is this yours?` on Maybes or the next step. Closed to-dos show outcome and **Put back**. **Related work & links** groups parts, linked tickets/PRs with state, earlier sessions and tool-marked links. Owner-added to-dos note creation time and explain that the next run fills remaining fields.
- **Footer bar and Start in agent.** Desktop footer shows **Snooze** (**Wake now**), **Start in agent** (Claude mark), **More** and **Mark done** (Maybes show **Not mine**, **More** and **It's mine**, closed rows show **Put back**). **More** holds Copy prompt, Block this time, Rename, Open in Notion and Delete (owner-typed only), each only when it applies. Phone detail places the latest message above the ready card, folds activity and links with counts and replaces the tab tray with a matching bar (Snooze circle, main action, More circle holding Start in agent, the same choices and Not mine; a Maybe's bar has **Not mine** and **It's mine** between the two circles, so its More leaves Not mine out).

  **Start in agent** opens a prefilled Claude Code session link asking the agent to check before sending, quoting title, next step, ask, last two messages, links and Notion URL (capped at 2,000 characters and omitting unsent drafts from the URL/browser history), marking In flight with Undo only when the page loses focus (otherwise offering **Mark started**).

  **Copy prompt** always copies the complete text including any unsent draft. All external exits are pressed links so viewers never block script popups. Inspect every detail variant with `node checks/detail-shots.mjs` (`--dark`, `--phone`).

## Scenarios

Status reflects current implementation (`Designed` rules are not built yet).

| # | When | Rule | Status |
| --- | --- | --- | --- |
| 1 | Owner snoozes | Save `Snooze until` and prior state. Restore at wake time and mark back once. Source news wakes early with reason | Built (no early wake on page) |
| 2 | Owner marks message sent | Set Waiting on person since now. Reply reopens unread with new draft. Two working days silent prepares a nudge | Built (page first step, automation rest) |
| 3 | Owner marks agent started | Set In flight, started by owner, swap main action to Open session, turn into review card on completion | Built (first step) |
| 4 | Record updates mid-walk | Active card stays put with a quiet notice while unreached cards may reorder | Built for active card |
| 5 | Urgent news arrives | Show quiet bar between walk cards (`1 urgent · Look · After this`) with reason, agent urgent mark only | Designed |
| 6 | Meeting moves | Move suggested slots to next gap, flag conflicts on confirmed slots with offered gap, unplan if unplaceable | Built for suggested slots |
| 7 | Ten minutes, low energy | Open **Quick wins** in Quick action for today's messages, decisions and tasks up to 20 minutes | Built |
| 8 | Two free hours | Open **For agents** in Quick action for longer tasks with prepared briefs | Built |
| 9 | One-to-one in ten minutes | Switch Work to **Person** or open the meeting panel in Plan ahead | Built |
| 10 | Back after 2+ working days | Catch-up walk covering automation closes, stale drafts and Maybes | Designed |
| 11 | Nothing prepared | Focus suggests a starting point from open work | Built |
| 12 | Owner disagrees with agent | Agent values stay editable with reasons, and person locks prevent overwrites ([ADR 0006](adr/0006-person-locks-decide-owner-against-automation.md)) | Built (reasons shown in part) |
| 13 | Write fails | Read Notion, display truth, report incomplete save and offer Retry ([ADR 0010](adr/0010-the-page-saves-by-reading-first.md)) | Built |

## The phone

The floating **tab tray** shows icon + label on an ink pill for the active view and icons only (keeping screen-reader names) for the other two. Work's yellow fetched badge (white-ringed on the icon in both themes) matches the ball count and clears on opening the ball, including its spoken count. The filter keeps its count while you go through the delivery. **Quick action** (magnifier) floats in a circle before the tray and **Add a to-do** (`+`) floats after it. Long view labels collapse to icons when tight (Track progress below 390 px, all labels below 336 px). Arrow keys, Home and End navigate tabs, sliding on tap and switching immediately for keyboard or reduced motion.

Content scrolls beneath the tray with a bottom fade and clears the tray and home bar. An open detail or walk sheet covers the tray with its own bar.

- **Work.** One top row holds the larger pup face (taps for summary), title (taps for breakdown), count, ball and sliders. Quick action holds the theme switch. Pills scroll horizontally, and to-dos and **Go through** walks open in pull-down sheets (swipeable walk cards with foot actions).
- **Track progress.** Scrolls beneath a fixed title/range bar, stacking all nine parts unfolded in one column (folders three per row, comparisons stacked), with cards positioned clear of the tab tray. Tap elsewhere to dismiss a card.
- **Plan ahead.** Shows one day at a time. Tapping the date picks a week or day, swiping snaps between days (opening one hour before now) and **Today** returns from other days or **No time yet**. The day bar holds meeting share, planned count and **Keep N**. **No time yet** is a header toggle (`No time yet 12`), never an overlay. Planning uses taps and the [Plan sheet](#plan-sheet) with no dragging. A meeting, focus block or all-day badge opens in the same sheet. Close it before swiping to another day. Earlier weeks list done rows by day heading.

Only inner views scroll (never the outer document), inputs stay large enough to prevent mobile zoom and every interactive element has an explicit pressed state (hover applies only to fine pointers). Verify phone changes at 390 px and 320 px with `pnpm check`, `node checks/phone-shots.mjs` (`--dark`) and `node checks/phone-board.mjs`.

## Track progress

Scrolls frameless inside the view shell. Its range picker pairs dates with Monday-to-Sunday miniature calendars (`This week` starts Monday, `5 weeks` spans the current and four preceding weeks). All nine parts open with a large claim over a picture from the page's sets, alternating surface and quiet wash, counted solely by `app/progress.mjs`.

1. **Spotlight.** Newest `Done` to-do in range with `Impact = High` and a complete `Moved:` line in `Field reasons`, read by `movedOf` in [progress.mjs](../app/progress.mjs) (`Moved: headline | person | day | "their words" | link`). Displays its open area folder and expandable evidence chip, falling back to a completion count when no evidence exists. Area folders below scale to share and show non-owner faces (past six areas, shows three plus overflow chip, or sleeping pup when empty).

   Clicking an area opens a side panel (resizable divider with drag/arrows, bottom sheet on phone) listing **Completed to-dos** grouped by `Project` and `Project kind` (collapsible branches with stars on high impact, filter pills past ten, clicking a project opens cross-area project view) and deduplicated **Related work & links** (tool filter pills past five). Below 400 px, folder counts and chevrons wrap beneath names. Team colour cuts replace line motifs on spotlight and top-row folders (shrinking and raising on sub-48 px folders to clear faces) and appear once beside the panel header.
2. **The shelf.** Stacks done stickers per day by impact (high on green plate, medium on grey plate, low faint without plate, unrated greyed) in area colours, with focused (2+ hour free stretch and at most two area switches, green dot) or scattered (amber ring) dots under days with meeting data. `14 days` uses two weekly shelves and `5 weeks` uses weekly area-coloured bars. `shelfFit` in [signals.mjs](../app/signals.mjs) starts at 44 px, then shrinks, pairs and scales stickers (`2`, `5`, `10`). Beside the claim sit known closing tools (merged PR -> GitHub, else automation closing tool, never intake tool) with explicit unknown counts and an impact `?` help button.
3. **Level and badges.** Weekly pace medal plus earned badges only (streak, best day, same-day close, cleared area, rescued after a week).
4. **Closing times.** Stickers grouped by days from intake to done (grouped into spans past five distinct durations, missing start day labelled `Unknown`).
5. **Done against open.** Small filled done vs outlined open folders by area and work type (scaling past 12 per side). Claimed rows stand out, and names over 44 characters (or 20-char words) move to `"Most open"` / `"Most done"` row tags with full names in cards.
6. **What came in.** Tool columns (five per row on phone, stacked counts under 360 px) plus origin coins (asked, self-started, unknown, scaling past 60), starting from the record's first day if inside the range.
7. **The pile.** Daily end-of-day paper stacks plus non-interactive `Start` baseline, with a chip showing came in, done and unexplained delta (snoozes, Not mine, Put back). Four-figure counts use four stacks per row on phone. Short stacks defer deltas to their card.
8. **Open by state.** State-marked rows showing age-labelled folders oldest first (`?` when missing start day).
9. **Open over a week.** Calendar pages for items open 8+ days, sleeping pup until one lifts and **Go through** oldest first.

### Scale, cards and interaction

Scaled marks (`unitFor`, `marksOf`) never round up, filling the final partial mark proportionally beside the exact count (`1 mark = 50 to-dos` for exact scales, `up to` for grouped caps). Pre-record days hatch with a dash, and day one acts as baseline without comparisons.

One shared floating **card** tracks hover, focus or tap/pin across all objects, staying clear of the target, its claim and the phone tray (scrolling into view when pinned). Every named to-do links to Work (up to five weeks back as read-only summary). Day cards show five stickers with closing tools, impact chips and meeting/free-time/switch stats. Track progress persists range and scroll position, and **See it in Work** jumps to the matching Work group.

Each picture is one tab stop with arrow navigation, Enter pinning, `aria-label` descriptions and live announcements. Motion uses transform lift and one-time `winSeen` sticker drops and medal tips (no loops, skipped on keyboard or reduced motion).

## Drawn sets

All custom sets live in `app/sets.mjs` on one eight-pair paper/ink palette (shared with ready stickers).

- **Area folders.** 72 pictured folders (nine sets of eight motifs on eight colour pairs) plus plain folders. Priority order is record emoji sticker (`PICTURES`, kept synced with `plugins/fetch/skills/setup/references/area-pictures.md` by `scripts/area-pictures.mjs`), whole-word area name match, plain folder for unknown stickers or generic names (`Other`, `Misc`, `General`), then deterministic neutral pick (`NEUTRAL`). Conflicting stickers on one area use the newest-edited open row. Life ring maps to the help folder so the life ring stays exclusive to the Rescued badge.
- **People doodles.** 24 circular borderless faces chosen deterministically by name when no photo exists or a photo fails to load, inferring nothing about the person.
- **Work type icons.** Mapped from the icon set (`typeIcon`), falling back to a tag icon.
- **Edition teams.** External editions supply `{ name, cut, folder }`. Colour cuts appear only on Work-by-Team headings (and title breakdown), Track progress top folders and area panel heads (never in claims, which stay words only). Every other folder for a teamed area wears the team's folder picture in the area's own colour. Cuts outside light folder papers add a thin dark-theme outline, carry screen-reader team labels beside differently named areas and can be previewed on the stand-in via `?teams` (`host/teams.mjs`).

**Every mark** in Key displays all boxes, ready stickers, folders, doodles, types and tools together.

## The pup

Drawn in `pup/marks.html` (32 box) and `pup/scenes.html` (96 x 72 box) and extracted by `pup/pup.mjs`. Peek wears apricot curls, caramel ears, cream muzzle, blue bandana and yellow tennis ball, gaining a white outer rim on dark surfaces and tilting on corner hover. It appears only in empty states, delivery summaries and Fetch activity lines (never on to-do rows, drafts or calendar blocks) as pure decoration paired with text.

When deliveries wait, the small mark shows the full face holding the ball (awake or asleep), returning to the ledge peek once the ball opens (sharing ears, curls, eyes, nose and hidden mouth across crops down to 16 px). **Catch** (`s-watch`, driven by `app/play.mjs`) anchors every empty state at one uniform size, tracking the pointer, tossing/catching on press, dropping a new ball, wagging on done and cheering on the day's last done (or flashing the corner pup when offscreen). Asleep, waiting and trail poses hop on press. Loading, errors and reduced motion keep clean still frames.

## Taste rules

- Accent colour appears once per view for the primary action plus focus rings. Ink marks selected/current states, green ticked boxes mark done and status/category colours carry meaning only.
- Use ink for default actions, secondary/ghost for others and danger only for destructive actions.
- Keep layouts dense but calm with one text role per job and headings never smaller than body text.
- Group with space before dividers, avoid boxed list rows (reserve boxes for distinct standalone objects) and keep one card level per view.
- Use control pill radii on single-line controls, keep pills pill-shaped and nest popup rows concentrically.
- Inside filled bars or rows, keep quiet actions inset evenly (`xs` text, 24 px tall, transparent at rest, one step brighter on hover).
- Controls confirm actions subtly (colour hover, at most 1 px press travel and nothing that shrinks, which loses a click at a wide control's edge, fading popups, sliding selection marks, pending state preventing double submits).
- Decorative grass blades before Key bend on fine-pointer hover, take zero space and hide on touch or reduced motion.
- Write short, specific sentence-case copy (titles name things, buttons state actions) and offer Undo for reversible edits. Toasts leave after five seconds while the page is in view, even when another window is in use. New to-dos, draft saves and calendar blocks use the specific feedback above.

## Worst-case data

All views are designed to hold up at 1440 px (light and dark), 720 px (200% zoom), 390 px and 320 px against extreme inputs (170-char and 2-char titles, unbreakable ticket paths, non-Latin text and emoji, raw HTML markup, 9 people, 40 activity items, 12 long links, 40-line briefs, 14 meetings including three concurrent, 5-minute and 22:30 slots, 4 all-day events, 1,284 to-dos, 1 to-do and 0 to-dos).

- Long row titles, link labels and meeting titles truncate to one line with `title` tooltips (wrapping in open details), and unbreakable tokens wrap where required.
- Three or more overlapping meetings display times only, and no meeting block shrinks below one text line.
- Stacked people faces cap at three plus `+N`.
- Long lists paginate with **Show more**, and Track progress scales past fixed caps (48 folders per state, 45 calendar pages, 60 coins, 12 folders per side).
- Format counts (`1,284`), match plurals (`1 to-do`), show empty states once and say `"Done for now"` only after completions.
- Render data markup strictly as text, fall back broken avatars to doodles and show plain tool names when no mark exists.
- Below 356 px, Snooze collapses to its moon icon with accessible name, and narrow sheets keep state icons and single-line counts (walks keep full state words in their header).

Keep the full stored text available when the layout shortens a label. Try the stand-in with
`?data=worst`, `?data=many`, `?data=one`, `?data=first` or `?data=empty`. Use `?teams` on its own or
combine it with a fixture, for example `?data=worst&teams`. The default demo owner last looked three hours ago.
