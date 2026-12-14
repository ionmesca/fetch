---
status: accepted
---

# The page blocks a planned time in the calendar only on the owner's press

A time planned on the page (the person's own, or the one Plan ahead suggests) lived only in Fetch: the person's
calendar still showed the hour free, and others could book it. The page now offers **Block this time** beside a to-do's
plan while the time is ahead. A second press within a few seconds (Confirm in Google Calendar) makes one event through
the person's own Google Calendar connector (`create_event`): titled after the to-do, focus time, busy, with the to-do's
link in its description, nobody invited and nobody told: the person's act, with their connector, made once. The
automation still changes no calendar ([0005](0005-the-automation-sends-nothing.md)).

## Consequences

- Made, the time is the person's (`Plan set by = Person`, `Plan` locked) and the event's id and link are kept on the
  to-do (`Calendar block ID`, `Calendar block URL`). The page then offers the event, not the button, so a time is not
  blocked twice; a read that lags behind the write is held to it as every write is.
- The calendar's next read stores the event as a focus block (`Kind = Focus`). Its `Event ID` matches the to-do's
  `Calendar block ID`, so the page draws it once, as the to-do, and the automation leaves the to-do's plan alone. When
  the event is cancelled or deleted in the calendar, the automation clears the two properties and the page offers the
  time again.
- The page never changes or deletes the event. Moving or clearing the time lets the event go (the two properties are
  cleared, and the page says to move it in the calendar too); Undo puts the to-do back but not the event. An event the
  page let go is the person's focus time again.
- A press that does not answer may still have made the event: the page says to look in the calendar before pressing
  again. Without the connector in the page's declaration, the press says Google Calendar is not allowed for this page
  yet; the time stays planned on the page.
- The event is written in the config's `timezone` (the wall time of the slot as the reader's clock shows it) and goes
  to the connector's default calendar.
