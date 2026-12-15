# Chosen sources

Follow only the sections the owner selected, including when adding a source later. Use the actual connector
for a test read. Keep unchosen sources off. Group optional questions and accept defaults together.

## Slack

Get the owner's Slack user ID. Find IDs for 3–8 relevant channels, including private channels the owner belongs to.
For any missing ID, ask them to copy Channel ID from the channel's About tab. Use `#name (C…)`.
Watch direct messages and mentions by default. Offer these optional lists together, empty by default.

- `review_channels` for busy channels where only their own threads matter.
- `maybe_channels` for group requests that should start as Maybe.
- `key_people` for a few people whose requests rate High, by full name.
- `name_keywords` for names used without a tag. Avoid common words.
- `user_groups` as `Name (S…)`. Search for the group handle and read a message tagging it.
  Use the ID from `<!subteam^S…>`. Leave unverified groups out and tell the owner.

## Calendar

Confirm Google `calendar_id` (default email) and read today's events. For another calendar use Other tools
below and disable the Google source. Without a calendar, explain which meeting features will be unavailable.

## Meeting notes

For chosen Notion AI Meeting Notes, check the last 14 days. Report count and location. If unavailable, empty
or rejected by the plan, skip retries. Explain that this needs a Notion plan with meeting notes.
Offer one Notion database (get its URL), Google Drive, another connected tool or no notes.
Use [transcripts-guide.md](./transcripts-guide.md) for the corresponding `transcripts` settings.
For scattered transcripts, recommend one future home. Verify at least one note or leave this source off
(`enabled: false`, `kind: "none"`) and offer the guide at handover.

## Other built-in sources

Confirm Linear teams and assignee, GitHub username and repositories, or work Gmail (off unless requested).

## Ashby, HiBob and HubSpot

Offer each one whose connector is connected. Each is read-only: never change a stage, property, note, feedback,
task or record. Test one read and report counts only, never a candidate's, colleague's or deal's detail.

- **Ashby:** count the owner's pending tasks. Write `ashby: { enabled: true }`.
- **HiBob:** count the owner's open tasks and the people whose title matches `leadership_titles`
  (default `["CEO", "CTO", "VP of"]`: a title that is one of these, or starts with one that ends in "of"). Read nothing else:
  HiBob's people data is sensitive. Write `enabled: true`, `tasks: true`, `leadership: true` and the titles. Leadership
  names only count as key people, never as to-dos; the owner may turn either part off.
- **HubSpot:** count the tasks assigned to the owner and, when they own deals, their open deals. Write
  `enabled: true` and `deals: true` (`deals: false` for someone who owns none).

A `sources.other` entry named `Ashby`, `HiBob`, `HiBob tasks` or `HubSpot` moves to the built-in: the built-in
takes the entry's `enabled` and the entry leaves `other`, so nothing is read twice. Two HiBob entries become one
`hibob` group, with only the parts the old entries read on (confirm with the owner). Keep their options in
To-dos.Source and Events.Tool.

## Other tools

For each other chosen connector that is not a built-in above, inspect the available read tools, agree on scope and run a test read.
Set `sources.other` entries with `name`, `enabled: true`, `kind` (chat, calendar, mail, tickets, code, notes or other), `scope` and a brief read-only
`read` instruction using the actual tools. Include the name in Phase 2's options.
