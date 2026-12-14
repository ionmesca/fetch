---
status: accepted
---

# The page blocks private busy time only on the owner's press

The owner can reserve a plan or suggestion on their primary Google Calendar. Block this time starts five seconds
to undo. Escape, closing the panel or leaving cancels the hold. The page then checks the declared account, time,
open to-do and the latest meeting record before calling `create_event` once. The automation never writes to Google.

The page offers this only when one declared account's input schema accepts the ordinary private busy event.
The title is the to-do's title and the description is “From Fetch”. No guests, conference or notifications.
It never declines an invitation. Focus time cannot guarantee that because the connector lacks auto-decline controls.
The busy check includes overlapping meetings, all-day busy rows and focus blocks as of the last run.
The page verifies status, privacy, availability and both times. On mismatch it points to the event for inspection.

## Consequences

- Before dispatch the page keeps the attempt in its private store. An unclear answer requires the owner to check
  Google Calendar and say whether it was blocked. There is no cross-device lock or automatic retry.
- A confirmed event has an ID and a Google Calendar event link. The save queue writes both to the to-do and reads
  them back. Retry link first reads the event by ID on the same account. If it cannot confirm the event it saves nothing. The page has no delete tool or Undo after dispatch.
- The meeting record supplies the block's actual time. Only an aligned focus block is drawn as its planned to-do.
  Changing the plan in Fetch leaves the event linked. The owner changes or removes it in Google Calendar.
  Only confirmed cancellation or deletion clears the association.
