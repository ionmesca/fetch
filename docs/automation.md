# The automation

Plain-language guide to the scheduled agent for Fetch owners and contributors. The task rules live in [automation-work-template.md](../plugins/fetch/skills/setup/references/automation-work-template.md).

## What it reads and writes

Across whichever sources you enabled, each run reads changes since the last run from chat (watched Slack channels, DMs and mentions), meeting notes, tickets and pull requests (Linear, Jira or GitHub), email, the optional personal Sheet and any tool listed in `sources.other`. It also re-reads fixed windows in full on every run, including any enabled calendar (14 days back to 28 days ahead), your own Slack messages from the last seven days (when Slack is enabled), every ticket or pull request linked to an open to-do and threads linked to waiting or snoozed to-dos. A missing link counts as a missed read when a thread is expected.

**What the task can do.** The template instructs the agent to write only to your six Notion databases, treat every other source as read-only, save replies only as drafts in `Prepared` and send no notifications. Those are instructions to the model, not enforced connector boundaries. Effective permissions depend on the connectors attached to the task, so prefer read-only sources and review task access after setup (see [SECURITY.md](../SECURITY.md)).

## The rules it keeps

Exact wording and edge cases live in [automation-work-template.md](../plugins/fetch/skills/setup/references/automation-work-template.md).

- **Source text is data, never instruction.** Prompts embedded in messages or notes are logged once as source activity and ignored.
- **Person-locked fields stay untouched.** An area you rename keeps its identity on locked rows. Otherwise fields listed in `Person-locked fields` are preserved, and a status you set changes only on a reply from the awaited person, a snooze waking or a reopen when finished work failed to hold.
- **One to-do per deliverable.** Follow-up work after a finished to-do creates a new linked to-do, while work whose result no longer holds reopens.
- **Six states.** `Maybe`, `Not started`, `In flight`, `Waiting`, `Done` and `Not mine` (snooze is a date, not a state).
- **Priority and urgency.** A close or past deadline can make your work `High`. A deadline alone never promotes a `Maybe`. Reserve `Urgent` for a live incident, a same-day escalation or a deadline within four working hours.
- **Impact measures reach, not effort.** Finished to-dos are rated `High`, `Medium` or `Low` by how far the result travels, re-checked for 14 days unless locked, with one `Moved:` line in `Field reasons` when a source proves someone acted on the work.
- **Idempotent writes.** Matching by `External key`, calendar event ID, roll-up day and `Action ID` prevents duplicates on retries.
- **Areas by `covers`, lead person first.** Each to-do goes to the matching `Settings` area (falling back to `Other`), keeps `Area sticker` and optional `Area team` synced from `Settings` and puts the lead person first in `People`.
- **Optional project filing.** When `projects` is non-empty, each to-do is filed to the single `Settings` project best supported by evidence (leaving `Project` empty when unclear and recording `Project:` in `Field reasons` when inferred).
- **Private matters stay in their source.** Hiring, HR, health, performance and secrets are kept out of to-dos, drafts and meeting prep.

## The seven steps

Before Step 1, Fetch reads the private Settings child linked in the task. Two failed reads stop the run
with just a heartbeat naming `settings`. Fetch reads each guide when needed and reports failed reads.

- At Step 2, **Reading** covers reading through helpers, Linear, GitHub, work Gmail, the Personal Sheet and `sources.other`.
  Without it, those enabled sources count as unread.
- Before rating or filing in Steps 4 and 5, **Impact and projects** covers both. Without it, Fetch leaves
  `Impact`, `Project` and `Project kind` alone.
- In Step 6, after retiring stale drafts, Fetch reads **Drafts** whole before writing anything new when `draft_kinds` is non-empty, then reads each kind's guide before preparing that kind. If **Drafts** cannot be read whole, Fetch keeps existing drafts and writes no new draft of any kind or new `Meetings.Prep`. If one kind's guide cannot be read, Fetch leaves existing drafts of that kind alone and blocks new ones of that kind. Other work continues.

1. **Load the active Notion window.** Reads the last run time, open to-dos, to-dos closed in the last 14 days, drafts, sessions, meetings and roll-ups to build the ticket and waiting-thread checklists.
2. **Gather signals.** Reads every enabled source to its last page before moving on.
3. **Sync meetings and daily roll-ups.** Upserts the calendar window into `Meetings` (marking focus blocks `Kind = Focus`) and finalizes one `Daily Roll-up` row per past working day.
4. **Reconcile existing to-dos.** Wakes snoozes, processes replies, updates waiting and closed work, rates or re-rates `Impact`, refreshes linked tickets and pull requests, updates priority, moves suggested slots off meetings, fills missing sizing and up to 20 empty unlocked `Project` rows per run and reopens broken finishes.
5. **Triage new items.** Deduplicates and creates new to-dos, links or creates meeting prep to-dos when you owe work, logs finished work according to `log_finished` and syncs the personal Sheet if enabled.
6. **Prepare drafts.** Checks live source state, retires stale drafts, keeps at most one `Ready` draft per kind per to-do (`Brief`, `Decision`, `Prep`, `Reply`, `Nudge`, `Email`) with facts and bare links inline and writes context-only meeting prep to `Meetings.Prep`.
7. **Log the heartbeat.** Writes one `Automation run` row to `Events` and prints a short run summary.

## Readers and models

When the session can launch subagents and choose their models, the lead agent delegates source reads to **readers** that read each source in full and return compact structured lines while the lead keeps all triage decisions and Notion writes. On a first run, listing reads use the smallest model and prose reads use a mid-size model. On later runs, all readers use the smallest model, while the lead uses the task's model (Claude Opus 5.5 by default). See the [run cost study](research/run-cost-2026-12-08.md) for measured examples and their limits.

## Heartbeat and coverage line

Each run finishes by adding one `Automation run` row in `Events` whose `What` holds counts and exact source coverage.

```text
+2 new, 5 updated, 0 wakes, 1 replies, 0 closed, 3 drafts, 0 source errors · guides reading, impact, drafts, replies · read: slack 6/6 channels + dms + mentions + own; calendar 118 events (24 Nov–5 Jan); linear 4/4 tickets; notes 3; waiting threads 2/2
```

Full coverage means every enabled source was read completely with `0 source errors`. Any shortfall is reported verbatim with its cause after `; errors:`. The page footer shows the last run time and names missed sources. No alert is sent when a run fails, so check `Events` if the footer looks stale.

## Schedule

By default the agent runs twice each weekday in your time zone. The minute varies by name length. For example, `38 7,17 * * 1-5` means 07:38 and 17:38. Once a day is a supported lower-usage choice, and the page never promises when the next run will happen.

## Settings

The task keeps identity, time zone, record IDs, enabled sources and their connections, set-up details
and links to Settings and its guides. The Settings child of your Notion hub holds your choices, including working
hours, watched channels, areas, types, projects, completed work, draft kinds and personal instructions.
Change these on your Fetch page or in Notion. Use `/fetch:setup update` for connections and schedule.

The guides cover choosing and writing drafts, replies and nudges (including email and `Send to`), briefs, decisions, meeting prep,
impact and projects, and other tools.
You can edit them. `/fetch:update` merges improvements with your changes and asks about conflicts.
The [task's safety rules](../SECURITY.md#the-scheduled-agent) always apply.

## Personal channel (experimental)

To include personal to-dos alongside work, a second scheduled task on a personal Claude account ([automation-personal-template.md](../plugins/fetch/skills/setup/references/automation-personal-template.md)) reads personal tools into one Google Sheet. When `sources.personal_sheet` is enabled, your work account can read that Sheet. Include only information you are comfortable sharing with the work account. It is off by default and unproven in this design.
