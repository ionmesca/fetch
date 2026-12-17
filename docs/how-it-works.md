# How Fetch works

This overview explains what Fetch builds and how you use it day to day. See [setup.md](setup.md) to install your copy and [automation.md](automation.md) for how the scheduled agent works.

## Three private parts

Fetch has no server of its own. Everything runs in your own accounts, and Notion sharing controls who can see your record. Keep the task and artifact private too.

| Part | What it does | Where it lives |
| --- | --- | --- |
| **The record** | Six private Notion databases (`To-dos`, `Prepared`, `Sessions`, `Events`, `Meetings`, `Daily Roll-up`) | Under a private `Fetch` page in your Notion |
| **The automation** | A scheduled Claude task (`Fetch — Work Sync`) that reads your chosen tools and updates the record | Your Claude scheduled tasks (weekdays twice a day by default) |
| **The page** | An optional private Claude artifact that reads and edits the record through your Notion connector | A private artifact on your Claude account |

The Notion record is the source of truth. Neither the automation nor the page keeps a copy that overrides it. See [notion-schema.md](../plugins/fetch/skills/setup/references/notion-schema.md) for every database property.

## One request, end to end

On Tuesday, a teammate asks in Slack for the link to Thursday’s release notes. The notes are
already published and you have not answered yet.

1. **Fetch finds the request.** The evening run reads the thread in a channel you chose and checks
   for an existing to-do.
2. **It prepares a reply.** You get one to-do with the original thread and a draft pointing to the
   release notes. If Fetch can’t verify a link, it should leave it out.
3. **You decide what to send.** Open **Quick action** (`⌘K`), search for the to-do and check the draft.
   Copy it or press **Save draft** if available, and send it yourself in Slack. If you turned sending on,
   press **Send** here.
4. **You choose what happens next.** Mark the to-do done if that settles it. If you ask for confirmation
   and choose **Mark sent**, the to-do moves to **Waiting**. A later run checks the thread and brings
   it back to **Not started** when the answer arrives. A genuinely new request gets a linked follow-up.

Fetch is instructed to respect fields you set. A reply, a snooze ending or evidence that completed work
needs reopening can change the status you chose.

## The page

Move to the left edge to open the sidebar, or press `[` (or **Pin sidebar**) to keep it open.

Press `⌘K` (or **Quick action** in the sidebar) to open the command bar. Jump to views with `1`, `2` or `3`, open one of the next to-dos, walk through today, run **Fetch again** or type to search all to-dos (including finished work) or add a new one.

- **Work** opens on Focus. Switch to Person, Area or Priority, or enable Work type, Status and (where your edition brings teams) Team in **List controls**. Drag a grip or use arrow keys to reorder pills, pick a starting group, choose a sort order or toggle latest activity. Hover or tap **Work** for an open-work breakdown by your chosen grouping. Find Waiting on others in Focus or Status, and use **Quick action** to start **Quick wins** or **For agents** walks.
- **Plan ahead** shows five working days by the hour, with earlier and later weeks a press away. **No time yet** groups unscheduled to-dos by Area, Status or Work type. Open any to-do and press its plan to pick a day, start time and length together. Tap a crossed-out time to see what occupies it.
- **Track progress** shows what got done and for whom, what came in and what is stuck over a range you choose. Hover or tap any folder, sticker or day for its card, and click any named to-do to open it in Work. Press an area name to open its finished to-dos by project alongside linked tickets, pull requests and documents.

Hover a Work group heading (always visible on a phone) and press **Go through** to walk its remaining actions. The pup beside the list offers one suggestion or summary for the active grouping. Press the ball button to filter Work to what arrived since your last look (New, With news and Done for you), and press `×` to clear it.

**On a phone**, **Quick action** (the magnifier) and **Add a to-do** (`+`) sit beside the floating tab tray under your thumb. Work's yellow badge matches the ball count and clears when you open the ball. Tap the pup for the summary, swipe pills sideways and open to-dos or **Go through** walks in a bottom sheet. In Plan ahead, swipe between days and tap to plan. Track progress stacks all nine parts in one column.

**Undo** reverses supported edits made in Fetch. Changes save to Notion in the background and confirm when Notion holds every part. If a write fails, the page reads Notion, shows what actually landed and offers **Retry**.

## What the page can and cannot do

- **Supported edits.** Mark a to-do done, not mine, sent or started, change its status, snooze or wake it, plan a slot, add a new to-do and edit a message draft or copy a brief.
- **Actions you control.** The page sends nothing unless you turn sending on and press **Send**, one message at a time with five seconds to undo. Messages that leave your company, or on Slack whose recipients the page cannot confirm, keep **Save draft** under **Inside only**, or take a review first (showing every address for email, or saying "Can't confirm who this reaches" on Slack) if you chose **Everyone**; Slack channels shared with another company always keep **Save draft** ("Slack doesn't allow this in shared channels"), because Slack's connector cannot post there. If enabled, **Save draft** puts a private draft in your Slack or Gmail account (if the account is unclear, copy the text instead). If enabled, **Block this time** reserves a private busy event on your primary Google Calendar after a five-second window to cancel.
- **Notion-only fields.** Priority, area, work type, project, due date and estimate have no page controls yet. Edit them in Notion and add the field name to `Person-locked fields` so later runs keep your change.
- **Refreshing.** The page reads Notion on open and when you return to the tab. While it is visible it asks every five minutes whether anything changed, and reads again when something did. Press the fetched time or choose **Fetch again** in **Quick action** to refresh immediately without triggering an automation run. **Try again** appears if a read fails.

## What stays yours

Your record, scheduled task and page belong to you. Use `/fetch:setup update` for sources, schedule, areas, projects and rules. Run `/fetch:update review` to inspect template updates without changing anything. Automation rules can be blended during an update, whereas accepting updated page files replaces custom edits to those files. See [how to keep a custom design](setup.md#later).

Edits made directly in Notion stay protected from later runs only when you add the field name to `Person-locked fields`. The page does that automatically for its own edits.

## Limits

- **Freshness** follows your schedule. Twice-daily runs mean a morning ask may appear in the evening.
- **Agent handoffs** use copy and paste or a prefilled Claude Code link, and never send anything automatically.
- **Usage** depends on your Claude plan, connected sources and schedule, and can change over time. See the [run cost study](research/run-cost-2026-12-08.md) for examples.
- **Early alpha.** Few accounts have run Fetch end to end. See [OPEN.md](OPEN.md) for what still needs proof.
