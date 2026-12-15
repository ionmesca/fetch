# How Fetch works

For a person deciding whether to use Fetch, or using it. Setting it up: [setup.md](setup.md). The scheduled agent in
detail: [automation.md](automation.md).

## Three parts, all yours

Fetch runs in your accounts and has no server of its own. Access to the record follows your Notion sharing settings.

| Part | What it is | Where it lives |
| --- | --- | --- |
| **The record** | Six private Notion databases: `To-dos`, `Prepared` (drafts), `Sessions` (agent runs), `Events` (the activity log and each run's heartbeat), `Meetings`, `Daily Roll-up` | Under a private `Fetch` page in your Notion |
| **The automation** | A scheduled Claude task, `Fetch — Work Sync`, that reads your tools and brings the record in line with them | Your Claude account's scheduled tasks; weekdays twice a day by default |
| **The page** | A Claude artifact that reads and edits the record through your own Notion connector | A private artifact on your Claude account |

The record is the truth. The automation and the page both read it and write to it; neither keeps a copy of its own
that wins over it. Every property and its meaning: [notion-schema.md](../plugins/fetch/skills/setup/references/notion-schema.md).

## One request, end to end

An invented example. On Tuesday afternoon a teammate writes in a channel you watch: "Could you review the onboarding
copy before Thursday's release?"

1. **The evening run reads it.** It searches each watched channel since the last run, finds the ask, reads the whole
   thread to see whether you already answered, and finds no to-do for it yet.
2. **It writes a to-do.** `Review onboarding copy`, `Not started`, area and sticker from your settings, type
   `Review`, an estimate of 45 minutes, `High` because the deadline is within two working days, `Do on` Wednesday,
   the thread's link, and the teammate under `People`. A `Source activity` line goes into `Events`.
3. **It drafts a reply.** A short `Reply` in `Prepared`, in your tone, saying only what the thread says, with where it
   goes and a link to the message it answers.
4. **Wednesday morning, you open the page.** Search for Quick wins to go through short tasks, including this review and drafted reply. You do the review, copy
   the reply, send it in Slack yourself, and mark the to-do sent: it now waits on your teammate.
5. **The next run reads the thread again.** Every waiting thread is read in full on every run. Your teammate's
   "thanks, shipped" closes the to-do as `Done`, with the outcome and the time it finished. Had they asked for a second
   round instead, that would be a new to-do linked to this one.

Nothing in this chain was sent by Fetch. What you set on the page (done, not mine, sent, started, the status, a plan for
the day) is kept: later runs leave it as you set it.

## The page

Move to the left edge to see the sidebar. Press `[` or Pin sidebar to keep it open.

Press ⌘K to open the command bar. Jump to a view with 1, 2 or 3, open one of the next to-dos or walk through
today. Type to find a to-do, including finished work, or pick a person to go through open work together.

- **Work** opens with Focus. Switch to Person, Area or Priority, or turn on Work type and Status in List controls.
  Where your edition of Fetch has teams, Team is there to turn on too: each team's to-dos under its drawing.
  Drag a grip or use its arrow keys to move a pill. Choose a starting group, sort within groups or turn on latest activity.
  Hover over Work or tap it to see open work by the grouping you chose. Find Waiting on others in Focus or Status.
  Search for Quick wins or For agents to go through those to-dos.
- **Plan ahead** shows five working days by the hour, with earlier and later weeks a press away.
  No time yet groups to-dos by Area, Status or Work type. Open a to-do and press its plan to pick a day, start
  and length together. Tap a crossed-out time to see what’s there.
- **Track progress** shows what got done and for whom, what came in and what is stuck over a range you choose.
  Point at or tap a folder, a sticker or a day for its card. Every to-do named there opens in Work.
  Press an area's name to open it beside the report: its finished to-dos under the project each belongs to, and
  the tickets, pull requests and documents they link to. Where your edition has teams, an area that belongs to one
  wears the team's drawing on its big folder and the team's picture on its small ones.

Point at a Work group's heading and press **Go through** to start a walk through its remaining actions (on a phone
it is always there). The heading shows the group count.
The pup beside the list gives you one suggestion or update for the grouping you chose. Press the ball to
filter Work to what Fetch brought since your last look. Press × to clear it. New and With news can be regrouped together. Done for you stays separate.

**On a phone** Search sits beside the tabs under your thumb. Work’s badge matches the ball’s total and clears when
you open the ball. In Work, tap the pup for the summary or swipe sideways through the pills.
Open a to-do or tap **Go through** to see a group in a sheet. In Plan ahead, swipe between days and tap to plan. Track progress
shows every part in one column; tap anything drawn for its card.

**Undo applies to supported edits in Fetch.** The page saves each change to Notion behind you and says when it is saved. If a part of a
change does not land, it reads what Notion holds, shows that, and offers Retry.

## What the page can and cannot do

- It can mark a to-do done, not mine, sent or started, set its status, snooze it, plan it into the day, and copy a
  draft or an agent brief.
- The page never sends. If enabled, **Save draft** saves a private draft to your Slack or Gmail account on
  your press. Send it there yourself. If Fetch cannot confirm which account to use, you can still copy the text.
- It has no control yet for priority, area, type, project, due day or estimate. Change those in Notion, and add the field to
  the row's `Person-locked fields` so later runs keep it.
- The page reads Notion when you open it, return to the tab and every five minutes while it’s visible.
  Press the fetched time or choose Fetch again in Search to read sooner. Try again appears if the read failed.
  The time shows when the automation last ran. Reading the record again leaves that schedule alone.

## What stays yours

You can change your page, record and automation. Use `/fetch:setup update` to change your sources and rules.
Run `/fetch:update review` to check a new version first. The update can combine automation rules, but accepting
new app files replaces your edits to those files. [Keep a custom design](setup.md#later).

A change made directly in a Notion table is kept from later runs only when that field's name is also added to the
row's `Person-locked fields`. The page adds it there for the edits it makes.

## Limits

- **Freshness** is bounded by the schedule. Twice a day means a morning ask may show only in the evening.
- **Starting an agent** is copy and paste: a to-do an agent can start carries a brief to paste into it.
- **Costs:** each run draws on your Claude plan, about the price of a few dollars at API list prices. Figures:
  [research/run-cost-2026-12-08.md](research/run-cost-2026-12-08.md).
- **Early alpha:** few accounts have run it. What is unproven: [OPEN.md](OPEN.md).
