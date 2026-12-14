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
- The page may send a prepared message on the person's own press ([0015](0015-the-page-sends-on-the-owners-press.md)); the
  automation still never does.
