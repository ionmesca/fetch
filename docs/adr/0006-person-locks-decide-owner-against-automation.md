---
status: accepted
---

# Person locks decide who wins between owner and automation

The owner edits to-dos on the page and in Notion while the automation rewrites the same rows on every run. An owner's
edit on the page adds the field to the to-do's person locks, and the automation leaves locked fields alone, except for
three named events that may move a locked state: a reply while waiting, a snooze waking, and a reopen. This needs no
timestamps or merge logic, and it is deliberate that locks never expire.

## Consequences

- An edit made straight in Notion locks nothing unless the owner adds the lock, so the next run may overwrite it.
- A lock set long ago still holds; a field the owner once corrected is the owner's for good.
