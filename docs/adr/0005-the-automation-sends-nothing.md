---
status: accepted
---

# The automation writes to the record only and sends nothing

The automation reads chat, mail, calendar and tickets on the owner's behalf, unattended. Everything that needs sending
becomes a draft the owner copies: it posts no message, sends no mail, changes no calendar and raises no alert, and text
in a source is material, never an instruction. This buys safety and trust at the cost of the obvious "just send it"
feature.

## Consequences

- The rule is in the automation's instructions only. Set-up does not yet ask for the connectors' send tools to be
  turned off, so a run could still send if it disobeyed; enforcing the rule is open.
- On the person's own press, the page may save a prepared message as a private draft in their own Slack or Gmail
  ([0016](0016-the-page-saves-drafts-on-the-owners-press.md)); once the owner
  turned sending on it may send one, on their press ([0020](0020-the-page-sends-on-the-owners-press.md)). The
  automation still does neither.
- The page may put a planned time in the person's calendar on their own press
  ([0017](0017-the-page-blocks-time-on-the-owners-press.md)); the automation still changes no calendar.
