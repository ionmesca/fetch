# Designing the page

For contributors changing what the page shows and how it behaves. How it is built: [kit.md](kit.md) and
[architecture.md](architecture.md). What it does for a person: [how-it-works.md](how-it-works.md). The words:
[GLOSSARY.md](../GLOSSARY.md).

## What the page is for

**Work** is where you choose what to do next. **Plan ahead** puts work around meetings.
**Track progress** shows what came in, what got done and what is stuck. Each has one fixed bar.
Work keeps its bar over the list, with a separate top for the open to-do. A line separates panes.
Scrolling content fades under each bar through a narrow, masked blur. The tint works on its own when the
browser cannot blur. In Plan ahead the hours fade under the pinned days, and No time yet has its own fade.

Desktop starts with an icon rail. Move to the left edge or tab into the rail to see the names over the page.
The foot button and `[` pin or unpin it. Only pinning changes the space available to the page. The page remembers
that choice. The app starts 24 px from the top and leaves 40 px for the footer. The pup switches themes, Search opens the command bar, and the current view has a filled icon.

Press **Fetched** and its time to read the record again. On a phone, the button sits at the end of Work.
The time belongs to the automation. Fetch again reads the record without starting a run.
If a page read fails in whole or in part, the button adds **Try again** until a full read succeeds.
A missed source in the automation stays on the time line. A failed save keeps its own Retry.

The page says only what it knows. A number, a time or a promise on screen comes from the record or the clock; where the
record cannot say (a run that has not happened, a list it could not read), the page says that instead.

## Work

All three bars use a small title and quiet actions. Work and its open count share a baseline.
Hover, focus or tap Work for a track of all open to-dos by area. Segment width shows the count, its colour
matches the folder, and the key names every area, including work with no area. Escape dismisses the card.
The count stays the same when the ball filters the list. An area opened from Search or Track progress
keeps its own name, folder, count and clear button.

The sliders appear with the grouping pills. Focus, Person, Area and Priority start visible. Work type and Status
are optional. In **List controls**, check a pill to show it. At least one stays on. Drag a grip, use Up and Down
on it, or press two grips in turn. Home and End move to the ends. Open with picks the starting group. Order
sorts within each group by Smart or Priority. Latest activity is optional. The page keeps these choices per
person on this device. No time yet has independent choices.

The first two groups start expanded, three for Person. A filtered list starts expanded.

**Focus** takes each open to-do once, in this order.

1. Late or due today takes every deadline through today.
2. Ready or planned today takes a prepared item or a confirmed slot today. A suggested time alone does not qualify.
3. In flight, Up next, Waiting on others and Maybe take the remainder by status.

**Person** groups by the complete set of people. Ana + Mo has one row with stacked faces on the heading,
outside both solo groups. One-off contacts get their own group. Just me means nobody else.
Every grouping adds up to the open count. Snoozed and Done in the last 7 days start folded below a divider.
The seven days include today and are independent of Track progress. Not mine stays out.

**Go through** starts a walk through the group's remaining actions in list order, including rows beyond Show more.
The heading shows the group count once. The quiet ghost button has a small play icon and the words Go through.
It disappears when there are no actions left. The walk skips work already acted on in this sitting and keeps
its index, the current to-do and the lines with Undo. Escape returns to the same group.

**Spacing** in Fetch menus and lists uses xxs (4 px) between items, one xs (8 px) inset and s (12 px)
between groups. The inset fills already give neighbouring task rows their gap. Only keyboard focus draws a ring.

A row of Work is its state's box (Maybe's dashed box holds a small question mark), the title, one sticker for what
is ready, the time mark (Late, Due today or Today), and high priority. The sticker comes from the Prepared row's kind: a
reply, nudge or email drafted, a brief for an agent, a prep sheet (To review on a review), a decision sheet. They are
line drawings in the stickers' ink on a paper rim (`pup/stickers/ready-*.svg`), small and a little askew; nothing ready,
no sticker. Smart sorts Late, Due today, Today, then the rest. Within each, planned times come first in time order,
then high priority. Priority puts the priority levels first and uses Smart to break ties. Dragging belongs in Plan ahead.

A row carries no type, area, person or tool (decided 12 Dec 2026): "On <name>" while it waits is the only name on it.
Grouped by area, type or person, the group's heading wears the area's folder, the type's icon or the person's face;
the opened to-do shows them all. With the latest activity on, a line under the title says who spoke
(their face, or the pup for Fetch) and where (the tool's mark), what was said, and how long ago.

**The pup** beside the list suggests a starting point for Focus, a topic to ask someone about for Person, today's
completions with folders for Area, the highest priority, one batch of the same work type, or what is in flight for
Status. Use neutral completion counts when authorship is unknown. The pup still plays Catch.

**Fetched** counts New, With news and Done for you since the previous look. At zero the ball button is absent.
Press it to filter Work in place. The button stays pressed with a × to clear the filter. Regroup the open rows and keep
Done for you separate. The pup shows the split, time and shortcuts to the individual lists. Press a shortcut
again to return to the whole delivery. The urgent line opens the specific to-do.

## Command bar

Open Search with ⌘K or the magnifier. **Go to** gives Work, Plan ahead and Track progress a live hint and keys
1, 2 and 3. **Next today** lists up to three remaining actions in Smart order. Walk through today starts with
that same list and continues through the rest of Today. Fetch again refreshes the page from the record.
The theme action names the other theme. Undo explains when there is nothing to undo.

Typing brings in the full index. A to-do carries its state, ready sticker and timing when available. Matching
also looks at people, area, work type and state. **Go through** beside a person opens the remaining actions
with them. Quick wins and For agents offer the same action for their parts of today's remaining work.
Areas, views and actions remain searchable. Waiting on others lives in Focus and Status. Done comes last and opens the stored card or its earlier summary.
Arrows wrap past disabled rows, Enter opens the selection and Escape dismisses the bar. The result count is announced.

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
pills and sliders for their order, visibility, opening group and sort. A to-do or meeting prep opens on the
right. When the frame has at least 1,300 px, all three panes stay visible. In less space, the list steps
aside for the detail, then the grid does too at 1,100 px and below. Closing restores the list at its position.

Plan ahead draws meetings grey and the person's focus blocks (`Meetings.Kind = Focus`: focus-time events and events they
made alone) in a calm teal under the to-dos that share their time. A focus block is never a meeting: it frees the day
for Track progress's focused days and takes suggested slots. Each day shows its planned count. The bar shows the share of 9:00 to 18:00 taken by meetings.
Hover or tap for minutes and the planned count. An unread day says Not read yet. Every earlier Done row opens,
with a read-only summary when the full to-do has left the two-week window. A day with many meetings at the
same time can grow wider, with sideways scrolling inside Plan ahead.

### Plan sheet

Press Plan or the time beside the estimate in Work, Plan ahead or a walk. One draft opens under that row
on desktop and from the foot on a phone. The arrows move through fifteen working days, five at a time.
Each day shows time free between 9:00 and 18:00 after meetings and other confirmed plans, counting overlaps once.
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

- **A bar on top:** its state as words with its box (the menu that sets it, Not mine, Open in Notion), where it is in
  the list beside it (`4 / 49`), up and down (also J and K), and Close. In Plan ahead the state scrolls with the title. Plan sits beside the estimate and offers the same
  fifteen working days as the grid. Previous and Next follow the order of the list or grid that opened the to-do.
- **The title, then its properties:** area (its folder), type (its icon), the people on it (stacked faces beside their names), estimate,
  high priority; the plan opens the [plan sheet](#plan-sheet). The due day turns red only when late.
- **Where it stands, said once:** snoozed until when; waiting on whom since when (with They replied), in the waiting
  amber, the same colour as the waiting box everywhere; back for a reason.
- **Latest activity:** who said what (their face: their picture, else their doodle; the person's own words as
  You; the automation's as Fetch with the pup), where (the tool's mark and the way there), and when. It shows the ask
  that started it and the latest word; Earlier activity opens everything between them, in place and in order.
- **Decided** and **Still open** show the record's own words when supplied.
- **What is ready** has its own copy button. Replies and nudges begin with a kit sticker sentence
  (`k-sentence`) naming the recipient and destination. Messages offer Copy reply, Copy nudge or Copy email,
  then Mark sent. A brief offers Copy brief and Mark started. Prep for a meeting, review or reading offers Copy prep.
  Meeting prep names the meeting, time and link. A decision sheet offers Copy decision. Copy always takes the whole text, links and all. A long one folds to its first lines, Read full
  draft opening it. An agent's session shows instead or above, as the record has it (running, started by you, needs
  you, finished with its result, failed in red), with Open session. With nothing ready: Is this yours? on a maybe, else
  the next step.
- **How it ended**, on a closed one: what was done and when (or done on your own), or not mine. A done to-do opens from
  its row like any other, and offers Put back.
- **Related work & links:** its parts, the tickets and pull requests it waits on (each with its state), earlier
  sessions, and its links, each a row with its tool's mark.
- **A bar at its foot:** Snooze (Wake now on a snoozed one), Start in agent with the Claude mark (copies the to-do for an
  agent when no brief is ready, then Mark started), and Mark done at its end; on a maybe, Not mine and It's mine; on a
  closed one, Put back.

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
| 7 | Ten minutes, low energy | Search for Quick wins to go through today's messages, decisions and work of 20 minutes or less | Built |
| 8 | Two free hours | Search for For agents to go through longer work with a prepared handoff | Built |
| 9 | A one-to-one in ten minutes | Choose Person to see what is open with someone, or use the meeting's count in Plan ahead | Built |
| 10 | Back after two working days or more | A catch-up walk before the day's: what the agent marked done (to confirm), drafts older than their source (made again first), maybes | Designed |
| 11 | Nothing prepared | Focus suggests where to start from the remaining open work | Built |
| 12 | The person disagrees with the agent | Every value the agent set is editable and shows its reason. The record keeps who set it; the agent never overwrites the person's value | Built through person locks ([adr/0006](adr/0006-person-locks-decide-owner-against-automation.md)); reasons shown in part |
| 13 | A write fails | The page reads what Notion holds, shows it, says the change is not finished and offers Retry ([adr/0010](adr/0010-the-page-saves-by-reading-first.md)) | Built (replaced the first design, which showed both values) |

## The phone

The floating **tab tray** shows the open view’s icon and name together on the ink pill. The other two
show icons and keep their names for screen readers. Work’s yellow badge centres the full fetched count
beside its name when open. On the icon it has a white ring in both themes. It matches the ball in Work
across New, With news and Done for you. Opening the ball clears the badge and its spoken count.
The filter keeps its count while you go through the delivery.
Search floats in a separate circle beside the tray, the same height and material. Left and Right move between tabs, Home and End go to the ends.
The pill slides on a tap. Keyboard navigation and reduced motion switch instantly.

Rows, hours, charts, walk cards and search results scroll under the tray, softening into the page colour.
The last item scrolls clear of the tray and the home bar. Walk actions sit above the tray. A to-do sheet covers it.

- **Work** puts the larger pup face, title, count, ball and sliders on one line. Tap the pup for the summary, the title
  for area counts, or Search beside the tray for the theme switch. The pills scroll sideways. A to-do opens in a sheet that pulls down to close.
  **Go through** opens a sheet with the group, position and arrows above the swipeable cards and actions at the foot.
- **Track progress** scrolls under a fixed row with the title, range and dates.
  On the move it keeps short: the first two sections show whole,
  and each later one is its question and its answer, the question a fold that opens the rest in place; a link in the
  sentence on top opens its section and goes to it. The done list starts at five rows and the stuck list at five, each
  with Show more. The charts over days take the whole width on the shelf's day columns, their keys in a row over them;
  the pile's line says its numbers at both ends, so its ticks give way. A chart's mark that only says its numbers in a
  tooltip says them when tapped.
- **Plan ahead** is one day at a time (decided 12 Dec 2026). Press the date between the arrows to choose a week or day.
  The date follows a swipe. Today returns to the grid from another day or No time yet. Under it, the day's line: the meeting bar, how many to-dos are planned, and Keep N for that day's suggestions in one press. Then the day
  itself, the whole width beside hours that stay put: a row of days that swipes sideways and comes to rest on one,
  opening an hour before now. No time yet is a list behind its toggle in the header ("No time yet 12", inked while
  pressed), never over the days. Planning is by tap, not drag: a to-do from the day or from No time yet opens as the
  sheet Work uses. Tap its plan to open the [plan sheet](#plan-sheet). Nothing drags or stretches on a phone. A meeting or focus block says its time and whole name when tapped. An earlier week is one list, each day's heading (what was done that day)
  over its rows.

Only a list, a card, the day's hours or Track progress scrolls; the page itself never does, so nothing pulls or bounces behind it. A
field's text is the size a phone does not zoom in on, and every pressable has its own pressed state, since a finger
gets no hover (a hover answers only a pointer that can hover and is fine). What is still open on a real phone is in [OPEN.md](OPEN.md).

Check the phone whenever a change touches Work, Plan ahead, Track progress or a walk: `node checks/phone-shots.mjs` (and
`--dark`), then `node checks/phone-board.mjs` for a contact sheet in `shots/phone/`. `pnpm check` clicks through the
phone at 390 and 320 px wide.

## Track progress

The card scrolls inside the same frame as the other views. The range picker shows dates beside a miniature calendar for each choice.
Each calendar has five rows, Monday to Sunday. Filled squares run from the first day of the range to
today’s dot. This week starts on Monday and 5 weeks includes the four preceding weeks. The completion list groups by Area or Work type, newest first in each group. The question mark beside What mattered? explains the three estimates with the same weights as the chart.
A sentence on top says the range in four facts, each a link to its part. Then the parts, full width, each opening
the same way (its question, the answer in a sentence, the picture, the list): What got done?, What mattered?, Is the
pile shrinking?, What is stuck?, Where did the work go?, and three signals. Every picture has a label column and the
chart beside it, so the charts share one left edge, and the ones that run over the range share one day column each.
Days before the record began are hatched, never zeros.
On the first day the initial to-dos form the starting pile. The shelf and What mattered appear with the first
finished to-do. Comparisons start the next day.

- **What got done?** Every done to-do is a sticker on a shelf, stacked on the day it was done: its area's folder, a
  paw with no area. The shelf's rule is `shelfFit` in `app/signals.mjs`: a sticker is 44 px, smaller as the
  tallest day fills to twelve rows, never under 28 and never bigger for one more done; past that two stand abreast, then
  one sticker stands for 2, 5, 10, 20 or 50, and a key under the level says so. The level is a plaque on the shelf's
  ledge with its medal stuck over the top edge; the badges are cards with their sticker bigger than the card. Medals
  and badges are drawings from `pup/stickers/` in the pup's hand.
- **What mattered?** Done work weighted by impact (`Impact` on To-dos, which the automation sets by what changed for others: high 3, medium 2, low 1, none rated as medium), and under each working day since the record began that it holds meetings for, a dot:
  green when the day was focused (a free stretch of two hours or more, at most two switches between areas), an amber
  ring when it was scattered.
- A press fades in place (150 ms, instant from the keyboard). On an empty shelf the pup peeks once
  a sitting. The first look lands the stickers and, on a level of Bronze or more, pops the medal; what was seen is kept
  in the page's private store (`winSeen`), so a later sitting lands only what was done since. A filter finishes the landing
  immediately. Keyboard navigation and reduced motion skip the landing and the peek.

## The drawn sets

Beside the pup, three sets are drawn for the page (`app/sets.mjs`), on one palette of eight paper and ink pairs whose
papers also fill the ready stickers:

- **Areas are folders**: 64 of them, eight rows of eight motifs, each column one pair. An area wears the folder its
  record sticker (one emoji) names, else a motif its name mentions, else a stable pick from its name. The life ring is
  the Rescued badge's alone: a life ring sticker on an area becomes the help folder.
- **People are doodles**: 24 drawn faces, picked from the person's name when the record has no picture (a supplied
  picture wins, and a broken one falls back to the doodle). Each is cut by its circle, with no line round it. Nothing
  about a person is read from their name.
- **Types are icons** from the icon set (main.js, `typeIcon`); a type the page does not know keeps the tag.

The key's **Every mark** opens one small page with each set whole: the boxes, the ready stickers, the record's areas and
all 64 folders, the 24 doodles, the types and the tools.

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
- A long list draws each band's first rows and "Show more". On Track progress a list stops at 16 rows, and past
  sixteen open to-dos of one age a mark stands for several, as a shelf sticker does; the key says how many.
- Counts are formatted (`1,284`) and plurals agree (`1 to-do`).
- An empty view says so once, where the content would be, and "Done for now" only after something was done.
- Markup in data is shown as text, never run. A missing or broken picture falls back to the person's doodle; a tool with no mark
  shows its name.
- When the actions have less than 356 px, Snooze keeps its moon and accessible name. On narrow sheets the
  state keeps its sign and the count stays on one line.

No length limit exists anywhere: Notion takes 2,000 characters in a title and 100 in a select option, and neither the
automation nor the page cuts. On the stand-in, append `?data=worst`, `?data=many`, `?data=one`, `?data=first` or `?data=empty` to try
the invented records. The default demo owner last opened the to-dos three hours ago.
