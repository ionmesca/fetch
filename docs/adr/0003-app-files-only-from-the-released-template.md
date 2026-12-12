---
status: accepted
---

# App files are published only from the released template, checked by hash

The page reads and edits the owner's Notion, and any artifact can be republished by whoever holds its account with no
review. So set-up and update publish the app files only from the plugin's own folder after checking each against its
released hash, then read back what the page serves and check it again; a mismatch stops the publish, while a read-back
that cannot be made is reported and does not. Decided 9 December 2026 after a security review; it replaced copying the
heavy files by link from one shared template artifact.

## Consequences

- Every publish sends the app files (about 0.8 MB with the open brand) through an agent, and the read-back check cannot always run.
- A built app file is committed with its `SHA256SUMS`; a change to the app's source is not released until the files
  are rebuilt and the hashes with them.
