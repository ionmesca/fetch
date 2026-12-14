---
status: accepted
---

# The page blocks private focus time only on the owner's press

The owner can reserve a plan or suggestion on their primary Google Calendar. Block this time starts five seconds
to undo. Escape, closing the panel or leaving cancels the hold. The page then checks the declared account, time,
open to-do and the latest meeting record before calling `create_event` once. The automation never writes to Google.

The event is private, busy Focus time, named after the to-do. Its description is “From Fetch”. It invites no one
and creates no conference. Google may decline new invitations into that time as it would for any focus time.
The page requests `declineOnlyNewConflictingInvitations` explicitly. Existing invitations must never be declined.

## Consequences

- Before dispatch the page keeps the attempt in its private store. An unclear answer requires the owner to check
  Google Calendar and say whether it was blocked. There is no cross-device lock or automatic retry.
- A confirmed event has an ID and a Google Calendar event link. The save queue writes both to the to-do and reads
  them back. Retry link only saves the association. The page has no delete tool or Undo after dispatch.
- The meeting record supplies the block's actual time. Only an aligned focus block is drawn as its planned to-do.
  Changing the plan in Fetch leaves the event linked. The owner changes or removes it in Google Calendar.
  Only confirmed cancellation or deletion clears the association.
- Before enabling the tool, verify the connector accepts the private visibility, primary calendar, busy Focus time,
  new-only decline mode and notification settings together. A stand-in can only check the request.
