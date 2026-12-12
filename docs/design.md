# Designing the page

For contributors changing what the page shows and how it behaves. How it is built: [kit.md](kit.md) and
[architecture.md](architecture.md). What it does for a person: [how-it-works.md](how-it-works.md). The words:
[GLOSSARY.md](../GLOSSARY.md).

## What the page is for

Three jobs: plan my day; start my work, and the agents' work, easily; see how the work is progressing. Three views
follow them, behind a side navigation that folds to its icons: **All work** (every open to-do, grouped), **Calendar**
(the week's meetings and slots) and **Track progress** (what came in and what got done). The day itself is a sentence at
the head of All work and Calendar, and a **walk** takes its to-dos one at a time.

The frame is quiet: the pup alone in the corner (it is the light and dark switch), search as a field under it (⌘K), the
three views, and at the side's foot the button that folds it (or `[`). Folded, each icon names itself in a tooltip. The
open view's icon is filled; every other icon is drawn in line, a little heavier than the icon set's Regular.

The page says only what it knows. A number, a time or a promise on screen comes from the record or the clock; where the
record cannot say (a run that has not happened, a list it could not read), the page says that instead.

## The day's sentence, and the walk

All work and Calendar open under one sentence, led by the date: what is on today, each part a sticker with its count
(quick wins, for agents, to do, waiting on others). When a meeting starts within 15 minutes and something is open with
that person, the sentence names them too (`momentOf` in `app/days.mjs`). A sticker starts a walk through its part.

A walk shows one to-do in focus, the walk's list beside it, and what was acted on folded to lines with Undo. Any sticker,
band, area, day or person can become one, and All work's Walk through walks every open to-do. Esc leaves it for where
it began.

## All work and Calendar

A row of All work is its state's box (Maybe's dashed box holds a small question mark), the title, one sticker for what
is ready, the time mark (Late, Due today or Today), and high priority. The sticker comes from the Prepared row's kind: a
reply, nudge or email drafted, a brief for an agent, a prep sheet (To review on a review), a decision sheet. They are
line drawings in the stickers' ink on a paper rim (`pup/stickers/ready-*.svg`), small and a little askew; nothing ready,
no sticker. Inside a band the order is the day's: Late, Due today, Today, then the rest; inside each, what has a time in
Calendar by that time, then high priority. There is no dragging in All work; a to-do is ordered by hand by placing it
in Calendar. The bar beside the title sums the open work by state. Done lists, here and in Track progress, put the
newest first, by the instant each was done.

A row carries no type, area, person or tool (decided 12 Dec 2026): "On <name>" while it waits is the only name on it.
Grouped by area, type or person, the group's heading wears the area's folder, the type's icon or the person's face;
the opened to-do shows them all. With the latest activity on (the pulse button), a line under the title says who spoke
(their face, or the pup for Fetch) and where (the tool's mark), what was said, and how long ago.

**What was fetched.** While nothing is open, the side beside the list is the big pup (Catch, below). With something
fetched, it holds the ball, and under it stand the count ("15 fetched"), three chips (new, with news, done for you)
that each show that kind alone in the list (pressed again, the list is as it was; each chip's tooltip shows the tools
that kind came from), and one Urgent line, the automation's own urgent mark, that opens its to-do. Nothing else: no
sentence, no tool counts. The ball's chip beside the title shows every kind at once. Without anything fetched the side
says where the day stands: No to-do open, Done for today, or Nothing due today (the pup asleep), with the next meeting.

Calendar draws meetings grey and the person's focus blocks (`Meetings.Kind = Focus`: focus-time events and events they
made alone) in a calm teal under the to-dos that share their time. A focus block is never a meeting: it frees the day
for Track progress's focused days and takes suggested slots. Each day's head says how much of 9:00 to 18:00 is free of meetings; today's counts from now, and says
nothing once the day is over. Above 960 px, No time yet stays beside the grid. A to-do planned on a day with no free
stretch left takes the day's start, or on today the next quarter hour, never a time already past. A day with many meetings at the
same time can grow wider, with sideways scrolling inside Calendar.

## A to-do, opened

A to-do opens beside All work or Calendar (on a phone, as a sheet from the foot), and a walk shows the same card. It
reads top to bottom as the story so far (the Briefing, chosen on 12 Dec 2026 from the second round of designs):

- **A bar on top:** its state as words with its box (the menu that sets it, Not mine, Open in Notion), where it is in
  the list beside it (`4 / 49`), up and down (also J and K), and Close.
- **The title, then its properties:** area (its folder), type (its icon), the people on it (their faces), estimate,
  high priority; while it is open, its plan as three quiet
  choices (day, start, length) and its due day, red only when late.
- **Where it stands, said once:** snoozed until when; waiting on whom since when (with They replied), in the waiting
  amber, the same colour as the waiting box everywhere; back for a reason.
- **Latest activity:** who said what (their face: their picture, else their doodle; the person's own words as
  You; the automation's as Fetch with the pup), where (the tool's mark and the way there), and when. It shows the ask
  that started it and the latest word; Earlier activity opens everything between them, in place and in order.
- **What is ready**, by its kind, under the same ready sticker as its row, each with its own label and copy button: Reply, Nudge and Email (Copy reply, Copy
  nudge, Copy email, then Mark sent), a Brief for an agent (Copy brief, then Mark started), a Prep for a meeting, a
  review or a reading (Copy prep; a meeting's prep names the meeting, its time and the way to it), and a Decision sheet
  (Copy decision). Copy always takes the whole text, links and all. A long one folds to its first lines, Read full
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
| 7 | Ten minutes, low energy | The Quick wins sticker: messages, decisions, anything of 20 minutes or less | Built |
| 8 | Two free hours | The For agents sticker first, so they run meanwhile; then the deep to-do | Built |
| 9 | A one-to-one in ten minutes | The sentence names that person; their sticker walks what is open between you. After the meeting, offer to note outcomes | Built, without the after |
| 10 | Back after two working days or more | A catch-up walk before the day's: what the agent marked done (to confirm), drafts older than their source (made again first), maybes | Designed |
| 11 | Nothing prepared, or all done | What is still moving, the next meeting, a walk of Not started | Built |
| 12 | The person disagrees with the agent | Every value the agent set is editable and shows its reason. The record keeps who set it; the agent never overwrites the person's value | Built through person locks ([adr/0006](adr/0006-person-locks-decide-owner-against-automation.md)); reasons shown in part |
| 13 | A write fails | The page reads what Notion holds, shows it, says the change is not finished and offers Retry ([adr/0010](adr/0010-the-page-saves-by-reading-first.md)) | Built (replaced the first design, which showed both values) |

## The phone

A phone is its own layout, not a narrow desktop: the pup and search on top, the view between, and under the thumb the
three views as tabs (All work, Calendar, Track progress), each its icon over its name, the current one filled. The tabs
step aside while a walk is under way, since its own bar is under the thumb then (decided 12 Dec 2026, reopening the
7 Dec call that the phone was All work alone). Search goes to every view, and the Done band offers See progress.

- **All work** is one list, with "Walk through N" (today's) as a small accent at the end of its header. A walk's
  to-dos are cards to swipe; a to-do opens as a sheet that pulls down to close. Grouping and the day's sentence wait
  for a wider screen.
- **Track progress** is one page that scrolls under its header: the title and Copy summary, then the range switch
  across the width (the dates give way under 360 px). On the move it keeps short: the first two sections show whole,
  and each later one is its question and its answer, the question a fold that opens the rest in place; a link in the
  sentence on top opens its section and goes to it. The done list starts at five rows and the stuck list at five, each
  with Show more. The charts over days take the whole width on the shelf's day columns, their keys in a row over them;
  the pile's line says its numbers at both ends, so its ticks give way. A chart's mark that only says its numbers in a
  tooltip says them when tapped.
- **Calendar** is one day at a time (decided 12 Dec 2026). A strip of the week's days sits under the title, between
  arrows to the weeks before and after; the day in view is inked (today says Today), and a press brings another. Under it, the day's line: how
  much of it is free, how many to-dos are planned, and Keep N for that day's suggestions in one press. Then the day
  itself, the whole width beside hours that stay put: a row of days that swipes sideways and comes to rest on one,
  opening an hour before now. No time yet is a list behind its toggle in the header ("No time yet 12", inked while
  pressed), never over the days. Planning is by tap, not drag: a to-do from the day or from No time yet opens as the
  sheet All work uses, and its day, start and length are three choices there; a suggested time offers Keep beside
  them. Nothing drags or stretches on a phone. A meeting or focus block says its time and whole name when tapped. The
  day's sentence waits for a wider screen. An earlier week is one list, each day's heading (what was done that day)
  over its rows.

Only a list, a card, the day's hours or Track progress scrolls; the page itself never does, so nothing pulls or bounces behind it. A
field's text is the size a phone does not zoom in on, and every pressable has its own pressed state, since a finger
gets no hover (a hover answers only a pointer that can hover and is fine). What is still open on a real phone is in [OPEN.md](OPEN.md).

Check the phone whenever a change touches All work, Calendar, Track progress or a walk: `node checks/phone-shots.mjs` (and
`--dark`), then `node checks/phone-board.mjs` for a contact sheet in `shots/phone/`. `pnpm check` clicks through the
phone at 390 and 320 px wide.

## Track progress

One long page that scrolls under its header: the title and its range, the range switch, and Copy summary at the far
right. A sentence on top says the range in four facts, each a link to its part. Then the parts, full width, each opening
the same way (its question, the answer in a sentence, the picture, the list): What got done?, What mattered?, Is the
pile shrinking?, What is stuck?, Where did the work go?, and three signals. Every picture has a label column and the
chart beside it, so the charts share one left edge, and the ones that run over the range share one day column each.
Days before the record began are hatched, never zeros. Copy summary counts the same focused days as What mattered.
On the first day the initial to-dos form the starting pile. The shelf and What mattered appear with the first
finished to-do. Comparisons start the next day.

- **What got done?** Every done to-do is a sticker on a shelf, stacked on the day it was done: its area's folder, a
  paw with no area. The shelf's rule is `shelfFit` in `app/signals.mjs`: a sticker is 44 px, smaller as the
  tallest day fills to twelve rows, never under 28 and never bigger for one more done; past that two stand abreast, then
  one sticker stands for 2, 5, 10, 20 or 50, and a key under the level says so. The level is a plaque on the shelf's
  ledge with its medal stuck over the top edge; the badges are cards with their sticker bigger than the card. Medals
  and badges are drawings from `pup/stickers/` in the pup's hand.
- **What mattered?** Done work weighted by impact (`Impact` on To-dos, which the automation sets by the person's own
  rules: high 3, medium 2, low 1, none rated as medium), and under each working day since the record began that it holds meetings for, a dot:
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
  get a white rim around the navy outline. In the corner his head rises above a fixed ledge and tilts on hover.
- It shows where a place is empty, something has happened, or Fetch spoke in an opened to-do's activity; never on a
  to-do row, a draft or the calendar. It is decoration: the words beside it say the same.
- It brings what was fetched: with something new since the person last looked, it holds a ball.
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
  ink; a ticked box is green; status colours mean status, category colours mean a category, and neither is decoration.
- Ink is the default action; secondary and ghost for the rest; danger only for what destroys.
- Dense but calm, one text role per job. A heading is never smaller than the text it heads.
- Group with space first. Rows of one kind are a list with no box around each and no line between them; a box only
  around something unlike its neighbours that must read as one object. One card level per view.
- A divider only where space cannot carry the structure.
- Corners: a box one line tall (a button, a field, a nav item, a row, a bar) takes the control corner, the pill of its
  height; pills stay pills; a row inside a popup is concentric with it.
- No edge on edge: an action inside a filled bar or row is a small quiet action (text xs, 24 tall, no fill at rest),
  inset from the bar's end as far as from its top and bottom, lit one fill step above the bar's hover.
- Motion confirms, never decorates: hover changes colour, a press moves a pixel at most, popups fade, a selection mark
  travels to the new choice. A long wait shows the button pending, never a second press.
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
