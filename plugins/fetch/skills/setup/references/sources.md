# Chosen sources

Follow only the sections the owner selected, including when adding a source later. Use the actual connector
for a test read. Keep unchosen sources off. Group optional questions and accept defaults together. When
adding a source to an existing task, attach its connector to the task in Phase 3 (not during the interview);
if this session's task tool cannot change connectors, follow [Task connectors](./manual-task.md#task-connectors).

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

## Other tools

For each other chosen connector, inspect the available read tools, agree on scope and run a test read.
Set `sources.other` entries with `name`, `kind` (chat, calendar, mail, tickets, code, notes or other),
`scope` and a brief read-only `read` instruction using the actual tools. Include the name in Phase 2's options.
