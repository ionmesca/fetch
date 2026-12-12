---
status: accepted
---

# A small page with its heavy files beside it

The publish tool makes an agent read a page before publishing it, and a page with its fonts, icons and code inside is
too large to read. So an owner's page is a small `index.html` (about 10 KB) holding only the layout and the owner's
config block, with the app files beside it; an update replaces the app files and leaves `index.html` alone. The page is
publishable and updatable by an agent, but its markup can never change for existing copies, so anything new must
arrive in the app files.

## Consequences

- Early copies were published as one file holding everything; an update cannot give those the new app files and has
  to say so. Whether to move them to the two-part shape is open.
