---
status: accepted
---

# Keep the rules in the task and move choices and guides to private Notion pages

A cloud task refused a prompt above 65,536 bytes and asked for fewer than 60,000. The old template
already exceeded the limit before an owner filled it. A run still needs the safety rules, record addresses,
enabled sources and order of work even if Notion returns incomplete text.

The task keeps those rules and links to Settings and its guides under the verified hub. The owner edits choices in Settings.
The task reads that page first and each linked guide as needed for choosing and writing drafts, each draft kind and routing, impact, project filing and tool reads. Neither can
expand the task's authority. A missing Settings page stops the run with one heartbeat. A missing guide
blocks only the work it covers. Sharing any of these pages lets others see or influence the owner's work.

We adapted @bbinoy's code block script and tests in PR #35.
Plain Notion prose can change links and list formatting. Code blocks let [the update](0002-copies-are-owned-updates-are-offered-merges.md)
compare exact lines and preserve personal edits. Each guide ends with a version line so a partial fetch
can be detected. Settings uses one yaml block with JSON values so the page can change a single choice.

## Options considered

- **Shorten the task.** Earlier cuts weakened how it reads direct messages. Personal rules and later
  releases would still compete for the same space.
- **Move everything into Notion.** A short pointer gives the most room, but an edit or incomplete read
  could affect every rule, including safety and coverage.
- **Split drafts into a second task.** This adds scheduling, connector setup and a delay between finding
  work and preparing it. Two runs would have to agree about freshness.
- **Move choices and guides.** This keeps one run and one place for choices, at the cost of
  extra reads, a privacy check for each child and a size budget for the remaining task.

## Consequences

Set-up and update verify each direct child and read its text back before saving a task that relies on it.
An older copy takes all selected versions in memory first and switches in one save. Until then its
original task and hub block still work. Resume reuses the same pages. After a successful proving run
the old hub block goes away. An old task above 60,000 bytes cannot be restored by a new save.
[Live connector checks](../OPEN.md) remain necessary.
