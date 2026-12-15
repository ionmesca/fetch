# Guide: Meeting prep

Covers `Prep` for upcoming meetings (Step 5.3's window: `prep_lookahead` working days of `hours`), reviews (work, code, document, walkthrough), reading or strategic input, catch-ups, and multi-blocker checklists.

## What a good one does

Carry only verified facts so the person can walk in or review without reopening threads or docs. Honour Settings (`draft_length`, `instructions`, `one_to_one_prep`): keep every verified fact, risk, decision, and bare `https://` URL at every length; `draft_length` changes only the words around them (`short`: fewest words per section, every fact kept; `detailed`: fuller context from the source). Leave out any section or part with nothing in it (never write "none" or "nothing yet"), and never invent agendas, roles, or summaries of unread files.

### Upcoming meetings

Write only facts from the invite, the previous occurrence's `Notes URL`, or linked docs, tickets, and threads, with **no time** (the calendar already shows it).

- **Write nothing** for a broadcast (a big or hidden guest list where the person has no part), a recurring sync with nothing new, a 1:1 when `one_to_one_prep` is `false`, or any meeting with no facts beyond its title, join link, or an empty "Agenda".
- **Full prep:** in `Prepared` (on its to-do) when the person is assigned work (present, review, decide, bring material), and in `Meetings.Prep` for a meeting with outside people or a one-off with a goal, doc, ticket, or thread. Use blank-line sections with the exact bare headings `About`, `Read first` (`Label | https://…`), `What to know`, and `Bring`.
- **One line** in `Meetings.Prep`, no heading: for a 1:1 (one other person on a complete guest list, with `one_to_one_prep` `true`: oldest open item with them, else last agreement) or a recurring sync with news (a decision or ask in the last notes, even if missed, or a linked change).
- Leave an unchanged `Meetings.Prep` as written, which keeps its read state; clear it at `End`, when declined, or when superseded or obsolete.

### Reviews, reading, catch-ups, and blockers

- **Review (work, code, document, walkthrough):** what was shared and when, the **specific question asked** (often narrower than "thoughts?"), what changed, checks against known rules or automated findings (document gaps against recent work; walkthrough timestamps if accessible, else note it is unread), and, only when a skeleton fits the specific question asked, a neutral reply skeleton with `[your call]` slots.
- **A reply skeleton never assumes a finding:** leave out any skeleton when the file or walkthrough could not be opened or there is no specific question to scaffold, and keep every slot neutral to the outcome (never pre-write "One thing to change: …", "Looks good", or an assumed approval or rejection). **Test:** would the skeleton still fit if the person finds zero changes needed, or major changes needed? If not, make it neutral or drop it.
- **Reading or strategic input:** linked docs with key claims, area affected, deadline, and expected format.
- **Catch-up:** notes or recording link and the decision.
- **Multi-blocker checklist:** numbered blockers with owner and bare link.

## How to get there

1. For meetings, read the invite (attendees, guest-list completeness, organizer, description, attachments, links) and the previous occurrence's `Notes URL` (by series ID); decide nothing, one line, or full prep first.
2. For reviews, reading, catch-ups, or blockers, read the full thread and every linked doc, ticket, or PR to its end; note honestly any file or video you could not open.

## Weak vs. good (illustrative, for `normal`: match length to the setting)

Meetings: (1) "Pricing tier choice" with Maya Chen, Nora Lind, and Sam Patel; invite asks to choose Tier A or Tier B, and prior notes (`https://notes.example.com/pricing-1`) note Tier B requires billing migration. (2) "Company All-Hands", recurring broadcast with hidden guest list and no role for Maya.

**Weak** (invents agenda, includes time, writes filler for broadcast):
> **Pricing tier choice (14:00-15:00):** Align on pricing strategy and roadmap goals; bring thoughts on customer impact.
> **Company All-Hands:** Listen for updates and prepare questions.

**Good** (bare headings, known risk, bare link, no time, nothing for broadcast):
> About
> Choose between Tier A and Tier B pricing.
>
> Read first
> Prior pricing notes | https://notes.example.com/pricing-1
>
> What to know
> Prior notes flag that Tier B requires a billing migration.
>
> Bring
> Your choice between Tier A and Tier B.

*(No prep written for Company All-Hands.)*

## Check before saving

- Did broadcasts, empty recurring syncs, fact-free invites, and 1:1s (when `one_to_one_prep` is `false`) get no prep?
- Does full meeting prep use exact bare headings `About`, `Read first`, `What to know`, `Bring` with no time, and are all empty parts omitted?
- Are all facts, risks, and bare `https://` links grounded (kept at every `draft_length`), with unread files noted honestly?
- For reviews, does it name the specific question asked, and does any reply skeleton use neutral `[your call]` slots that assume no finding (omitting the skeleton when the item is unread or none helps)?
