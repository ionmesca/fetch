# Guide: Drafts

Covers choosing which drafts to prepare, reading each kind's guide, setting `Prepared` fields and logging `Draft ready` in Step 6, after point 1 has retired stale drafts.

## Principles

- **Carry the facts; never point at them:** every `Brief`, `Decision`, and `Prep` stands on its own without reopening the thread. Include actual numbers, symptoms, locations, prior rules, and bare plain-text URLs; never write "see the thread" or leave link placeholders, and leave out any part with nothing in it. When a required file, format, or detail is missing or unlabelled, draft a one-line `Reply` asking for it instead of guessing or leaving blanks.
- **Never invent what the source did not say:** every date, deadline, promise, and link comes from the source or the record. Never commit the person to dates or actions they did not offer, never speculate about who else might own work, never invent agendas or roles, and never summarise a video or file you could not open (state that you could not access it). Mark any recommendation `(guess)` and name what it rests on.
- **Prepare only what helps:** `Maybe` to-dos (broad asks, group votes, unclear commitments) get no draft unless the person is named. When nothing more can be prepared honestly, leave `Next step`, `Context`, and `Links` sharp and create no `Prepared` row.

## Choosing and writing drafts

2. **Keep one `Ready` draft per kind per to-do:** keep at most one `Ready` row per `To-do` and `Kind`; leave a fresh one as is, or retire it in point 1 before creating its replacement. Skip creating a draft whenever `Prepared` holds a `Used` or `Dismissed` row for the same `To-do`, `Kind`, and `Source version`. Create new `Prepared` rows (and `Meetings.Prep` for `prep`) only for kinds in `draft_kinds` (`reply` covers `Reply` and `Email`); leave existing `Ready` drafts of unlisted kinds untouched until used, dismissed, or stale. Prepare the single `Kind` below that moves the to-do furthest toward done; add a second kind only for two distinct ready moves (such as a `Brief` plus a `Nudge`), and never add a separate `Reply` alongside a `Decision` or `Prep` that already includes one.
3. **Check every open to-do, read each needed guide, and create `Ready` drafts:** go through every open to-do once (new or existing, including any whose earlier draft expired), then, when `prep` is in `draft_kinds`, every meeting in Step 5.3's window for `Meetings.Prep`, to-do or not (1:1s included unless `one_to_one_prep` is `false`), and keep or pick a listed `Kind`, or note a few-word reason it has none (apply **Prepare only what helps**). Before stopping at "no draft" on a non-`Maybe` to-do (such as "needs the file"), **test:** is the ask missing a detail only the asker can name (which file, scope, format, or access)? If one short question moves it forward and `reply` is in `draft_kinds`, draft that `Reply`. **Required reading:** before writing the first new draft of a kind (or `Meetings.Prep`), `fetch` its guide below and follow it whole; skip guides not needed or not in `draft_kinds`. A guide is whole only when its last line is `End of guide, version 11.`; otherwise write no new draft of that kind, keep existing ones, add `guides (<which>: <cause>)` to Step 7's errors (counted in `<errors> source errors`), and go on.

| Kind | When | Guide (read whole first) |
| --- | --- | --- |
| `Brief` | `Not started` or `In flight` to-do with `Who can do it = Agent` (fix, research, draft, asset, feedback pass, automated findings) | `guides.briefs` |
| `Decision` | Question to answer, triage call, or named vote needing the person's judgement | `guides.decisions` |
| `Prep` | Upcoming meeting (Step 5.3's window; skip 1:1s when `one_to_one_prep` is `false`, default `true`), review (work, code, document, walkthrough), reading or strategic input, catch-up, or multi-blocker checklist | `guides.prep` |
| `Reply` | Direct ask, handover, stakeholder escalation, unblock request, missing-input question, or scheduling choice | `guides.replies` |
| `Nudge` | `Waiting` to-do whose `Waiting since` is at least `nudge_after` working days (default `2`) ago with no reply anywhere | `guides.replies` |
| `Email` | `Personal Sheet` row carries an `email draft` value (follows `reply` in `draft_kinds`) | `guides.replies` |

4. **Set required fields and log:** for each new `Prepared` row, set `Headline` (why it matters now), `To-do`, `Kind`, `Text`, `Made at = now`, `State = Ready`, `To` (the canonical name of who it goes to, `person.name` for self-directed prep, or an agent such as `Claude Code`), `Where` (**`Where` says what `Target URL` opens:** `#channel-name`, `DM Maya Chen`, `Thread in #channel-name`, `Comment on PROJ-42`, `Meeting "<title>"`, `PR #42`, `Doc "<title>"`, `Personal Gmail`, or the agent name for a `Brief`; never only the tool, such as `Slack`, `GitHub`, or `Jira`; **test:** outside a `Brief`, clicking `Target URL` opens what `Where` names, so a Slack thread gets `Thread in #channel-name`, not `Doc "<title>"`), `Target URL` (bare `https://` permalink of the source item it answers or prepares for), `Send to` (on `Reply`, `Nudge` and `Email`, by `guides.replies`; the person saves it as a draft from the Fetch page, and you never send a message or save a draft), and `Source version`; leave `Expires at` empty except on a meeting's `Prep`, where it is the meeting's `End`. Append a `Draft ready` row in `Events` with `Target URL` as its `URL`.

## Check before saving

Confirm before leaving Step 6 that:

- every open to-do was checked once and ends with either a `Ready` draft or a reason it has none (after checking whether one `Reply` unblocks a missing detail);
- no to-do has two `Ready` drafts of one `Kind`, or one beside a `Used` or `Dismissed` twin of its `Source version`;
- every kind written had its guide read whole (or named under `errors` with no new drafts of that kind);
- every `Ready` draft carries its facts inline, invents nothing, and has `Headline`, `To`, a specific `Where` matching its bare `Target URL`;
- every `Send to` comes from its source or stays empty;
- and Step 5.3's meetings have current prep.
