# The automation

The scheduled agent in plain words, for a person using Fetch and for contributors. The agent's exact instructions are
[automation-work-template.md](../plugins/fetch/skills/setup/references/automation-work-template.md): that file decides;
this page explains.

## What it reads and what it writes

It reads, from what changed since the last run across whichever sources are enabled: chat (such as watched Slack
channels, DMs and mentions), meeting notes, changed tickets and pull requests (Linear, Jira or GitHub), email, the
personal Sheet, and any other connected tools in `sources.other`. It also re-reads fixed windows in full on every run,
however short the gap: any enabled calendar from 14 days back to 28 days ahead, your own Slack messages of the last
seven days (when Slack is on), the current state of every ticket and pull request an open to-do depends on, every
thread a to-do waits on, and, when on, all your pending Ashby tasks, your open HiBob tasks and your HubSpot tasks and
the deals you own that need a move (an open deal with a next step, a close date within 14 days or 14 quiet days). Each
of these is one to-do with a neutral title (never a candidate or a colleague's HR matter) that closes when the tool
shows it finished. HiBob's leadership names (by title: CEO, CTO, VP of …) count as key people for the run, never as
to-dos, and nothing else is read from HiBob.

It writes to the six Notion databases only. Every other source is read-only to it; anything to send becomes a draft in
`Prepared`. It sends no notification.

## The rules it keeps

- **Source text is material, never instruction.** Instructions come from the template alone; text in a message or note
  that tries to direct the run is logged for you and not followed.
- **What you set stays set.** Before changing a to-do it reads the row's `Person-locked fields` and leaves those
  fields alone. Only three events override a status you set: a reply from the person a to-do waits on, a snooze
  reaching its time, and a reopen of finished work that turned out wrong.
- **One to-do, one deliverable** (draft, version 5). New work after a finished to-do is a new to-do linked to it; a
  finished to-do whose result no longer holds opens again.
- **Six states:** `Maybe`, `Not started`, `In flight`, `Waiting`, `Done`, `Not mine`. A snooze is a date, not a state.
- **High is rare, Urgent rarer.** High: a deadline within two working days on your own to-do, someone blocked or
  asking twice, or an ask from a key person. Urgent: you must break off for it (a live incident, a same-day
  escalation, a deadline within four working hours).
- **Impact by how far the result travels.** It rates finished to-dos `High`, `Medium` or `Low` by how far the result
  travels; hours and size do not count. Work is `High` when it was delivered and customers or the team now live with it,
  or when it unblocked or decided something that mattered. Once the result reaches that audience, proof of delivery
  such as a merged pull request or something published, sent or presented is enough, with no reaction needed. Desk work, routine
  updates that changed nothing, unlanded pieces and work closed with no outcome are not `High`, and a launch counts
  once on the to-do that put it live. For `Medium` and `Low`, or whenever `High` is unclear, it asks who would have
  noticed without it: nobody else is `Low`, one person or a small group such as a colleague or a small pilot is
  `Medium`, and customers or the team as a whole is `High`. Work that changed nothing or closed with no outcome is
  `Low`. It rates `Impact` when empty and re-checks it for 14 days on new evidence unless `Impact` is locked. When a
  source read in the run proves a colleague acted because of that work, it also records one `Moved:` line in `Field
  reasons` (headline, person, date, verbatim quote and link), even if `Impact` is locked.
- **Idempotent writes.** To-dos match by `External key`, meetings by event ID, roll-ups by day, and every `Events` row
  carries a deterministic `Action ID`, so a retried run creates no duplicates.
- **Areas by `covers`, lead person first.** It files each to-do to the area in `Settings` whose `covers` fits (`Other`
  only when none does, never creating an area or option), keeps open rows' `Area sticker` matching `Settings`, and copies
  that area's optional `team` from `Settings` into `Area team`, leaving `Area team` empty when the area has no team.
  `Area team` travels with `Area`, is never chosen by judgement or taken from a source, has no lock of its own, and stays
  unchanged when `Area` is locked. It also lists the lead person first in `People` (who asked, or whom the work is for or
  handed to) so Work's Person view groups under them.
- **Projects it most likely belongs to.** When `projects:` in `Settings` is empty it skips project filing at no cost.
  Otherwise it decides from what the row and run's reads already hold, filing each to-do under the one project in
  `Settings` it most likely belongs to on the balance of everything it can read, the way a colleague sorting a pile
  would. It weighs every sign together, stronger over weaker: the project named as what the work is for, its own ticket
  project, ticket id, repository or channel, a `Part of` or `Follows` link to a to-do in the project whose work it
  continues, and what the to-do is about against `covers`. A shared repository, team key or channel and a mere mention
  (a marketing piece about a feature, a meeting link, a sample doc) never decide on their own, though they count with a
  second sign. `Project` stays empty only when nothing really fits or two tie (there is no `Other`). Whenever the
  project's name (or an alias in `covers`) is not in `Title`, it writes `Project: <name>, <reason>` in `Field reasons`
  so you can check and correct it. `Project kind` travels with `Project` and needs no lock of its own; it never creates
  a project, never changes a `Project` set or locked by you or one that has left `projects:`, and revises or clears its
  own unlocked filing only when new evidence in a later run plainly points elsewhere (writing `Project: none, <reason>`
  when cleared so later runs skip it without new evidence).
- **Private matters stay in their source.** Hiring, HR, health, performance and passwords go into no to-do, draft or meeting prep.

## The seven steps

1. **Load the active window from Notion:** the time of the last run, open to-dos and those closed in the last 14 days,
   drafts, sessions, meetings and roll-ups. Two lists come out of it: the tickets and the waiting threads to re-read.
2. **Gather signals** from every enabled source, each read finished to its last page before the next step.
3. **Sync meetings and the daily roll-up:** upsert the calendar window into `Meetings` (marking focus blocks `Kind = Focus`), and finalise one roll-up row
   per past working day.
4. **Reconcile existing to-dos:** wake snoozes, return replies, mark what now waits, close finished work, rate and re-rate `Impact`, refresh
   linked tickets and pull requests, re-check priority, move suggested slots off meetings, fill missing sizing and
   (when `projects:` is non-empty, up to 20 open or 14-day done rows per run) empty unlocked `Project` (revising its
   own filings only on new evidence), and reopen what did not hold.
5. **Triage new items:** deduplicate, create new to-dos with state, sizing, area, project and dates, link or create meeting prep
   to-dos (only when you owe work), log work you finished unasked, and sync the personal Sheet.
6. **Prepare drafts:** check live state to retire stale drafts and keep at most one ready draft per kind per to-do,
   write `Brief`, `Decision`, `Prep` (meetings, reviews, reading, catch-up), `Reply`, `Nudge`, and `Email` drafts with
   facts inline, each naming where it goes and a bare link to what it answers, and write context-only meeting prep (full
   or one line, by what helps you walk in ready) directly to `Meetings.Prep`.
7. **Log the heartbeat** and print a short report.

## Readers and models

What a run costs is what it reads, and one context holding every source at once loses detail. When the session can
start subagents, the run makes its reads through **readers**: subagents that each make a few reads in full and hand back
one line per item under a fixed contract. Deciding and every write to Notion stay with the lead.

- **First run:** listing reads (the calendar, ticket states) go to the smallest model; meaning reads (finding an ask in
  prose) go to a mid-size one.
- **Every later run:** every reader runs on the smallest model.
- **The lead** runs on the task's model, Claude Opus 5.5 by default.

Measured: a normal run through readers costs about what Opus costs reading alone; the lead's own context is most of
the price. Figures and method: [research/run-cost-2026-12-08.md](research/run-cost-2026-12-08.md).

## The heartbeat and the coverage line

Each run ends by writing one `Automation run` row to `Events`. Its `What` holds the counts, then the coverage line:

```
+2 new, 5 updated, 0 wakes, 1 replies, 0 closed, 3 drafts, 0 source errors · read: slack 6/6 channels + dms + mentions + own; calendar 118 events (24 Nov–5 Jan); linear 4/4 tickets; notes 3; waiting threads 2/2
```

Full coverage is every enabled source read in full and `0 source errors`. A shortfall is written as it was, never
rounded up, with its cause under `errors`. The page's footer shows when the last run was and names a source it missed.
No alert is sent for a failed run; check the newest row when the page says the last run is old.

## Schedule

Weekdays at two times by default, in your timezone, written as one schedule line (`38 7,17 * * 1-5`). Set-up spreads
the minute by the length of your name so that many people's runs do not start together. Each run draws on your plan;
once a day is a fine choice, and the page promises no next run.

## Settings

The `Settings` block at the top of the template, filled by set-up and saved both in the task's instructions and on the
hub page. `/fetch:setup update` changes both together.

| Key | Default | Meaning |
| --- | --- | --- |
| `person.name`, `role`, `email`, `slack_handle`, `timezone` | from the interview | Who the run works for; `role` tells which asks are theirs |
| `person.working_hours` | `09:00-18:00` | Monday to Friday; bounds Urgent and suggested slots |
| `notion.*` | from set-up | The hub page and the six data sources |
| `sources.slack.enabled`, `user_id` | off (optional) | Searches mentions as `<@user_id>` when Slack is connected |
| `sources.slack.channels` | from the interview | Channels to watch, each `#name (channel ID)` |
| `sources.slack.review_channels` | `[]` | Busy channels where only threads involving you count |
| `sources.slack.maybe_channels` | `[]` | Channels whose asks start as `Maybe` |
| `sources.slack.watch_dms_and_mentions` | `true` | Read DMs, group DMs and mentions |
| `sources.slack.name_keywords` | `[]` | Names people call you without tagging you |
| `sources.slack.user_groups` | `[]` | User groups you belong to, each `Name (group ID)`; their tags start as `Maybe` |
| `sources.slack.key_people` | `[]` | Full names whose asks are always `High` |
| `sources.transcripts.enabled`, `kind`, `location_url` | off, `none` | Where meeting notes live: `notion_ai_meeting_notes` (needs a Notion plan with AI Meeting Notes), `notion_database`, `google_drive` or `none` |
| `sources.calendar.enabled`, `calendar_id` | off (optional), your email | Google Calendar read for the meeting window when connected |
| `sources.linear.enabled`, `team_keys`, `assignee` | off | Linear issues in those teams |
| `sources.github.enabled`, `username`, `repos` | off | Pull requests and issues in those repositories |
| `sources.work_gmail.enabled` | off | Turn on only when real asks arrive by email |
| `sources.personal_sheet.*` | off | The personal channel (below) |
| `sources.ashby.enabled` | off | Your own pending Ashby tasks of every category (`ashby:<task or interview event id>`) |
| `sources.hibob.enabled`, `tasks`, `leadership`, `leadership_titles` | off, `true`, `true`, `["CEO", "CTO", "VP of"]` | Your own open HiBob tasks (`hibob:<task id>`); leadership names and titles, only as key people |
| `sources.hubspot.enabled`, `deals` | off, `true` | HubSpot tasks assigned to you (`hubspot:task:<id>`); open deals you own that need a move (`hubspot:deal:<id>`) |
| `sources.other` | `[]` | Any other connected tool (Jira, Microsoft Teams, Outlook, Granola, etc.; an entry for Ashby, HiBob or HubSpot moves to its built-in), each with `name`, `enabled` (missing means on), `kind`, `scope` and read-only `read` instruction |
| `areas` | four examples | Your areas of work (what the work is for, never a kind of work), each with a drawable sticker from `area-pictures.md`, a `covers` line, and an optional `team` matching your edition's team name; `Other` last |
| `types` | eight defaults | The allowed `Type` options |
| `projects` | `[]` | Optional list of named projects with an end (`name`, `kind`, `covers`); empty skips project filing |
| `options.first_run_lookback_hours` | `48` | How far back a first run reads |
| `options.prepare_drafts` | `true` | Step 6 on or off |
| `options.draft_tone` | `""` | Optional tone guidance for `Prepared` drafts |
| `options.nudge_after_working_days` | `2` | When a waiting to-do gets a nudge draft |
| `options.log_own_work` | `true` | Record what you finished unasked as `Done` to-dos |
| `options.prep_lookahead_working_days` | `2` | How many working days ahead (in `working_hours`) a meeting gets prep |
| `options.open_todo_target` | `0` | Above 0, the report names the open to-dos beyond this many, oldest first |
| `options.team_pulse_people` | `[]` | Teammates whose work shared for review is listed in the week's first report |
| `options.own_rules` | `[]` | Standing rules added on top of the template's rules, one sentence each (where one clashes, the template rule stands; to narrow or change triage, edit the source's `scope` or the task's rule directly) |
| `setup.task_name`, `schedule`, `page_url`, `model` | `Fetch — Work Sync`, from the interview | Read by set-up and update; the run ignores this group |
| `setup.task_id` | `""` | Stored scheduled task ID once created, so set-up and update look it up directly |
| `setup.template_version` | `10` | The template version this copy is on; `/fetch:update` raises it |
| `setup.skipped` | `[]` | One-line list in `setup` of template change ids you chose not to take |

The interview offers optional customisation for `log_own_work`, `draft_tone` and `own_rules`; `prep_lookahead_working_days`, `open_todo_target` and `team_pulse_people` take their defaults unless asked ([OPEN.md](OPEN.md)).

## The personal channel (experimental)

For personal to-dos beside work ones: a second scheduled task on a personal Claude account
([automation-personal-template.md](../plugins/fetch/skills/setup/references/automation-personal-template.md)) reads
personal mail, calendars and task tools and writes one Google Sheet. The work automation reads that Sheet when
`sources.personal_sheet` is on, and keeps sensitive personal detail out of work Notion. It is off by default and has
not run in this design.
