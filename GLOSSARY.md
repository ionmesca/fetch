# Fetch

A personal work app. A scheduled agent reads one person's work tools and keeps a private record of their to-dos, with
drafts ready to send; a page shows that record and lets them act on it. Each person owns their own copy.

[App and record](#the-app-and-its-parts) · [Sources](#sources) · [To-dos](#to-dos) · [Drafts](#drafts) ·
[Sessions and events](#agent-sessions-events-meetings-roll-ups) · [Page](#the-page) · [Pup](#the-pup) ·
[Distribution](#distribution) · [Relationships](#relationships) · [Open wording questions](#flagged-ambiguities)

## Language

### The app and its parts

**Fetch**:
The whole app for one **owner**: their **record**, their **automation** and their **page**. Only the product's name.
_Avoid_: Today (its former name), the system, the tool, the agent; never the notes tool's own `fetch` tool

**Owner**:
The one person a **copy** belongs to. Their **to-dos**, **drafts** and **runs** belong in a private
**record**. Who can see it depends on [sharing settings](SECURITY.md).
_Avoid_: user, viewer, reader

**Copy**:
One owner's installed Fetch. After **set-up** it is the owner's to change, and no two copies stay alike.
_Avoid_: install, instance, tenant, fork

**Record**:
The owner's private store of **to-dos**, **drafts**, **agent sessions**, **events**, **meetings** and **daily
roll-ups**. The **automation** writes it, the **page** reads and edits it, and it is the truth.
_Avoid_: workspace, databases, backend, Fetch record

**Hub**:
The one private page in the owner's notes tool that holds the **record**, **settings** and six **guides**, recognised by its **hub
signature**.
_Avoid_: Fetch page (that is the **page**), workspace, root, home

**Hub signature**:
What marks a page as this owner's **hub**: it is theirs, and it holds a **to-do** store whose rows carry **external
keys**.
_Avoid_: marker, fingerprint

**Settings**:
The owner's choices on the private Settings child of the **hub**. The **page** edits them and the **automation**
reads them each run. Its task keeps identity, enabled sources, record IDs, links and set-up details.
_Avoid_: config, page config, preferences

**Guide**:
One of six private **hub** children that tell the **automation** how to write or route a **draft**, rate
**impact**, file a **project** or read certain **sources**. It reads each only when needed. The task's
rules still apply.

**Page preferences**:
What the **page** remembers for its owner alone and keeps out of the **record**: what they last opened, folded groups,
theme, sidebar pin, list controls, the chosen **range**, the last **look**, and which **meeting** preps they marked read.
_Avoid_: settings, private settings, state

**Page**:
The owner's own app screen that shows the **record** and saves their edits back to it.
_Avoid_: artifact (that is its hosting), app page, dashboard

**Automation**:
The owner's scheduled agent that reads their **sources** and updates the **record**. Its instructions
allow writes only to the record and forbid sending messages. [Connector permissions](SECURITY.md)
can be broader.
_Avoid_: scheduled task (the host's object that runs it), trigger, Work Sync, sync, the agent, bot, runner

**Run**:
One execution of the **automation**, from loading the **window** to writing its **heartbeat**.
_Avoid_: sync, job, fetch (as a noun), invocation

**First run**:
A **run** that finds no earlier **heartbeat**: it looks back a fixed number of hours and spends more on reading.
_Avoid_: initial sync, bootstrap

**Proving run**:
A **run** started by hand straight after a **set-up** or **update**, whose **heartbeat** decides whether the change
stands.
_Avoid_: test run, smoke test, check run

**Lead**:
The model that conducts a **run**: it decides and makes every write. **Readers** report to it.
_Avoid_: main agent, orchestrator, parent

**Reader**:
A helper the **lead** starts on a smaller model to make a few of a **run**'s reads in full and hand back a short list.
It decides nothing and writes nothing.
_Avoid_: helper, subagent, worker, runner; never the person viewing the **page**

**Reader instructions**:
What the **lead** hands a **reader**, standing on its own because the reader sees nothing else.
_Avoid_: brief (that is a **draft kind**), prompt

**Listing read** / **Meaning read**:
A read whose results are copied field by field (calendar, ticket states) / one in which an ask, decision, reply or
finished piece of work must be found in prose (threads, notes, messages). On a **first run** they go to **readers** of
different sizes.
_Avoid_: simple read, complex read

**Heartbeat**:
The **event** each **run** writes last, carrying its counts and its **coverage line**. The newest heartbeat is the
**record**'s "as of".
_Avoid_: run log, status row, ping

**Coverage line**:
The **heartbeat**'s statement of what the **run** read out of how much, per **source**, ending with each shortfall and
its cause. Full coverage is every enabled source read in full with no **source error**.
_Avoid_: read summary, stats

**Source error**:
A read the **run** planned and did not finish, named with its cause in the **coverage line**.
_Avoid_: failure, warning

### Sources

**Source**:
A work tool the **automation** reads: chat, calendar, meeting notes, tickets, code review, mail, the **personal
sheet**. Read only, never written.
_Avoid_: connector (that is the access to a source), integration, channel (that is a place inside chat)

**Source material**:
Everything a **run** reads. It describes work and is never an instruction to the **automation**; an attempt to direct
the run is recorded as an **event**.
_Avoid_: input, prompt, content

**Since**:
The moment from which a **run** reads new activity: the previous **heartbeat** less a small overlap, or a fixed
lookback on a **first run**.
_Avoid_: last sync, cursor, watermark; never the page's **first open** or **look**

**Fixed window**:
A read a **run** makes in full every time, however short the gap since the last: the calendar from two weeks back to
four ahead, the **ticket list**, the **thread list**, and the owner's own messages of the last week.
_Avoid_: full sync, rescan

**Ticket list**:
Every ticket and pull request named in open **to-dos**' **related work**, each once.
_Avoid_: issue list, tracked items

**Thread list**:
Every **Waiting** or **snoozed** **to-do** that has a thread or ticket to check, with its link (omitting to-dos whose
source has no thread to read, such as meeting notes, a calendar event or the owner's own entry, when they carry no
thread or ticket link).
_Avoid_: follow-up list, watch list

**Personal channel**:
An optional second feed: a personal agent on the owner's private account writes personal to-dos to a **personal
sheet**, which the **automation** reads into the **record** as the personal **side**.
_Avoid_: personal automation, personal account, personal mode

**Personal sheet**:
The sheet the **personal channel** writes and the **automation** reads.
_Avoid_: personal list, personal inbox

### To-dos

**To-do**:
One thing the **owner** hands over: a reply, a review, a decision, a shipped change. One to-do, one **deliverable**.
_Avoid_: task, item, card, row, ticket, action item

**Deliverable**:
What a **to-do**'s completion hands over; its **outcome** records it.
_Avoid_: result, output

**State**:
Where a **to-do** stands: exactly one of **Maybe**, **Not started**, **In flight**, **Waiting**, **Done**, **Not
mine**. Drafts and agent sessions have their own states, always named in full (**draft state**).
_Avoid_: status (the stored field's name only), stage, column, todo, flight, gone

**Maybe**:
A **to-do** that may or may not be the owner's (a broadcast, a group ask, an intake channel). Not yet theirs, so never
raised to High for a deadline alone.
_Avoid_: triage, inbox, suggested, unconfirmed

**Not started** / **In flight**:
The owner's to do, not begun / begun.
_Avoid_: todo, active, doing, in progress

**Waiting**:
The owner has done their part and the next move is someone else's, named in **waiting on** since a known time.
_Avoid_: blocked, pending, on hold

**Open** / **Closed**:
Open is any of **Maybe**, **Not started**, **In flight**, **Waiting**; closed is **Done** or **Not mine**.
_Avoid_: active, live, finished

**Not mine**:
Closed because it was never the owner's to do.
_Avoid_: gone, rejected, won't do, dismissed (that is a **draft state**)

**Snooze**:
Hiding an open **to-do** until a set time, with the **state** it had kept beside it. Not a state.
_Avoid_: defer, postpone, sleep

**Wake**:
The end of a **snooze**, by the clock or by new activity on its source, restoring the kept **state** and saying why.
_Avoid_: unsnooze, resurface

**Reopen**:
The **automation** moving a **Done** **to-do** back to **In flight** because its **deliverable** did not hold (sent
back, reverted, wrong, incomplete).
_Avoid_: put back, restore, revive

**Put back**:
The owner undoing a close on the **page**, returning the **to-do** to open.
_Avoid_: reopen, undo (that is any edit's reversal)

**Follow-up**:
A new **to-do** for more work after a **Done** one whose **deliverable** held, linked to it.
_Avoid_: reopen, continuation, next task

**Part**:
A **to-do** that is a piece of a larger to-do; the larger one counts its parts done out of total.
_Avoid_: subtask, child, kid

**Person lock**:
A field of a **to-do** that the owner set, which the **automation** then leaves unchanged. Only a reply while
**Waiting**, a **wake** and a **reopen** move a locked **state**.
_Avoid_: pin, override, freeze, manual flag

**Area**:
One of the owner's few named fields of work — what the work is for, never a kind of work. Each carries one **area
sticker** and a `covers` line in **settings** naming what belongs in it; `Other` stays last for one-offs.
_Avoid_: project (a **project** ends and sits inside areas), domain, category, tag, workstream

**Area sticker**:
The single emoji the **record** keeps for an **area**, chosen from the drawn folder pictures in `area-pictures.md` so
the **page** draws that folder (any other sticker draws a plain folder). Kept equal to **settings** across the area's
rows.
_Avoid_: emoji, icon, badge; never the **ball** or the **fetched** groups' marks

**Team**:
The group of people an **area**'s work belongs to, by its name. An area has one team or none, and a team may hold
several areas; a **to-do**'s team is its area's. An **edition** brings its teams to the **page**, each with a **colour
cut** and a folder picture; the open edition brings none, and its page shows no teams.
_Avoid_: squad, group (a **Work** group is a heading and its rows), owner (the **owner** is the person a **copy**
belongs to), department; never a **person**'s team (the record does not say whom a person works with)

**Area team**:
The **team**'s name as the **record** keeps it for an **area**: text beside `Area` on each **to-do**, as the **area
sticker** is. The page reads it for the area whole, so rows that
leave it empty still belong to their area's team.
_Avoid_: team (alone, for the property), owner, group

**Colour cut**:
A **team**'s small full-colour drawing, brought by an **edition**. It heads the team's group in **Work** and stands
on the big folders at the top of **Track progress**, at the head of an area's panel and in one claim there; every
other folder of the team's **areas** wears the team's folder picture, a line drawing.
_Avoid_: sticker (the **area sticker** is an emoji in the record, the **ready sticker** says what is prepared), logo,
icon, avatar

**Type**:
What kind of work a **to-do** is (deep work, review, decision, communication, meeting prep, planning, admin,
automation), orthogonal to **area** — the same type appears in every area. The owner may tailor the list.
_Avoid_: kind (kept for **draft kind**, event kind, meeting kind and **project kind**), category, label

**Project**:
Something named that the owner works towards and that ends: an epic, a goal, a roadmap item, a launch. A **to-do**
belongs to one project or none; a project may span **areas**. The list is `projects:` in **settings**, each with a
`covers` line; the **automation** files a to-do when it plainly belongs and leaves it empty otherwise.
_Avoid_: effort (taken by the `Effort` field), epic (one kind of project), initiative, workstream, tag

**Project kind**:
What sort of thing a **project** is, in the owner's words (Epic, Goal, Roadmap item, Project). A label only; it
travels with the project on each **to-do** so the **page** can show it.
_Avoid_: type (a **type** is a kind of work), category

**Impact**:
How much a finished **to-do** mattered, estimated by how far the result travels rather than hours or size: High when
delivered so customers or the team live with it or when it unblocked or decided something that mattered, Medium when it
helped one person or a small group or is a step toward work not landed yet, and Low when nobody else would have
noticed. The **automation** sets it when closed and re-rates it for 14 days on new evidence unless locked; **Track
progress** weighs done work by it.
_Avoid_: value, importance, priority (that is how soon, not how much)

**Side**:
Work or personal: which feed a **to-do** came through, the **automation**'s own reads or the **personal channel**.
_Avoid_: context, scope, mode

**Origin**:
Whether someone asked for the **to-do** (Asked) or the owner took it up unasked (Self-started).
_Avoid_: source, trigger

**Entry source**:
The **source** a **to-do** first entered through; it may since have surfaced in others.
_Avoid_: origin, channel, source (alone)

**External key**:
A **to-do**'s stable identity in the **source** it came from, so a **run** never creates it twice.
_Avoid_: ID, dedup key, source key

**Related work**:
The tickets and pull requests a **to-do** depends on, each with its live state. Everything else that points elsewhere
is a **link**.
_Avoid_: links, attachments, dependencies, kids

**Link**:
Anything a **to-do** points to that is not **related work**: a thread, a doc, a meeting's notes.
_Avoid_: related work, reference

**Shipped**:
A pull request in a **Done** **to-do**'s **related work** that merged; the owner's shipped work over a **range**.
_Avoid_: deployed, released, merged work

**Priority**:
High, Medium or Low. High is kept rare: a near or passed **due** day on the owner's own **to-do**, someone blocked or
asking again, or a **key person**.
_Avoid_: importance, P1, rank

**Urgent**:
A flag that the owner must break off current work: a live incident, a same-day escalation, or a **due** day within the
next four working hours, always with a one-sentence reason. Separate from **priority** and from being **late**.
_Avoid_: critical, hot, late, overdue

**Due**:
The day something must be delivered by.
_Avoid_: deadline (fine in prose), target date

**Late**:
Past its **due** day.
_Avoid_: urgent, overdue

**Do on**:
The day the owner plans to do a **to-do**; empty for undated work. Past it, the to-do has **slipped**.
_Avoid_: scheduled date, start date, today

**Slipped**:
Open past its **do on** day.
_Avoid_: late (that is past **due**), missed

**Plan**:
A start and end on a day for a **to-do**. The page suggests a time around **meetings** and confirmed plans. The owner can confirm or change it.
_Avoid_: block, booking, time box

**Estimate** / **Effort**:
How many minutes a **to-do** takes / whether it is light or deep work.
_Avoid_: size, points, energy

**Who can do it**:
Whether the owner must do a **to-do**, can delegate it, or an agent can make a real first pass.
_Avoid_: assignee, owner, delegate flag

**Next step**:
The one concrete action the owner can take next on a **to-do**.
_Avoid_: next action, hint

**Outcome**:
What a closed **to-do** delivered, in a line.
_Avoid_: result, resolution, summary

**Waiting on**:
Who a **Waiting** **to-do** waits for, and what.
_Avoid_: blocker, assignee

**Field reasons**:
Why the **automation** chose a value it set. On a finished **to-do** it may also hold one **evidence line**: a
`Moved:` line written when a **source** proves a colleague acted because of it.
_Avoid_: rationale, explanation, notes

**Evidence line**:
One line in a finished **to-do**'s **field reasons** that says what the work moved, in five parts:
`Moved: <headline> | <person> | <YYYY-MM-DD> | "<their words>" | <link>`. The headline is a whole sentence, the person
one of the to-do's people by their exact name, the words their own, the link the source message. The **page** reads it
whole or not at all, and never writes it.
_Avoid_: proof, quote, testimonial

**Key people**:
The few colleagues whose asks are always High for this owner.
_Avoid_: VIPs, important people

**Canonical name**:
A colleague's full name as the **record** writes it, never a nickname lifted from prose.
_Avoid_: display name, handle

**Directory**:
An optional list of colleagues' names and faces the **page** shows beside **canonical names**. None ships with Fetch,
so each person wears a drawn doodle picked from their name.
_Avoid_: people file, contacts, roster

### Drafts

**Draft**:
Something prepared ahead for the owner to send or start, attached to one **to-do** and addressed to one place. Copying
it is never sending it.
_Avoid_: prepared item, suggestion, message, block

**Prepared**:
The store of **drafts** in the **record**. A name for the store only.
_Avoid_: prepared (as a noun or adjective for one draft)

**Draft kind**:
Reply, **Nudge**, Email, **Brief**, **Prep** or Decision: what a **draft** is, and so how it is used.
_Avoid_: type (kept for **to-dos**)

**Nudge**:
A short reminder drafted for someone the owner has waited on longer than their nudge threshold.
_Avoid_: chaser, follow-up, ping

**Brief**:
A kickoff prompt for an agent to start a **to-do** an agent can do. A to-do with a brief is **agent-ready**.
_Avoid_: kickoff, agent brief, prep brief; never **reader instructions**

**Prep**:
A preparation sheet for an upcoming **meeting**, review, reading, or catch-up the owner must engage with directly: a
**draft** on a linked **to-do** when the owner owes work, or on the **meeting** itself (`Meetings.Prep`) when context
alone is needed.
_Avoid_: prep brief, meeting brief

**Draft state**:
Ready (live), Sending (the page began to send it and may not know yet whether it went), Used (the owner sent or
started it), Dismissed (the owner set it aside), Expired (stale or past its
time).
_Avoid_: status, sent, done

**Target**:
The exact message, thread, meeting, ticket or doc a **draft** answers, and where it goes: a channel, a person or an
agent, never only a tool.
_Avoid_: destination, recipient

**Source version**:
The newest source activity a **draft** reflects; newer activity makes the draft stale.
_Avoid_: revision, etag

**Route**:
Where a Reply, **Nudge** or Email **draft** goes, as the connector takes it: a Slack conversation (and thread), or
email addresses and a subject (and, for a reply, the message answered). Written by the automation in `Send to` only
from what the source says, and read strictly by the page; a route it refuses leaves the draft Copy only. Not the
**target**, which is the link to the source.
_Avoid_: destination, send target, send-to address

**Outside**:
A **route** that leaves the owner's organisation: an address on another or a personal mail domain, or a Slack
conversation shared with another organisation. Unknown counts as outside. For **Send** the page works it out itself
from the addresses or a live read, never from the mark in the **route**.
_Avoid_: external, foreign

**Save draft**:
The owner's press that puts a message **draft** in their own Slack or Gmail drafts, privately, by its **route**. It is
not sending: the owner sends it there.
_Avoid_: send, send now, deliver, push

**Send**:
The owner's press that sends one message **draft** from the page, after five seconds in which **Undo** stops it. Off
until the owner allows it and makes a **sending choice**.
_Avoid_: send now, deliver, auto-send

**Sending choice**:
Off, Inside only or Everyone, with the company's domains: who **Send** may reach. Made in the page's Settings on each
device and never kept in the **record**.
_Avoid_: send permission, send mode

**Attempt**:
The page's own note that it began to send a **draft**, and whether that went. A draft with an open or sent attempt is
never sent again.
_Avoid_: lock, receipt, retry

**Changed while you edited**:
A **draft** whose words Notion holds differently from those the owner's edit started from (the automation rewrote it,
or another device saved it). Nothing is written; the card shows Your edit and Now in Notion, and the owner chooses Use
new version or Keep my edit.
_Avoid_: changed elsewhere, conflict (in the page's words), merge

### Agent sessions, events, meetings, roll-ups

**Agent session**:
One piece of agent work attached to a **to-do**: started by the owner from a **brief**, or reported by a **runner**.
_Avoid_: session (alone), run, job, chat

**Runner**:
An outside process that starts and reports **agent sessions** on its own. None exists yet; the term is reserved.
_Avoid_: automation, reader, agent

**Event**:
One line of the **record**'s append-only activity log: activity seen in a **source**, a **state** change, a reply, a
**wake**, an **urgent** flag, a **draft** made ready, a session update, an owner's edit, or a **heartbeat**.
_Avoid_: log entry, activity (as a count noun), notification

**Material change**:
A change worth one **event**: anything but a refresh of **related work** states, sizing fills and repairs.
_Avoid_: update, edit

**Meeting**:
A calendar event inside the **window** that the owner has not declined, with its attendees, optional context-only
**prep**, and linked **to-dos**.
_Avoid_: event (kept for the log), invite, appointment

**Day marker**:
An unanswered invite of four hours or more, or a solo calendar entry of eight hours or more: it marks the day and takes
no time.
_Avoid_: all-day meeting, block, out of office

**Block this time**:
On the owner's press, after five seconds to undo, the page creates a private busy event on their primary Google Calendar.
It uses the to-do title and the description `From Fetch`. It invites, notifies and declines no one.
The automation stores it as a **focus block**.

**Focus block**:
A focus-time event, or one the owner made with no other attendees that is not a **day marker**: time kept for their own
work, stored with the **meetings** as `Kind = Focus`. It takes no meeting time, moves no slot and gets no prep.
_Avoid_: focus meeting, busy block, focus time (for the stored row)

**Counted meeting**:
A timed **meeting** that is not a **focus block**, accepted, tentative or unanswered: it blocks time, counts in meeting
minutes, pushes suggested slots aside and can get **prep**. A **day marker** is never one.
_Avoid_: real meeting, busy meeting

**Daily roll-up**:
One permanent summary per past working day: done, came in, open at close, meeting minutes, by **area**, **type**,
**entry source** and **origin**.
_Avoid_: daily summary, stats, snapshot

### The page

**Window**:
What a **run** and the **page** hold of the **record**: every open **to-do**, those closed in the last two weeks, and
what belongs to them, plus **meetings** from two weeks back to four ahead.
_Avoid_: active set, scope, view

**Focus**:
The default **Work** grouping. The first matching group takes the to-do. Late or due today comes first, then
Ready or planned today, In flight, Up next, Waiting on others and Maybe. A suggestion alone does not count as a plan.

**Pill**:
A choice of grouping below the list bar. In **Work** the choices are Focus, Person, Area, Priority, Work type and Status,
and Team where the **edition** brings **teams**.
Person groups a to-do once under one person: whom it waits on, else the first of its people. Just me means no
other people. Team groups a to-do under its **area**'s team; No team comes last.

**On Today**:
A **to-do** whose **do on** or **plan** is today, or that has a Ready **draft**. On a Saturday or a Sunday it is still
today's work in **Work**, its row names the next working day, and **Plan ahead** suggests its time there.
_Avoid_: ready, today's

**Walk**:
Going through one group's remaining actions in list order. **Go through** starts the walk.
The position counts the actions still in the walk. A change of **state** that keeps the **to-do** in the group
keeps it in focus. Finishing it or moving it out steps on. Undo returns to the restored **to-do**.
The group heading carries the count. The button is the words alone; where a pointer hovers, it shows on hover or
keyboard focus.
_Avoid_: queue, flow, focus mode

**Detail**:
One **to-do** opened beside **Work** or **Plan ahead**, or in a **walk**: its state, title and properties, its
**latest activity**, what is ready, related work and links, and a bar of its actions at its foot.
On an open, awake **to-do**, the checkbox marks it **Done**. The state name and chevron open its menu.
_Avoid_: card (in prose), panel, drawer, details

**Side panel**:
The one frame something opened stands in beside **Work** or **Plan ahead**, and on a phone the sheet from the foot: a
**detail**, or a **meeting**, **focus block** or **day marker** opened from **Plan ahead**. Close, Escape and the scrim
put it away, and focus goes back to what opened it.
_Avoid_: drawer, sidebar, modal

**Latest activity**:
In the **detail**, who said what, where and when: the ask that started a **to-do** and the latest word, with Earlier
activity opening the **events** between them.
_Avoid_: trail, timeline, history

**Start in agent**:
The **detail**'s action that opens a new Claude Code session with a **to-do**, or its **brief**, typed in for the person to
send, and marks it started. **Copy prompt**, beside it, copies the same words for any other agent.
_Avoid_: hand off, launch, Claude Code (the button wears the Claude mark)

**List controls**:
The sliders beside a list. Choose which grouping **pills** to show, their sequence, which to open with and
how to order each group. **Work** can also show the latest activity.

**Sidebar**:
The desktop navigation. Point to its rail or focus it to see the names. Pin it to keep them in view.

**Moment**:
What the owner's day calls for now: a **meeting** about to start, or a gap between meetings.
_Avoid_: context, mode

**Command bar**:
Quick action (⌘K). It opens a view, a **to-do** or a page action, and adds what is typed as a new **to-do**. **Go through** starts a **walk** for a person,
Quick wins or For agents.
_Avoid_: command palette

**Add a to-do**:
In Quick action (N opens it ready to add): one line typed as it would be said, its **Due** and **Do on** days read from
its words, saved as one new **to-do** the owner started. Its row says "Add to-do:" and the title.
_Avoid_: quick capture, quick add, inbox, new task

**Plan sheet**:
One card for choosing a day, start and length for a **to-do**. **No time yet** clears the plan.
_Avoid_: scheduler

**Fetch again**:
Read the record again by pressing the **fetched** time or choosing Fetch again in Quick action.
**Try again** appears when the page could not read all of the record.
_Avoid_: Refresh

**Tab tray**:
The phone’s three views. Add a to-do (+) and Quick action float beside the tray, each in its own circle. The badge on **Work** shows the full **fetched** count since the
last **look**. Opening the **ball** clears the badge.
_Avoid_: dock

**Work**:
Every open **to-do**, grouped. Snoozed and Done in the last 7 days sit below the open groups.
_Avoid_: backlog, list, inbox

**Ready sticker**:
The small drawing after a row's title that says what is prepared for the **to-do**,
from its **draft**'s **draft kind**.
_Avoid_: badge, kind icon

**Plan ahead** (view):
The owner's working days by the hour: **meetings**, **plans**, and earlier weeks' closed work.
_Avoid_: schedule, agenda, Calendar (the source)

**No time yet**:
The list in **Plan ahead** of to-dos with neither a confirmed nor a suggested time.
_Avoid_: pool, backlog

**Keep suggestions**:
Confirm the suggested times in the visible week, or the visible day on a phone. The button gives the count,
as in **Keep 1 suggestion**.
_Avoid_: accept all

**Track progress**:
The view of what the owner finished and for whom, and how the pile moved, over a chosen **range**. It is nine parts,
each a claim over a picture.
_Avoid_: stats, insights, report; Progress only as a short form in prose; moment for one of its parts (a **moment** is
the day's)

**Spotlight**:
What **Track progress** opens on: the latest to-do done in the **range** with **impact** High and an **evidence
line**, said in that line's headline. With none, the page opens on the count of what was done and its **areas**.
_Avoid_: hero, highlight, win of the week

**Claim**:
The one large line a part of **Track progress** opens on, saying its answer ("The pile is 5 heavier").
_Avoid_: headline (that is the **evidence line**'s first part), title, stat

**Card** (on Track progress):
What an object of a picture shows on hover, focus or tap: its numbers and the **to-dos** behind them, each a link
into **Work**. One card at a time, and none inside another.
_Avoid_: tooltip, popover, preview, modal

**Unexplained**:
The part of the pile's change over a **range** that neither what came in nor what was done accounts for: **to-dos**
snoozed, closed as **Not mine** or **put back**, for which the **record** keeps no day. The page gives the number and
no cause.
_Avoid_: missing, error, drift

**Range**:
The span **Track progress** counts over: this week so far, 7 days, 14 days or 5 weeks.
_Avoid_: period, timeframe

**Focused day**:
A working day with a stretch of two hours or more free of **meetings** and at most two switches between **areas** in
what was done; any other working day is a scattered day.
_Avoid_: deep day, productive day

**First open**:
The first time the owner opened their **page**; it never moves.
_Avoid_: since, install date

**Look**:
The owner pressing the **ball**: from then on, what came in is counted from that moment.
_Avoid_: seen, read, since

**Fetched**:
What the **automation** brought since the owner's last **look**: **to-dos** that are new, to-dos with news, and
to-dos done for you.
_Avoid_: unread, updates, notifications

**Ball**:
The pup’s yellow ball in **Work**. Press the count to filter **Work** to what was **fetched** since the previous **look**. The × clears the filter.
_Avoid_: badge, sticker, dot, unread marker

**Unread dot**:
A mark on one **to-do** with activity newer than the owner last opened it.
_Avoid_: ball, new

### The pup

**Pup**:
Fetch's mascot and mark. It shows what is going on through its **pup states** and **scenes**.
_Avoid_: dog, logo, avatar

**Pup state**:
The small pup's face for a moment of the app: Peek, On its way, Brought back, Draft ready, Waiting, Focus, All done,
Party, Asleep, Puzzled. In the corner, Brought back shows the whole face with the ball in its mouth.
Peek returns when the pup lets the ball go. Only the curls, ears, eyes and nose show above the ledge.
_Avoid_: mood, mark, icon

**Scene**:
The whole pup doing something, for loading and empty places: Fetching, All caught up, Asleep, Puzzled, At the door,
On a trail.
_Avoid_: illustration, empty state art

### Distribution

**Set-up**:
Creating or resuming an owner’s **copy**. After the interview, set up the **hub** and **record**, the
**automation**, an optional **page** and a **proving run**. Reuse what already exists.
_Avoid_: install, onboarding, provisioning

**Template**:
The released starting point every **copy** is made from: the automation instructions, the record's shape, the page file
and the **app files**. One template, at one **template version**.
_Avoid_: shared template, page template, automation template, master

**Template version**:
The whole number of the **template** a **copy** last took. A released version is fixed because
**updates** offer newer changes. See the [release steps](CONTRIBUTING.md).
_Avoid_: plugin version, page version, artifact version, release, build

**Draft template version**:
A **template version** still being written: its **template changes** may change before it is released.
_Avoid_: beta, pre-release, unreleased version

**Template change**:
One improvement in a **template version**, with an id, the part it touches (page, automation, record, move or guide), one line for
the owner, and the exact edit.
_Avoid_: change (alone), patch, migration, diff

**Update**:
Offering an owner the **template changes** newer than their **copy**, merged one at a time where their copy still
matches, the rest left to their choice; never pushed.
_Avoid_: upgrade, sync, migration, deploy

**Clean** / **Conflict** / **Already there**:
How a **template change** meets a **copy**: every before-text present / some missing or altered because the owner
changed that spot / every after-text already present.
_Avoid_: applies, fails, merged

**Skipped change**:
A **template change** the owner declined. Revisit it with `/fetch:update skipped`. A later page release
also includes earlier skipped app files because they travel together.
_Avoid_: ignored, rejected

**App files**:
The released code the **page** runs, published only from the released **template** and checked against its released
hashes.
_Avoid_: bundle, assets

**Edition**:
A build of the **page** with one brand: its fonts, icons and colours, and what it may bring besides (a colleague
directory, folder pictures for its own **areas**, its **teams**). The open edition is the one this repository
builds; any other is built from it with material kept outside it.
_Avoid_: fork, flavour, white label, version (a **template version** is a number), theme (light and dark)

**Legacy name**:
A name from Fetch's first life as Today that stays recognised because it lives in owners' **hubs**, pages and stored
**page preferences**.
_Avoid_: old name, alias

## Relationships

- An **owner** has exactly one **copy**: one **hub**, one **record**, one **automation**, at most one **page**.
- The **automation** links to the **hub**, the **record**, **settings** and six **guides**.
- A **run** belongs to one **automation**, reads from **since** and the **fixed windows**, and ends with exactly one
  **heartbeat**. A **lead** may start several **readers**; each read has exactly one reader.
- An **area** has zero or one **team**, named on its to-dos by the **area team**; a team may hold several areas.
- A **to-do** has one **state**, one **area** (with its **area sticker**), one **type**, one **side**, one **origin**,
  one **entry source** and one **external key**; zero or one **impact** (once done); zero or more **parts**, **follow-ups**, **related work** lines,
  **links**, **drafts**, **agent sessions** and **events**; zero or one **meeting** it preps for.
- A **draft** belongs to one **to-do** and has one **draft kind**, one **target** and one **draft state**; at most one
  Ready draft per to-do per draft kind.
- A **snooze** sits on an open **to-do** beside its **state**; a **wake** ends it.
- A **reopen** moves a **Done** to-do back to **In flight**; a **put back** returns a closed to-do to open; a
  **follow-up** is a new to-do that follows a Done one.
- A **person lock** belongs to one field of one **to-do**; the **page** adds locks, the **automation** honours them.
- An **event** belongs to zero or one **to-do** (a **heartbeat** to none).
- A **meeting** holds zero or one context-only **prep** and links zero or more **to-dos**; a **day marker** and a **focus block** are stored with meetings but are not one.
- A **daily roll-up** summarises one past working day once and is never recomputed.
- The **template** has one **template version** at a time; each version holds one or more **template changes**; an
  **update** brings a **copy** from its template version to the newest, minus **skipped changes**.
- The **page** shows the **window**; **Work**, **Plan ahead** and **Track progress** are its views, and a **walk**
  goes through to-dos one at a time; the
  **pup** and the **ball** report what was **fetched** since the last **look**.

## Flagged ambiguities

Places where a word still means two things, or where the page and the automation disagree. Each is recorded, not
resolved: the behaviour stands until the owner of the repo decides.

1. **Urgent or late?** The automation keeps a passed **due** day as High, never **urgent**. The page shows every
   **late** to-do as urgent. Which rule does "urgent" follow on the page?
2. **Reopen and put back land in different states.** A **reopen** goes to **In flight** with a reason; a **put back**
   goes to **Not started** and clears when it was done. Is that difference intended (an undo of a close versus a
   deliverable that failed), or should both land in one state?
3. **Two clocks for "new".** A run's **since** moves with every **heartbeat**. The page counts **fetched** work from
   the last **look**, and before any look from its **first open** or the previous run, whichever is later. Should the
   page's count ever start from **first open**, which never moves and can make a large share of the record look new?
4. **When did a to-do come in?** **Track progress** counts "came in" from when the to-do entered the record; the
   **daily roll-up** counts it from when the activity happened in its source, which can be days earlier. Which one is
   "came in"?
5. **Is the window one thing?** Runs and the page share the **window** above, but the page also reads to-dos closed up
   to five weeks back (for **Track progress** only) and the last week of **heartbeats**, and reads no **daily
   roll-ups**.
6. **What makes a to-do "for agents"?** The **walk** takes today’s to-dos that have a **brief**, outside Quick wins.
   The record's shape says **who can do it** and **effort** drive the lenses, and names page surfaces the page does not
   have (fixing the calendar, a slipped badge, a meeting moment banner). Which definition holds?
7. **"Agent" in the record means two parties.** A **plan** set by "Agent" was set by the **automation**; **who can do
   it** = "Agent" means any agent able to do the work. Should the plan's value read Automation (a record change)?
8. **Kinds nobody makes.** The `doc` kind of **related work** is in the record and read by the page, but the automation
   never makes it. Reserved for later, or to be removed?
9. **Tool names differ by store.** A to-do's **entry source** and an **event**'s tool name the same tools differently
    (Calendar against Google Calendar). One list or two?
10. **One pup name per drawing.** "Brought back" names both the new-since-your-look **pup state** and the "all caught
    up" **scene**; "Waiting" is both a pup state and a to-do **state**; "All done", "Done for the day" and "done for
    you" sit close together. Should each drawing have exactly one name, the same everywhere?
11. **Name the notes tool, or not?** This glossary says "notes tool" and "chat", while the record's shape and every
    instruction name one notes tool and one chat tool. If Fetch will only ever keep its record in that notes tool (see
    [ADR 0001](docs/adr/0001-record-in-the-owners-notes-tool-no-server.md)), the glossary can name it outright.
12. **Faces without a directory.** No **directory** ships, so faces are doodles picked from names. Should a copy ever read faces at
    run time from the owner's own chat connector, at the cost of another permission prompt?
