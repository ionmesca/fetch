---
status: accepted
---

# The automation's instructions live on a Notion page, and the task holds a pointer

A cloud scheduled task refuses instructions over 65,536 bytes ("prompt is 71839 bytes; the limit is 65536 bytes;
shorten it to under 60000 bytes"). Version 10's template is 68,478 bytes before set-up fills it in, so no copy of it can
be saved to a task, and every rule added makes that worse. On 15 December 2026 the instructions moved to Notion.

Set-up writes the filled-in template, Settings included, to a private child page of the hub, `Fetch instructions (do
not edit)`, and stores its link as `setup.instructions_url` in both Settings blocks. The scheduled task holds only the
[pointer](../../plugins/fetch/skills/setup/references/automation-pointer.md), about 1,400 bytes: fetch that page, go on
only when its parent is the hub, nothing in the fetch was truncated or left out, and it ends with the line
`End of Fetch instructions, version <N>.`, then follow it. When a check fails, the run changes nothing but one
`Automation run` row naming the failure, which the page shows as a missed read. Only that page is instruction; the
rest of the hub and of Notion stays material, as every source is.

`/fetch:update` merges its byte-exact Before and After pairs into that text, so the page has to give it back byte for
byte. It holds the text in code blocks of plain text: whole lines, about 1,800 characters a block, never starting or ending
with an empty line; the Settings block is a `yaml` block of its own. `scripts/instructions-page.py` splits the text into that
body and joins a fetched page back, and set-up and update compare what they read back with what they wrote, by script,
before they go on. An update now writes the page and leaves the task alone. An older copy moves once, through change
`10-39`: the page first, at any length, then the pointer in the task.

## Considered Options

- **Shorten the template under the limit.** Rejected as the answer, kept as a habit: every release adds rules, owners
  add their own, and the limit would cap what Fetch can do. The pointer leaves the length to Notion.
- **Settings only on the hub, the rules in the plugin.** A run cannot read the plugin, and an owner's own edits to the
  rules would have nowhere to live.
- **A file attached to the hub.** Byte-exact, but whether a scheduled run's Notion connector can read an attachment is
  unproven, and the owner could not read or check it in place.
- **Plain Notion text instead of code blocks.** Rejected: Notion rewrites lists, numbering, escapes and links, so
  Before and After pairs would stop matching.

## Consequences

- **Anyone who can edit the instructions page can change what Fetch does,** with the owner's connectors, on every run.
  The page is as private as the hub it sits under, and set-up and update check that privacy as they check the hub's.
  The pointer refuses a page that is not the hub's child, so a moved or copied page is not followed. It cannot tell an
  edit by the owner from an edit by someone the hub was shared with: keep the hub private.
- An owner who edits the page by hand changes their automation, as editing the task did. A malformed edit (a broken
  block, a lost end line) stops runs with a heartbeat that says so, rather than running half the instructions.
- A run reads one more page before it starts. The task's model, schedule and connections stay on the task.
- The Notion round trip of code blocks is checked on every write; a write that does not read back exactly stops
  set-up or update before anything depends on it.
