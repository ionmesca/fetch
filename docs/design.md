# Designing the page

For contributors changing what the page shows and how it behaves. How it is built: [kit.md](kit.md) and
[architecture.md](architecture.md). What it does for a person: [how-it-works.md](how-it-works.md). The words:
[GLOSSARY.md](../GLOSSARY.md).

## What the page is for

**Work** is where you choose what to do next. **Plan ahead** puts work around meetings.
**Track progress** shows what got done and for whom, what came in and what is stuck. Each has one fixed bar.
Work keeps its bar over the list, with a separate top for the open to-do. A line separates panes.
Scrolling content fades under each bar through a narrow, masked blur. The tint works on its own when the
browser cannot blur. In Plan ahead the hours fade under the pinned days, and No time yet has its own fade.

Desktop starts with an icon rail. Move to the left edge or tab into the rail to see the names over the page.
The foot button and `[` pin or unpin it. Only pinning changes the space available to the page. The page remembers
that choice. The app starts 24 px from the top and leaves 40 px for the footer. The pup switches themes, Quick action opens the command bar, and the current view has a filled icon.

Press **Fetched** and its time to read the record again. On a phone, the button sits at the end of Work.
The time belongs to the automation. Fetch again reads the record without starting a run.
If a page read fails in whole or in part, the button adds **Try again** until a full read succeeds.
A missed source in the automation stays on the time line. A failed save keeps its own Retry.

The page says only what it knows. A number, a time or a promise on screen comes from the record or the clock; where the
record cannot say (a run that has not happened, a list it could not read), the page says that instead.

## Work

All three bars use a small title and quiet actions. Work and its open count share a baseline.
Beside the open count a small track shows the shape of the open work by the grouping chosen (decided 13 Dec 2026;
it was by area alone, and only in the card). Hover, focus or tap Work for the same track whole, with a key: a line a
group, its mark, name and count, in the list's order. Segment width shows the count. Its colour is the one the page
already draws the group in: an area's folder paper, a person's doodle paper, the late flag's red, the ink of the today
sun, each state's box; Priority, Work type and Team have no hue on the page, so they run from ink to pale. A group with no
value is pale grey. Pressing a line of the key unfolds that group and brings it to the top of the list (clearing the
ball's filter). Escape dismisses the card. The count stays the same when the ball filters the list. An area opened from Quick action or Track progress
keeps its own name, folder, count and clear button.

The sliders appear with the grouping pills. Focus, Person, Area and Priority start visible. Work type and Status
are optional, and so is Team where the edition brings teams: it is offered after Priority, off until it is checked.
In **List controls**, check a pill to show it. At least one stays on. Drag a grip, use Up and Down
on it, or press two grips in turn. Home and End move to the ends. Open with picks the starting group. Order
sorts within each group by Smart or Priority. Latest activity is optional. The page keeps these choices per
person on this device. No time yet has independent choices.

The first two groups start expanded, three for Person. A filtered list starts expanded.

**Focus** takes each open to-do once, in this order.

1. Late or due today takes every deadline through today.
2. Ready or planned today takes a prepared item or a confirmed slot today. A suggested time alone does not qualify.
3. In flight, Up next, Waiting on others and Maybe take the remainder by status.

**Person** is one person a group (decided 13 Dec 2026; it grouped the people together before). Each to-do sits
once, under one person: while it waits, whom it waits on (one of its people the record's Waiting on names, or that name
on its own); otherwise the first of its people, whom the agent lists first as who asked or whom it is for. The heading
shows that person's face, name and count; everyone involved still shows in the opened to-do. Just me means nobody
else. Two colleagues with the same first name share a group.
Every grouping adds up to the open count. Snoozed and Done in the last 7 days start folded below a divider.
The seven days include today and are independent of Track progress. Not mine stays out.

**Team** is a grouping only on a page whose edition brings teams (decided 14 Dec 2026). The open edition brings
none, so it has no such pill and nothing below is drawn. A to-do's team is its area's, as the record names it
(`Area team`, [adr/0018](adr/0018-a-team-is-text-on-the-to-dos-area.md)). A team is a group, the largest first. Its
heading wears the team's colour cut where a person's face would be, in a heading the same height as any other. A
team the edition did not bring is grouped under its name with no drawing. To-dos whose area has no team come last,
under No team. Unchecking Team while it is in use goes back to the first pill.

**Go through** starts a walk through the group's remaining actions in list order, including rows beyond Show more.
The heading shows the group count once. The quiet ghost button is the words Go through alone (decided 13 Dec 2026).
Where a pointer hovers, it shows when the heading is hovered or holds keyboard focus, in room always kept for it, so
the heading does not move and Tab and a screen reader still reach it; on touch it stays visible.
It is not drawn when there are no actions left. The walk skips work already acted on in this sitting and keeps
its index, the current to-do and the lines with Undo. Escape returns to the same group.

The position counts the to-dos still in the walk, including the one in focus. Mark the first of seven done and
the next is 1 of 6. A change that keeps the to-do in the group updates its state in place. A change that takes
it out (In flight from Up next, for example) steps to the next remaining to-do, or the previous one at the end.
The open to-do still appears in its new group. With none left, the walk is done. Ticking a different row in the
index leaves the current to-do in focus. A read alone never advances the walk.

The toast says what changed and offers Undo. The index keeps the line in place, crossed out. The lines with
Undo sit below the detail, on a phone at the end of the walk. Undo puts the to-do back in its original place
and returns to it, even from the end.

**Spacing** in Fetch menus and lists uses xxs (4 px) between items, one xs (8 px) inset and s (12 px)
between groups. The inset fills already give neighbouring task rows their gap. Only keyboard focus draws a ring.

A state is a square on every page. Beside an open, awake to-do the square marks it done: in Work, the calendar,
No time yet, a walk's index and every detail. The title opens the to-do. In Search, Track progress and related
work the whole line is one link, and its square only says the state. Open a finished to-do to use Put back where
the page still holds it.

In an open to-do the square, the title, the plan and the bar at the foot share one left edge, and the bar ends
where the text does.

A row of Work is its state's box (Maybe's dashed box holds a small question mark), the title, one sticker for what
is ready, the time mark (Late, Due today or Today), and high priority. The sticker comes from the Prepared row's kind: a
reply, nudge or email drafted, a brief for an agent, a prep sheet (To review on a review), a decision sheet. They are
line drawings in the stickers' ink on a paper rim (`pup/stickers/ready-*.svg`), small and a little askew; nothing ready,
no sticker. Smart sorts Late, Due today, Today, then the rest. Within each, planned times come first in time order,
then high priority. Priority puts the priority levels first and uses Smart to break ties. Dragging belongs in Plan ahead.

A row carries no type, area, person or tool (decided 12 Dec 2026): "On <name>" while it waits is the only name on it.
Grouped by area, type, person or team, the group's heading wears the area's folder, the type's icon, the person's
face or the team's colour cut; the opened to-do shows area, type and people. Every other heading wears a mark its rows show (decided 13 Dec 2026): in Focus the
late flag in its red, the today sun, then each state's box; by Priority the bars at their level; Snoozed its moon and
Done its tick. A group with no value (No area, No priority, No team, Just me) has none. Every mark takes the same slot, so
the names of one list's groups start on one line. A walk through a group wears the group's mark before its title. With the latest activity on, a line under the title says who spoke
(their face, or the pup for Fetch) and where (the tool's mark), what was said, and how long ago.

**The pup** beside the list suggests a starting point for Focus, a topic to ask someone about for Person, today's
completions with folders for Area, the highest priority, one batch of the same work type, or what is in flight for
Status. Use neutral completion counts when authorship is unknown. The pup still plays Catch.

**Fetched** counts New, With news and Done for you since the previous look. At zero the ball button is absent.
Press it to filter Work in place. The button stays pressed with a × to clear the filter. Regroup the open rows and keep
Done for you separate. The pup shows the split, time and shortcuts to the individual lists. Press a shortcut
again to return to the whole delivery. The urgent line opens the specific to-do.

## Command bar

Quick action finds and adds. Open it with ⌘K or Quick action in the sidebar (the magnifier on a phone); its line says
"Find a to-do or a view, or type one to add…" ("Find or add a to-do…" on a phone). **Go to** gives Work, Plan ahead and Track progress a live hint and keys
1, 2 and 3. **Next today** lists up to three remaining actions in Smart order. Walk through today starts with
that same list and continues through the rest of Today. Fetch again refreshes the page from the record.
The theme action names the other theme. Undo explains when there is nothing to undo.

Typing brings in the full index. A to-do carries its state, ready sticker and timing when available. Matching
also looks at people, area, work type and state. **Go through** beside a person opens the remaining actions
with them. Quick wins and For agents offer the same action for their parts of today's remaining work.
Areas, views and actions remain searchable. Waiting on others lives in Focus and Status. Done comes last and opens the stored card or its earlier summary.
Arrows wrap past disabled rows, Enter opens the selection, Escape empties the line and then dismisses the bar. The
result count is announced. What is typed is offered as a to-do to add (below).

## Adding a to-do

A to-do is added in Quick action, in one line typed as it would be said: "Send the deck by Friday". Whatever is typed
is offered as a to-do too: the row "Add to-do: Send the deck", with what was read said back beside it ("due Fri 11
Dec · do on tomorrow", or "no day"). It leads the list when nothing else matches well (no to-do, person, view, area or
action holds the words in its own name) and ends it otherwise, one up arrow from the first result. N anywhere the
keyboard is free, Add a to-do at the top of the sidebar, and the + at the end of the phone's tray open Quick action ready to add: its line empty, the add row first
with a hint ("like “Send the deck by Friday”"), and it stays first as the line is typed.

- "by", "before" or "due" a day ("due Friday", "due by Friday", "due on Friday") sets **Due**; "on" alone and a day, or
  a day alone at the start or the end of the line, sets **Do on**. A day inside the title stays in it ("Prepare Friday demo"). Of two phrases for one field the last
  stands. The words left are the title.
- A day is today, tonight, tomorrow, next week (the Monday), a weekday (the next one after today; "next Fri" the one
  in next week), "in 3 days", "in 2 weeks", "3 Jan", "Jan 3rd" or a date like 2027-01-04. A date without a year is
  the next one. Days count from today in the person's time zone (the config's).
- A line with only a day adds nothing: its add row is off and says what to add.
- Enter on the add row saves it as one new to-do (Not started, Self-started, Source Manual, its days locked as the
  person's). While Notion makes its row it can be put on today and walked through; what would be written to the row (a
  suggested time kept, a drag, a tick) waits. Quick action closes, and the to-do shows at once, opened beside the list (on a phone, in its sheet),
  "Adding to Notion…" on its row, and the toast says "Saved to Notion" only once Notion holds it. Until then nothing
  else can be done to it, and the page says why.
- Added from Plan ahead, it opens there, on the right as any to-do does (on a phone, in the same sheet). From anywhere
  else (Track progress, an earlier week of Plan ahead, a walk) the page goes to Work and opens it there.
- A save Notion refuses is said as "not in Notion" with Retry, and the to-do is not shown until Notion holds it; Retry
  looks for it first (by its External key). When Notion does not answer, the page keeps looking for it for up to four
  minutes before it says anything else. If it is still not there, the page says it may still arrive and could be there
  twice, with **Add again**: the choice is the person's. An answer that comes later still settles it.
- It has no Undo: taking it back would delete a row in Notion. Mark it Not mine instead.

## Plan ahead

The week follows the title, with the date picker between the arrows and Today when away.
**Keep 1 suggestion** (or the count for the week) appears as a ghost button at the end of the bar
only when the visible days have suggestions. The legend stays under the grid and in Key.

The week picker starts with the days of the open week. A filled circle marks today. Press a day to jump to it.
Below, each week has one bar per day. Earlier weeks show how many to-dos were done, scaled to the busiest
day across those weeks. From today on, each bar shows the same share of meeting time as the grid.
Hatching means unread. A partly read week says how many days Fetch read. Both date pickers use the pills’
quiet fill, bold ink and a check for the selection. Keyboard focus starts there. Arrows move through choices,
Enter selects and Escape closes. A pointer opens the picker without a focus ring.

Above 960 px, **No time yet** sits to the left of the days. It keeps its own bar, Area, Status and Work type
pills and sliders for their order, visibility, opening group and sort. A to-do, a meeting, a focus block or an all-day
entry opens on the right. When the frame has at least 1,300 px, all three panes stay visible. In less space, the list steps
aside for the detail, then the grid does too at 1,100 px and below. Closing restores the list at its position.

Plan ahead draws meetings grey and the person's focus blocks (`Meetings.Kind = Focus`: focus-time events and events they
made alone) in a calm teal beside the to-dos that share their time. A focus block is never a meeting: it frees the day
for Track progress's focused days and takes suggested slots. Each day shows its planned count. The bar shows the share of the working day (the owner's working hours in Settings) taken by meetings. The hours drawn run from an hour before the working day to an hour after it, or to the last meeting's end.
Hover or tap for minutes and the planned count. An unread day says Not read yet. Every earlier Done row opens,
with a read-only summary when the full to-do has left the two-week window. A day with many meetings at the
same time can grow wider, with sideways scrolling inside Plan ahead.

### A calendar entry, opened

Press a meeting, a focus block or an all-day badge (decided 14 Dec 2026). It opens in the side panel a to-do opens in,
the same frame (the bar with Close on top, the body that scrolls, a bar at its foot; on a phone the sheet from the foot
over a scrim, pulled down to close), with no steps: J and K stay for to-dos. Top to bottom: its kind (Meeting, Focus
block, All day) with the grid's swatch, its title, its day and time (or All day), how the person answered (Accepted,
Tentative, Not answered; never on a focus block), Repeats, the people in it with their faces as a to-do shows people (six
names and "and N more" past eight), who organised it (you, on your own meeting), its prep with Mark read, and the open
to-dos linked to it under To-dos, each a row that opens that to-do in its place. Open notes and Open meeting sit in the
bar at its foot when the record has the links. A focus block offers Open in Google Calendar only for a Google Calendar event link. Only what the record holds is shown. Close, Escape, the scrim and a press
on the same entry put it away, and focus goes back to the entry pressed.

### Plan sheet

Press Plan or the time beside the estimate in Work, Plan ahead or a walk. One draft opens under that row
on desktop and from the foot on a phone. The arrows move through fifteen working days, five at a time.
Each day shows time free within the working hours after meetings and other confirmed plans, counting overlaps once.
Unread dates say so. Focus time remains available.

Start lists quarter hours that hold the selected length. Today begins at least five minutes from now.
A crossed-out time names the meeting or confirmed to-do when pressed. A dashed edge marks Fetch’s suggestion.
Changing the length keeps the start if it fits. The choices include the estimate and the current length.
A sentence gives the resulting interval. When nothing fits, choose a shorter length or another day.
**Plan for** confirms the time in one undoable change. **No time yet** removes the day and time.
Closing the card discards the draft. The grid still lets you keep several suggestions at once.

## A to-do, opened

A to-do opens beside Work or Plan ahead (on a phone, as a sheet from the foot), and a walk shows the same card. It
reads top to bottom as the story so far (the Briefing, chosen on 12 Dec 2026 from the second round of designs):

- **A bar on top:** its checkbox, then the state and chevron (the menu for other open states, Mark done, Not mine
  and Open in Notion), where it is in
  the list beside it (`4 / 49`), up and down (also J and K), and Close. In Plan ahead the state scrolls with the title. Plan sits beside the estimate and offers the same
  fifteen working days as the grid. Previous and Next follow the order of the list or grid that opened the to-do.
- **The title, then its properties:** area (its folder), type (its icon), the people on it (stacked faces beside their names), estimate,
  high priority; the plan opens the [plan sheet](#plan-sheet). The due day turns red only when late. Beside a time
  still ahead, **Block this time** gives five seconds to undo before reserving a private busy event on the
  owner's primary Google Calendar. It invites, notifies and declines no one. The busy check uses the last run’s meetings and focus blocks. The page saves the event
  link in Notion and offers **Open in Google Calendar**. Replanning leaves the event at its actual time.
  A lost answer asks the person to check Google Calendar. A failed link save offers **Retry link**.
- **Where it stands, said once:** snoozed until when; waiting on whom since when (with They replied), in the waiting
  amber, the same colour as the waiting box everywhere; back for a reason.
- **Latest activity:** who said what (their face: their picture, else their doodle; the person's own words as
  You; the automation's as Fetch with the pup), where (the tool's mark and the way there), and when. It shows the ask
  that started it and the latest word; Earlier activity opens everything between them, in place and in order.
- **Decided** and **Still open** show the record's own words when supplied.
- **What is ready** is one card: where it goes on top, the words, then one main action, a second at most, and the rest
  behind •••. The top line is one link to the source when there is one (it replaces Open thread and Open email): a
  Slack message shows Slack's mark, the thread, channel or person and whose thread it is; an email its addresses, Cc
  included, with the recipient's face and the client's mark, and its subject above the words (a reply, the reply mark
  and Re: its thread's subject); a brief its agent; a meeting's prep the meeting, its day and time; a decision where it
  is decided. **Outside** (warning) marks a message whose route leaves the person's organisation. A message's main
  action is Save draft when its route is valid and the page may make a draft there (Copy behind •••), else Copy reply,
  Copy nudge or Copy email; after a copy or a saved draft it is Mark sent, for those words only (a saved Gmail draft
  leads with Open draft, Mark sent beside it). A brief offers Copy brief, then Mark started. A prep offers Copy prep
  (Mark read beside it for a meeting's), a decision Copy decision. The page never sends.
- **A message's words are its field.** A click or Tab puts the cursor in them where they are read: same face, size,
  line height and place; a hover lights a surface behind them, the focus rings them, and a long draft opens whole.
  While they are edited (the focus in them, or gone on from them to Done or the edit line) the actions give way to Done
  and how the edit stands (Saving to Fetch…, Saved in Fetch, Changed while you edited while the field keeps the focus, Couldn't save your edit ·
  Try again · Copy my edit, This draft was replaced or closed, and Checking Notion… while Notion's words may be formatting and were
  edited moments ago; it checks again by itself and ends saved, changed while you edited or, after a few tries, Couldn't check
  Notion · Try again). A press on Done or the edit line leaves the focus where it is until the press lands, so nothing
  moves under the pointer; Done, Escape and an action that takes its own button away hand the focus to the card's
  main action (Undo clear, to the words). The edit starts from the words the field shows: newer words a read brought
  while the card waited to be drawn again are changed while you edited, never written over. Mark sent waits for an edit
  still on its way to Notion. A pause or leaving the field keeps them in Notion exactly as typed, a space at the end too. An edit that did not reach Notion is said before anything else. An emptied draft stays
  empty and says Add a message · Undo clear (the words before, back); Copy and Save draft wait for words. An edit
  belongs to its draft: a newer draft that replaces it starts clean, and the card says A new draft replaced the one you were
  editing · Copy my edit. When Notion's words changed since the
  edit began (the agent, another device), nothing is written: the card says Changed while you edited and shows Your edit and Now in Notion, with Use
  new version and Keep my edit. What Save draft came to is one line in the card, never a toast or a code: Saved in Gmail drafts, Allow
  Gmail when Claude asks, Reconnect Gmail in Claude, Gmail didn't save the draft (with Try again), This page can't save
  Gmail drafts. Copy it instead, Not sure it saved. Check your drafts before saving again (with Open drafts, and no
  second try of its own), and Draft changed before saving, This draft was replaced or closed or Couldn't check Notion,
  each ending Nothing saved. Each status is a sentence, then its action; Copy stays in reach in each, and a copy made before does
  not hide it.
- **A sheet's words.** A prep reads as a brief wherever it is printed (its to-do, its
  meeting's panel in Plan ahead, a phone's day): its headings, `Label | https://…` references as one group of link rows
  with each tool's mark, an address alone as a shortened link, `- ` lines as a list, anything else as written. Under a
  meeting's prep, each open to-do linked to the meeting is a row that opens it. Copy always takes the whole text, links and all. A long one folds to its first lines, Read full
  draft opening it. An agent's session shows instead or above, as the record has it (running, started by you, needs
  you, finished with its result, failed in red), with Open session. With nothing ready: Is this yours? on a maybe, else
  the next step.
- **How it ended**, on a closed one: what was done and when (or done on your own), or not mine. A done to-do opens from
  its row like any other, and offers Put back.
- **Related work & links:** its parts, the tickets and pull requests it waits on (each with its state), earlier
  sessions, and its links, each a row with its tool's mark.
- **On a phone** the latest word stands alone over what is ready. Everything said, and the related work and links, fold
  under their names and counts below it. The views give way to the to-do's own bar, in the same place and shape: a
  circle for Snooze (Wake now), the main action in the middle, and a circle for More (Start in agent, Copy prompt,
  Block this time, Not mine, Open in Notion). On a maybe, Not mine and It's mine share the middle.
- **One the person added** says so, with the time, where its activity would start. Until the automation has run since,
  the pup says that it fills in the rest on its next run.
- **A bar at its foot:** Snooze (Wake now on a snoozed one), Start in agent with the Claude mark, Copy prompt beside it, and Mark done at its end; on a maybe, Not mine and It's mine; on a
  closed one, Put back.

**Start in agent** opens a new Claude Code session with the to-do typed in: one line that asks the agent to check before it
sends anything, then the title, next step, the ask and the last two messages (each quoted, as background), links and its page in
Notion. Claude sends nothing until the person does. The to-do is in flight once the page is seen to give way to Claude, with Undo.
A page that stays in view may have opened nothing, so it marks nothing and offers Mark started. The page cannot know who has
Claude Code, so **Copy prompt** is always beside it, with the same words whole, for any agent, and the draft of a message,
said to be unsent. An address over 2,000 characters does not open in every browser: a long to-do ends at the last paragraph
that fits and says where the rest is. Its words travel in that address, so they are in the browser's history too, and a draft is
left out of it. A brief offers Start in agent beside Copy brief. Every way out of the page is a pressed link: a window opened by script is refused in most viewers.

Only what the record holds is shown: nothing is summarised or previewed. `node checks/detail-shots.mjs` (`--dark`,
`--phone`) pictures every kind in `shots/detail/`, with a contact sheet of each set.

## Scenarios, as rules

Each rule names who acts. The record is Notion. Status as the first build left them, with what the save path changed
since; rules marked *designed* are not built.

| # | When | Rule | Status |
| --- | --- | --- | --- |
| 1 | The person snoozes | Save `Snooze until` and the state it had. At that time the automation, or the page on open, restores the state and marks it back once. News on its source wakes it early, with the news as the reason | Built, without the early wake on the page |
| 2 | The person marks a message sent | Waiting, on that person, since now. A reply turns it open, unread, with the reply as latest activity and a new prepared answer. Two working days of silence prepares a nudge | Built: the first step on the page, the rest by the automation |
| 3 | The person marks an agent started (a brief's Mark started, or Start in agent) | In flight, started by the person. The main button becomes Open session. When a runner or the automation finds a result, the to-do becomes a review card | Built: the first step |
| 4 | The record changes during a walk | The card in focus never moves or disappears; it gets one quiet line. Cards not yet reached may reorder | Built for the card in focus |
| 5 | Urgent news arrives | One line above the walk, offered between cards: "1 urgent · Look · After this". Only the agent's urgent mark may do this, and it says why | Designed |
| 6 | A meeting moves | Suggested slots move themselves to the next gap. A slot the person set keeps its time and shows a conflict, with a gap offered. What no longer fits goes to "No time yet" | Built for suggested slots |
| 7 | Ten minutes, low energy | Find Quick wins in Quick action to go through today's messages, decisions and work of 20 minutes or less | Built |
| 8 | Two free hours | Find For agents in Quick action to go through longer work with a prepared handoff | Built |
| 9 | A one-to-one in ten minutes | Choose Person to see what is open with someone, or use the meeting's count in Plan ahead | Built |
| 10 | Back after two working days or more | A catch-up walk before the day's: what the agent marked done (to confirm), drafts older than their source (made again first), maybes | Designed |
| 11 | Nothing prepared | Focus suggests where to start from the remaining open work | Built |
| 12 | The person disagrees with the agent | Every value the agent set is editable and shows its reason. The record keeps who set it; the agent never overwrites the person's value | Built through person locks ([adr/0006](adr/0006-person-locks-decide-owner-against-automation.md)); reasons shown in part |
| 13 | A write fails | The page reads what Notion holds, shows it, says the change is not finished and offers Retry ([adr/0010](adr/0010-the-page-saves-by-reading-first.md)) | Built (replaced the first design, which showed both values) |

## Settings

From the sidebar's foot (a gear above the sidebar toggle) and ⌘K's Go to; on a phone, from search. The owner's
`Settings`, read from the hub each time the view opens (adr/0019), on one calm card:

- **You:** working hours, the only field to change (Change, two times, Save); name, role, email and time zone shown.
  Time zone is the page's own too, so `/fetch:setup` changes it.
- **Sources:** every tool in `Settings` alike, built-in or another connected tool (`sources.other`): its name, a
  line of what a built-in reads (another connected tool shows none, and never its kind) and a switch. A built-in tool not set up yet cannot be turned on and says to run `/fetch:setup`.
  Ashby, HiBob and HubSpot show even before set-up writes their group (their connector is all they need), each with
  what it reads ("Your pending tasks", "Your tasks · leadership names", "Your tasks · deals you own", by the parts
  that are on). Key people adds a line while HiBob's leadership counts.
- **Options:** switches for drafts and own work, a value with Change for tone, nudge, meeting prep and open to-do target.
- **Your rules:** the owner's `own_rules`, each with Change (and Remove in its form), and Add a rule.
- Folded, each with one line on who keeps it: Areas, Kinds of work, Projects, Key people ("Fetch keeps this up to
  date") and Schedule and version ("Lives in your scheduled task; /fetch:update changes it"). Nothing in them changes
  here: the more Fetch keeps itself, the less the owner sets up.

A switch saves as it moves; a form saves on Save or Enter (Shift+Enter for a new line in a rule), Escape puts it away.
Each save follows Notion is the truth: the group says Saving, then Saved in Notion. The next run uses it, only once
the hub holds it, with Undo in the toast; a write refused or unanswered says Not saved with what the hub holds and
Retry. A change the owner made in Notion meanwhile is kept; an edit that no longer fits (a rule removed there) says so.
If the hub or its block cannot be read, the card says why and offers Try again. Open in Notion opens the hub.

## The phone

The floating **tab tray** shows the open view’s icon and name together on the ink pill. The other two
show icons and keep their names for screen readers. Work’s yellow badge centres the full fetched count
beside its name when open. On the icon it has a white ring in both themes. It matches the ball in Work
across New, With news and Done for you. Opening the ball clears the badge and its spoken count.
The filter keeps its count while you go through the delivery.
Quick action (the magnifier) floats in a circle at the tray's start and Add a to-do (+) in one at its end, the same height and material; both open Quick action, the + ready to add. A view's name with no room between them (Track progress under 390 px, every name under 336 px) is left to its icon, whose pill stays as wide as the other tabs. Left and Right move between tabs, Home and End go to the ends.
The pill slides on a tap. Keyboard navigation and reduced motion switch instantly.

Rows, hours, charts, walk cards and search results scroll under the tray, softening into the page colour.
The last item scrolls clear of the tray and the home bar. An open to-do, alone or in a walk, covers the tray with its own bar.

- **Work** puts the larger pup face, title, count, ball and sliders on one line. Tap the pup for the summary, the title
  for area counts, or Quick action at the tray's start for the theme switch. The pills scroll sideways. A to-do opens in a sheet that pulls down to close.
  **Go through** opens a sheet with the group, position and arrows above the swipeable cards and actions at the foot.
- **Track progress** scrolls under a fixed row with the title, range and dates. The same nine parts in one column,
  nothing folded: a claim over its picture, the folders three to a row, the two comparisons one under the other.
  Every card comes on a tap and sits clear of the tab tray; a tap elsewhere puts it away.
- **Plan ahead** is one day at a time (decided 12 Dec 2026). Press the date between the arrows to choose a week or day.
  The date follows a swipe. Today returns to the grid from another day or No time yet. Under it, the day's line: the meeting bar, how many to-dos are planned, and Keep N for that day's suggestions in one press. Then the day
  itself, the whole width beside hours that stay put: a row of days that swipes sideways and comes to rest on one,
  opening an hour before now. No time yet is a list behind its toggle in the header ("No time yet 12", inked while
  pressed), never over the days. Planning is by tap, not drag: a to-do from the day or from No time yet opens as the
  sheet Work uses. Tap its plan to open the [plan sheet](#plan-sheet). Nothing drags or stretches on a phone. A meeting, a focus block or an all-day badge opens as the same sheet. Close it to swipe to another day. An earlier week is one list, each day's heading (what was done that day)
  over its rows.

Only a list, a card, the day's hours or Track progress scrolls; the page itself never does, so nothing pulls or bounces behind it. A
field's text is the size a phone does not zoom in on, and every pressable has its own pressed state, since a finger
gets no hover (a hover answers only a pointer that can hover and is fine). What is still open on a real phone is in [OPEN.md](OPEN.md).

Check the phone whenever a change touches Work, Plan ahead, Track progress or a walk: `node checks/phone-shots.mjs` (and
`--dark`), then `node checks/phone-board.mjs` for a contact sheet in `shots/phone/`. `pnpm check` clicks through the
phone at 390 and 320 px wide.

## Track progress

The sheet scrolls inside the same frame as the other views, without the rim the other sheets draw (a rim as tall as
the window would scroll through the parts). The range picker shows dates beside a miniature calendar
for each choice: five rows, Monday to Sunday, filled from the first day of the range to today's dot. This week starts
on Monday and 5 weeks includes the four preceding weeks.

The page is nine parts, one under the other. Each opens on a claim, the one place the app speaks large, and shows a
picture drawn from the page's own sets. A part keeps the sheet's surface or takes a quiet wash, so parts read apart
with no line between them. Every number is counted by `app/progress.mjs` from the record; where the record cannot
say, the page says so or leaves the part out.

1. **The spotlight.** The latest done to-do in the range with `Impact` High and a whole line of evidence in its
   `Field reasons` (`Moved: headline | person | day | "their words" | link`, read by `movedOf`). Its headline is the
   claim; beside it the area's folder stands open with the message in it. A chip under the claim opens the message in
   place: who said it, where and when, their words, the to-do and the way to the message. Without evidence the claim
   is the count ("16 done in 7 areas"). Under it the areas of what was done are folders, each as big as its share,
   with the faces of the people on its to-dos (never the owner). More than six areas show three and a chip for the
   rest. Nothing done: the pup asleep and one line. A folder opened by its name is the panel beside the report, in
   the same card, with Work's separator between them (drag it, or use the arrow keys; the width is kept); on a phone
   it is a sheet from the foot over a scrim. The panel reads top to bottom: the area; **Completed to-dos** with how
   many had high impact; then **Related work & links**. In an area the to-dos stand under the project each belongs
   to (`Project` and `Project kind` on the row), drawn as a to-do's related work is in Work: the project's name and
   kind, its count (a press folds it), and each to-do on a branch with its done mark and a star when it had high
   impact; what has no project comes last, and an area with no projects is one plain list. A project's name opens
   the project: its own to-dos, whatever their area, and what they point at, with the way back. Past ten to-dos a
   project shows three and the rest open it, and a pill for each kind of work filters the list. **Related work &
   links** lists once everything those to-dos point at (tickets and pull requests, then links), in Work's rows;
   past five, a pill for each tool counts them. On a sheet under 400 px every folder's count and chevron go under
   its name, so the row's labels share their lines. Where an area has a team the edition brings, these folders
   are the only ones that wear the team's colour cut, by their place: the spotlight's and every folder of the row
   under it, however small, in place of the line picture. A folder laid out under 48 px (a phone's row in a heavy
   fortnight) wears the cut smaller and higher, so the faces at its foot cover little of it. The panel an area
   opens carries the cut once, after the area's name at its head, smaller than the folder beside it.
2. **The shelf.** Every done to-do is a sticker (its area's folder, a paw with no area, a star when it mattered) in
   one stack for its day, from the line up by impact: the high ones on a green plate, the medium on a grey plate, the
   low faint with no plate, what has no rating greyed. A sticker keeps its area's colour, so a day spread over many
   areas shows as many colours. The key under the shelf draws the same three. Under a working day
   the record holds meetings for, a dot: green when focused (a free stretch of two hours or more, at most two switches
   between areas), an amber ring when scattered. 14 days are two shelves of a week; 5 weeks are a row a week, a bar in
   the areas' colours. The shelf's rule is `shelfFit` in `app/signals.mjs`: a sticker is 44 px, smaller as the tallest
   band fills, then two abreast, then one sticker stands for 2, 5, 10 and a key says so. Beside the claim, the tools
   the to-dos are known to have been closed in (a merged pull request is GitHub; else the tool of the automation's
   closing; the tool a to-do came in through is never called where it was closed): one tool says so in words ("6
   closed in" and its mark), several are a row of marks and counts. A card that counts by tool says how many it
   knows no tool for ("2 unknown"). The question mark explains impact.
3. **The level and what was earned.** The medal with the week's level (the weekly pace over a longer range), and a
   badge for each thing earned: a streak, the best day, done the day they came in, an area cleared, done after more
   than a week. No empty badges.
4. **Closing times.** A row for each number of days from coming in to done, its to-dos' stickers in a run; past five
   different times the rows are spans. A to-do with no first day is Unknown, never Same day.
5. **Done against open** by area and by work type: a small folder a to-do, filled when done, an outline while open,
   either side of the area's own folder. The rows the claim names stand out: their name heavier, the side it speaks
   of drawn larger. Past twelve to a side the picture is to scale (see below). An open folder is an outline with a
   tint of its paper, on an edge mixed toward the paper so it counts on the dark sheet too; one with no area takes the
   neutral edge. When a named row's name is too long for the claim (over 44 letters, or a word over 20), the claim
   names the other row and this one carries "Most open" or "Most done" beside its name; its card has the whole name,
   free to break at its capitals.
6. **What came in.** By the tool it came through, and a coin for each in the group that says who started it: asked of
   you, you started, unknown. To-dos snoozed or set aside since still came in. What the record held on its first day is
   where the count starts, as for the pile: when the record began inside the range, the part says the day it counts
   from. Past sixty the coins are to scale (see below). The tools stand in equal columns, five to a row on a phone,
   their counts under their marks below 360 px.
7. **The pile.** A stack of paper for the day before the range and for each day's end, as tall as its count. The chip
   says what came in, what was done and what neither explains (snoozes, Not mine, put back: the record keeps no day
   for them), without naming a cause. A stack's number stays on one line: a count of four figures gets four stacks to
   a row on a phone, on one height scale. A stack too short to hold what came in and went under its number leaves
   them to its card. Start, the day before the range, has no card: it is not a button and does not answer the
   pointer.
8. **Open by state.** Each state under its own mark and name, as Work shows it; a folder a to-do with the days it has
   been open written on it, oldest first. A to-do with no first day shows a question mark.
9. **Open over a week.** A calendar page for each to-do open eight days or more, the pup asleep on top until one is
   lifted, and Go through, which walks them oldest first.

**To scale.** A picture never rounds a count up. Where a mark stands for several (`unitFor`, `marksOf` in
`app/progress.mjs`), a count is whole marks and the share of one more: that mark stays whole and faint and is filled
only to its share (a sliver at the least), and the exact count stands beside the run. So five at fifty to a coin is a
tenth of a coin with "5" beside it, and a tool's coin still shows whose it is. The key says the unit exactly ("1 mark
= 50 to-dos"). Where a mark gathers to-dos instead (the shelf past its rows, open folders, calendar pages), the key
says "up to".

Days before the record began are hatched and show a dash, never a zero. On the record's first day the first to-dos
are the starting pile: the page shows what was done and leaves every comparison until there is an earlier day.

**One card.** An object of a picture (a folder, a sticker, a day, a tool, a stack, a calendar page) has a card: on
hover, on keyboard focus, or pinned by a press or tap. It is the surface Work's title uses for its counts, one element
that moves from object to object. It sits over or under its object (beside it in a short window; under the claim and
its message chip for the spotlight's folder on a phone), inside the sheet, clear of a phone's tab tray, never over the
object it is for, and never over the claim of the object's own part. A pinned card with no room on the screen has the
sheet scroll to make it. Every to-do a card, an opened folder or the message names is a link that opens that to-do in
Work: its title has two lines to say which it is, and on a phone its day goes under it. A finish the page knows only
from the record of what was done (up to five weeks back) opens in Work too, as what was recorded: its day, area and
outcome, with nothing to change. A grouped card of open to-dos names their state with the app's mark. No card opens
another card. An area's name under its folder opens the folder in the panel beside the report. The card of the focused and scattered days says the rule. Escape puts away the card, then
whatever is open.

A day's card is its picture: five of its stickers in a row, each a link and each with the mark of the tool it was
closed in where that is known, the impact chips, and for a day with meetings its dot and three short facts
("5 meetings", "1 h 15 free at most", "4 switches"). It goes under its day when there is room, so the column stays in
view.

**Coming back.** The range is the saved preference, and the sheet remembers how far it was scrolled: a to-do opened
from here and closed again finds the page where it was left. Changing the range starts at the
top. "See it in Work" from an area, a work type or a state groups Work by it, opens that group and brings it into
view.

**Keyboard and screen readers.** Each picture is one tab stop (the first object the record has: a week before the
record began is no stop) and the arrow keys move between its objects; Enter pins a card and goes into it. Every object says what it stands for (its `aria-label` is the picture's words), and the card
is announced when it shows.

**Motion.** An object lifts under the pointer (transform only, the kit's duration and ease, so a fast pointer only
retargets it), gives under a press (it shrinks a little, then settles), and stays lifted on the quiet fill while its
card is pinned; with reduced motion the fill alone says pinned. The one card glides to the next object; a folder or the message fades in once, on the press that
opened it. The first time a sticker is seen it lands on the shelf as the shelf comes into view, and a level gained
tips the medal once; what was seen is kept in the page's private store (`winSeen`), so a later sitting lands only
what was done since. Nothing loops. Keyboard navigation and reduced motion skip all of it.

## The drawn sets

Beside the pup, three sets are drawn for the page (`app/sets.mjs`), on one palette of eight paper and ink pairs whose
papers also fill the ready stickers. A fourth, teams, is an edition's to bring:

- **Areas are folders**: 72 with a picture, nine rows of eight motifs, each column one pair, and the plain folder in
  the same eight pairs. An area wears the picture its record sticker (one emoji) names; else the one a whole word of
  its name names ("Billing", "Help centre"; a plural counts, a word inside another does not); else the plain folder,
  for a sticker the page cannot draw and for a name that says "the rest" (Other, Misc, General); else a stable pick
  from its name among the neutral pictures (`NEUTRAL`: ones that say nothing about a field of work, so none
  misleads). Rows of one area that carry different stickers give the open row's that changed last. The life ring is
  the Rescued badge's alone: a life ring sticker on an area becomes the help folder. The stickers each picture
  answers to are `PICTURES` in `app/sets.mjs`; `scripts/area-pictures.mjs` writes them for the set-up instructions
  (`plugins/fetch/skills/setup/references/area-pictures.md`), and a unit test keeps the two in step.
- **People are doodles**: 24 drawn faces, picked from the person's name when the record has no picture (a supplied
  picture wins, and a broken one falls back to the doodle). Each is cut by its circle, with no line round it. Nothing
  about a person is read from their name.
- **Types are icons** from the icon set (main.js, `typeIcon`); a type the page does not know keeps the tag.
- **Teams are an edition's** (decided 14 Dec 2026; the open edition brings none). A team is a name, a colour cut (a
  small full-colour drawing, made to read at 16 to 24 px) and a folder picture (one colour, drawn as the page's own:
  one of the pictures above by name, or one path the edition brings). The colour cut stands in three kinds of place
  and nowhere else: the heading of the team's group in Work by Team (and that grouping's lines in the title's card),
  the big folders at the top of Track progress, and beside an area's name at the head of its panel. A
  claim is words alone (decided 15 Dec 2026). Every other folder of an area that has a team (the shelf, the runs and
  lists, Work by Area, a to-do's properties, Search) wears the team's folder picture, in the colour the
  area's folder had: two areas of one team stay apart by colour, and a team changes no area's colour. An area with no
  team, or with a team the edition did not bring, keeps the folder it has. Beside the team's own name a cut is decoration; beside an
  area with another name it says the team to a screen reader ("Lighthouse team"). A cut is drawn in a dark line, so
  on the dark page a thin line of the page's ink goes round it; on a folder there is none, a folder's paper being
  light on both themes. To see teams on the stand-in, add `?teams` (five made-up ones, `host/teams.mjs`).

The key's **Every mark** opens one small page with each set whole: the boxes, the ready stickers, the record's areas and
every folder, the 24 doodles, the types and the tools.

## The pup

Fetch's mascot is drawn once, by hand, in two sheets: `pup/marks.html` (the head and its states, a 32 box) and
`pup/scenes.html` (the pup whole, doing something, a 96 by 72 box). Open either from disk to look. `pup/pup.mjs` takes
the parts and rules from between their markers for the build; a change to an ear there changes every pup on the page.
Its rules:

- Peek has apricot curls, caramel ears, a cream muzzle, a blue bandana and a yellow tennis ball. Dark backgrounds
  get a white rim around the navy outline. In the corner his head tilts on hover.
- It shows where a place is empty, something has happened, or Fetch spoke in an opened to-do's activity; never on a
  to-do row, a draft or the calendar. It is decoration: the words beside it say the same.
- When there is something fetched since the last look, the small mark shows the full face holding the ball
  in its mouth, awake or asleep. Once the person opens the ball, the pup peeks over the ledge again.
  The logo and corner share the same ears, curls, eyes and nose. The mouth stays behind the ledge even
  through a tilt, a rise or a glad face. The 16 px mark follows the same crop.
- **Catch** (`s-watch`, chosen on 12 Dec 2026): the big pup of every empty place, one size everywhere (no to-do open,
  nothing open, a walk done, the delivery, nothing due, the first run, a search that finds nothing). Sitting front on,
  it watches the pointer; pressed, it tosses its ball and catches it; a new ball drops into its mouth; a to-do marked
  done makes it wag, and the day's last one makes it cheer (with no big pup in view, the corner's pup is glad for a
  moment). Asleep, waiting and on a trail are other poses that hop when pressed. `app/play.mjs` moves it through
  custom properties its scene reads; reduced motion keeps the faces and drops tracking and travel. Loading and errors
  keep a still picture.
- Every moving part rests in a good still frame; that frame is what shows with reduced motion and wherever an animation
  does not run.

## Taste rules

- The accent is rare: the one most important action in a view, and the focus ring. Selected, on and current states are
  ink; a completed to-do has a green ticked box; status colours mean status, category colours mean a category, and neither is decoration.
- Ink is the default action; secondary and ghost for the rest; danger only for what destroys.
- Dense but calm, one text role per job. A heading is never smaller than the text it heads.
- Group with space first. Rows of one kind are a list with no box around each and no line between them; a box only
  around something unlike its neighbours that must read as one object. One card level per view.
- A divider only where space cannot carry the structure.
- Corners: a box one line tall (a button, a field, a nav item, a row, a bar) takes the control corner, the pill of its
  height; pills stay pills; a row inside a popup is concentric with it.
- No edge on edge: an action inside a filled bar or row is a small quiet action (text xs, 24 tall, no fill at rest),
  inset from the bar's end as far as from its top and bottom, lit one fill step above the bar's hover.
- Motion on controls confirms an action. Hover changes colour, a press moves a pixel at most, popups fade, a selection mark
  travels to the new choice. A long wait shows the button pending, never a second press.
- A few blades of grass in the spare space before Key bend when brushed with a fine pointer. They stay
  still at rest, take no space and disappear on touch and with reduced motion.
- Copy is short and specific, in sentence case: a title says what the thing is, a button says what it does.
- Every change a person makes shows a toast with Undo.

## Worst-case data

A stress pass on 7 December 2026 fed the first build made-up worst cases: a 170-character title and a two-letter one, a
title that is one unbreakable ticket path, non-Latin text and emoji, markup in a title, nine people on one to-do, forty
activity entries, twelve long links, a forty-line brief, a day of fourteen meetings (three at once, one of five
minutes, one ending at 22:30), four all-day events, 1,284 to-dos, exactly one, and none. It looked at every view at
1440 wide in light and dark, at 720 (a 1440 window zoomed to 200%), 390 and 320. The page keeps what that pass fixed:

- A long title, link label or meeting title is cut on one line with a `title` to read it whole; in the opened to-do
  it wraps. An unbreakable word breaks where it has to.
- Three or more meetings at once show their times only. A meeting block is never shorter than one line of text.
- Where faces stand together (an opened to-do's people) there are three and then "+N".
- A long list draws each band's first rows and "Show more". On Track progress a picture never draws more marks than
  it has room for: past its cap (48 folders a state, 45 calendar pages, 60 coins, 12 folders a side) one mark stands
  for 2, 5, 10 and so on, as a shelf sticker does, and a key says how many.
- Counts are formatted (`1,284`) and plurals agree (`1 to-do`).
- An empty view says so once, where the content would be, and "Done for now" only after something was done.
- Markup in data is shown as text, never run. A missing or broken picture falls back to the person's doodle; a tool with no mark
  shows its name.
- When the actions have less than 356 px, Snooze keeps its moon and accessible name. On narrow sheets the
  state keeps its sign and the count stays on one line. A walk has its own header, so the state keeps its words too.

No length limit exists anywhere: Notion takes 2,000 characters in a title and 100 in a select option, and neither the
automation nor the page cuts. On the stand-in, append `?data=worst`, `?data=many`, `?data=one`, `?data=first` or `?data=empty` to try
the invented records, and `?teams` (alone, or after `&`) for the made-up teams. The default demo owner last opened the to-dos three hours ago.
