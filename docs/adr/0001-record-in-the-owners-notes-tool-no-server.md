---
status: accepted
---

# The record lives in the owner's own Notion, and the page has no server

The page must show and edit a private record that a scheduled agent writes, and a Claude artifact can call its
owner's own connectors. So the record is six Notion databases under a private hub, and both the automation and the page
reach them only through the owner's Notion connector; Fetch runs no backend of its own, and Notion is the truth. Nothing
to host, no data leaves the owner's tools, and the owner can edit their to-dos in Notion directly.

## Consequences

- The page lives with Notion's SQL lag (seconds to about a minute), writes that cannot be conditional, and connector
  permission prompts. [ADR 0010](0010-the-page-saves-by-reading-first.md) is how it copes.
- Fetch is a Notion-only app. Supporting another store would mean a second adapter behind the record module's
  interface and a second set of automation instructions; nothing is built for that today.
