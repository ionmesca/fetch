# Settings page

Copy the text below the line into the private `Settings` child page of the `Fetch` hub, with nothing after the `yaml` code block.

---

Change these on your Fetch page, or here. Fetch reads them at every run.

```yaml
role: "Product designer, Growth"
hours: "09:00-18:00"
draft_kinds: ["reply","nudge","brief","decision","prep"]
draft_length: "normal"
nudge_after: 2
prep_lookahead: 2
one_to_one_prep: true
key_people: []
team_asks: "maybe"
log_finished: "everything"
slack_channels: ["#team-updates (C0123ABCD)"]
review_channels: []
maybe_channels: []
name_keywords: []
user_groups: []
open_todo_target: 0
team_pulse_people: []
first_run_lookback_hours: 48
instructions: ""
areas:
  - {"name":"Product","sticker":"🧭","covers":"product direction, features, launches and customer feedback","team":""}
  - {"name":"Operations","sticker":"⚙️","covers":"process, tooling, vendors and day-to-day running","team":""}
  - {"name":"Team","sticker":"👥","covers":"hiring, onboarding, 1:1s and team health","team":""}
  - {"name":"Other","sticker":"📁","covers":"one-offs that fit nowhere else","team":""}
types:
  - {"name":"Deep work","covers":"focused solo creation: designing, coding, researching, analysing or drafting specs"}
  - {"name":"Review","covers":"feedback, edits or sign-off on someone else's work"}
  - {"name":"Decision","covers":"a call or trade-off to make or get made"}
  - {"name":"Communication","covers":"messages, replies, updates, memos or announcements written for others"}
  - {"name":"Meeting prep","covers":"material, demos or talking points for an upcoming meeting"}
  - {"name":"Planning","covers":"scoping, roadmapping, sequencing or breaking down upcoming work"}
  - {"name":"Admin","covers":"access, forms, expenses, bookings, scheduling and routine housekeeping"}
  - {"name":"Automation","covers":"building or tuning scripts, workflows, prompts or agent setups"}
projects: []
```

## What each key does (for set-up)

Keep the `Settings` page to top-level keys only: every value is valid JSON on the key's own line, except `areas`, `types` and `projects`, which hold one `  - {JSON object}` line per entry. A missing key or an unoffered value falls back to Fetch's default above; unknown keys are kept and ignored.

### Settings page keys

- `role`: the person's role and team (e.g. `"Product designer, Growth"`); tells Fetch which asks are theirs to do.
- `hours`: weekday working hours, Monday to Friday, in the person's timezone (`"HH:MM-HH:MM"`, default `"09:00-18:00"`).
- `draft_kinds`: which draft kinds Fetch prepares, any subset of `"reply"`, `"nudge"`, `"brief"`, `"decision"`, `"prep"` (`"reply"` covers `Reply` and `Email`; default all; `[]` prepares no new drafts, while stale ones still expire from template 13 on, replacing `prepare_drafts: false`).
- `draft_length`: `"short"` (tighter wording; for replies and nudges, at most two sentences with the first word carrying the point; briefs, decisions and prep keep every fact), `"normal"` (default), or `"detailed"` (fuller context and reasons from the source).
- `nudge_after`: whole working days 1 to 5 before Fetch drafts a `Nudge` on a `Waiting` to-do (default `2`).
- `prep_lookahead`: whole working days 1 to 5 inside `hours` ahead that Fetch prepares meetings (default `2`).
- `one_to_one_prep`: `true` (default) prepares 1:1 meetings; `false` writes no prep for them.
- `key_people`: full names of colleagues whose asks are always `High` priority; keep the list short.
- `team_asks`: `"maybe"` (default) starts asks to the person's team as `Maybe`; `"mine"` starts them as `Not started`.
- `log_finished`: `"everything"` (default) logs all unasked and settled finished work as `Done` to-dos; `"shipped_or_decided"` logs only shipped work and decisions; `"off"` creates no new `Done` to-dos for finished work.
- `slack_channels`: channels to watch for asks, decisions and threads, each as `"#name (channel ID)"` (a bare `"#name"` without an ID is resolved by name at run time).
- `review_channels`: busy channels where only threads mentioning or involving the person, or asking for their role's review, count (same form as `slack_channels`).
- `maybe_channels`: channels whose asks start as `Maybe`, such as feedback or request queues (same form as `slack_channels`).
- `name_keywords`: names colleagues call the person without tagging them (e.g. `["Maya"]`); leave empty when the name is a common word.
- `user_groups`: Slack user groups the person belongs to, each as `"Name (group ID)"` (e.g. `["Design team (S0123ABCD)"]`); a message tagging one starts as `Maybe`.
- `open_todo_target`: above `0`, the run report names the oldest open to-dos beyond this count (default `0`).
- `team_pulse_people`: teammates whose work shared for review is listed in the week's first run report (never turned into to-dos).
- `first_run_lookback_hours`: hours to look back on a first run when no earlier heartbeat exists (default `48`).
- `instructions`: one JSON string of the person's own standing sentences (line breaks as `\n`), covering tone and personal judgement rules (replaces `draft_tone` and `own_rules`).
- `areas`: what the work is for (never a kind of work); each entry holds `name`, `sticker` (from `area-pictures.md`), `covers` and optional `team`, plus `"was":"Old name"` after a rename until no to-do holds the old name (moves locked `Area` rows too).
- `types`: activities matching `To-dos.Type`; each entry holds `name` and `covers` (bare strings still work).
- `projects`: optional named projects with an end; each entry holds `name`, `kind` (free text: `Epic`, `Goal`, `Roadmap item`, `Project`) and `covers` (what belongs, plus aliases, ticket project, or a dedicated repo, team or channel), e.g. `{"name":"Table component","kind":"Epic","covers":"redesigning the data table, sorting, filtering and migration off the old grid; Linear project Table, #proj-table"}` or `{"name":"Site relaunch","kind":"Roadmap item","covers":"new marketing site, homepage copy, pricing page and launch cutover; org/site-relaunch"}`.

### Task Settings keys (kept in the scheduled task)

- `person`: `name` (e.g. `Maya Chen`), `email` (e.g. `maya@example.com`), `slack_handle` (optional, e.g. `@maya`; leave `""` when Slack is off), `timezone` (IANA timezone, e.g. `Europe/Zurich`).
- `notion`: `hub_page_url`, `settings_page_url`, `guides` (`replies`, `briefs`, `decisions`, `prep`, `impact`, `reading`, `drafts` child page URLs) and the six database `*_ds_id` data source IDs.
- `sources.slack`: `enabled` (set `true` when connected), `user_id` (e.g. `U0123ABCD`; mentions search by ID), `watch_dms_and_mentions` (`true` by default).
- `sources.transcripts`: `enabled` (`notion_ai_meeting_notes` needs a Notion plan with AI Meeting Notes), `kind` (`notion_ai_meeting_notes`, `notion_database`, `google_drive`, or `none`), `location_url` (URL for `notion_database` or `google_drive`, else `""`).
- `sources.calendar`: `enabled` (set `true` when Google Calendar is connected), `calendar_id` (usually the person's work email).
- `sources.linear`: `enabled`, `team_keys` (e.g. `["PROD", "ENG"]`), `assignee` (full name or email).
- `sources.github`: `enabled`, `username` (GitHub handle), `repos` (e.g. `["org/repo"]`).
- `sources.work_gmail`: `enabled` (leave `false` unless real action items arrive by email).
- `sources.personal_sheet`: `enabled` (`true` only if a personal agent writes a personal channel Sheet), `sheet_url`, `tasks_tab` (default `"Personal Tasks"`), `meetings_tab` (optional; leave `""` if unused).
- `sources.other`: optional list of other connected tools (e.g. Jira via Atlassian, Microsoft Teams, Outlook, Granola), each with `name` (added to `To-dos.Source` and `Events.Tool`), `kind` (`chat`, `calendar`, `mail`, `tickets`, `code`, `notes`, or `other`), `scope` and `read` (e.g. `name: "Jira"`, `kind: "tickets"`, `scope: "project PROJ, assigned to or mentioning Maya Chen"`, `read: "Read issues updated since since and every Jira ticket on the ticket list in full."`).
- `setup`: read by `/fetch:setup` and `/fetch:update` (the run itself ignores this group): `task_name`, `task_id` (stored once created), `schedule` (e.g. `Weekdays at 07:38 and 17:38, Europe/Zurich`; once a day is fine too), `page_url` (once published), `model`, `template_version` (`"11"`), and `skipped` (skipped update change IDs on one line, e.g. `["5-2", "page-at-6"]`).
