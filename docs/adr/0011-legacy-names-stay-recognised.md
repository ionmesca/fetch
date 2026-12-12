---
status: accepted
---

# Names from Fetch's first life as Today stay recognised

Fetch was called Today until 8 December 2026, and existing copies carry that name in places Fetch cannot reach: hub and
scheduled-task titles, published pages and stored preferences. So set-up and update search for the new name and then
the old, reuse what they find, and offer a rename once; and the `TODAY_CONFIG` markers in a page, the `today-config`
and `today-people` ids, and the stored keys under `today` keep their names. No copy is orphaned, at the price of "Today"
living on in code where the domain word is now Fetch.

## Consequences

- Renaming any of these identifiers needs a migration that reads both names, and stored preferences on owners'
  devices would be lost once without one.
