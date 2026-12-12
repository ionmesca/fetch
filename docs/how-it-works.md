# How Fetch works

For a person deciding whether to use Fetch, or using it. Setting it up: [setup.md](setup.md). The scheduled agent in
detail: [automation.md](automation.md).

## Three parts, all yours

Everything lives on your own accounts. Nobody else's Fetch can see yours, and Fetch has no server of its own.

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
4. **Wednesday morning, you open the page.** The day's sentence counts it among today's quick wins; its walk leads with the to-do and the drafted reply. You do the review, copy
   the reply, send it in Slack yourself, and mark the to-do sent: it now waits on your teammate.
5. **The next run reads the thread again.** Every waiting thread is read in full on every run. Your teammate's
   "thanks, shipped" closes the to-do as `Done`, with the outcome and the time it finished. Had they asked for a second
   round instead, that would be a new to-do linked to this one.

Nothing in this chain was sent by Fetch. What you set on the page (done, not mine, sent, started, the status, a plan for
the day) is kept: later runs leave it as you set it.

## The page

Three views behind a side navigation that folds to its icons (`[`), with search under the pup (⌘K):

- **All work:** every open to-do in folding bands. The page opens here.
- **Calendar:** five working days by the hour, with earlier and later weeks a press away.
- **Track progress:** what was done, what came in, what is stuck, over a range you choose; a streak, a level for the
  week and the pull requests you shipped.

All work and Calendar open under the day's sentence, led by the date: what is on today, each part a sticker (quick
wins, for agents, to do, waiting on others, and the person of a meeting about to start). A sticker starts a **walk**:
one to-do in focus, the rest beside it. Any band, area, day or person can become a walk too.

**The pup** brings what was fetched. When a run found something since you last looked, it holds a ball, and the same
ball beside All work's title sorts the list into New, With news and Done for you. While the page reads, and where a
list is empty, the pup is drawn whole, doing something.

**On a phone** the three views are tabs under the thumb. All work is one list, with Walk through in its header that
walks today's to-dos as cards to swipe, and a to-do opening as a sheet. Track progress is one page to scroll, its later
sections folded to their question and answer. Calendar shows one day at a time to swipe through, with a strip of the
week's days on top; you plan by tapping a to-do and choosing its day and time, and No time yet sits behind a toggle.
Grouping waits for a wider screen.

**Every change has Undo.** The page saves each change to Notion behind you and says when it is saved. If a part of a
change does not land, it reads what Notion holds, shows that, and offers Retry.

## What the page can and cannot do

- It can mark a to-do done, not mine, sent or started, set its status, snooze it, plan it into the day, and copy a
  draft or an agent brief.
- It cannot send anything. Drafts and briefs are copied and sent, or pasted into an agent, by you.
- It has no control yet for priority, area, type, due day or estimate. Change those in Notion, and add the field to
  the row's `Person-locked fields` so later runs keep it.
- It is as fresh as the last run. The page reads Notion live (on open, on return to the tab, on Refresh, and every five
  minutes), but what is in Notion changes only when the automation runs or you edit it. The page says when the last
  run was and promises no next one, since each person sets their own schedule.

## What stays yours

Your copy is yours to change. Give Claude the page's link and say what should change, and it republishes your page to
the same link; `/fetch:setup update` changes channels, areas and schedule; `/fetch:update` brings in later
improvements to the template and keeps what you changed, asking where you changed the same spot.

A change made directly in a Notion table is kept from later runs only when that field's name is also added to the
row's `Person-locked fields`. The page adds it there for the edits it makes.

## Limits

- **Freshness** is bounded by the schedule. Twice a day means a morning ask may show only in the evening.
- **Starting an agent** is copy and paste: a to-do an agent can start carries a brief to paste into it.
- **Costs:** each run draws on your Claude plan, about the price of a few dollars at API list prices. Figures:
  [research/run-cost-2026-12-08.md](research/run-cost-2026-12-08.md).
- **Early alpha:** few accounts have run it. What is unproven: [OPEN.md](OPEN.md).
