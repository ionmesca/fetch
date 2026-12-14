---
status: accepted
---

# The page sends a prepared message only on the owner's press

Copying a draft, pasting it into Slack or Gmail and coming back to mark it sent was the one step of a prepared reply
that the page could not take. The page now offers two more buttons on a `Reply`, `Nudge` or `Email` whose Prepared row
says where it goes (`Send to`, or a Slack `Target URL`): **Send now**, which sends the words as they stand through the
person's own Slack or Gmail connector after a second press to confirm, and **Save draft**, which puts them in the
person's Slack or Gmail drafts to finish and send there. The automation still sends nothing
([0005](0005-the-automation-sends-nothing.md)): it only writes where a message would go.

## Consequences

- A send is the person's act, made in their name with their connector, the way a paste would be. The page sends once
  and never tries again on its own: a send that does not answer may still land, so it says to look in Slack or Gmail
  first.
- After a send, the to-do is marked sent as Mark sent marks it (the draft `Used`, waiting on the recipient), and its
  Events line says it was sent from the page. Undo puts the to-do and the draft back; it cannot take the message back.
- The page's declaration names the Slack and Gmail tools, so Claude asks the person before the page first uses each.
  Without them, or without a destination, a draft keeps Copy only.
- `Send to` holds ids the automation read from the source (a channel, a thread, a message, an address); a wrong one
  sends to the wrong place, so the automation leaves it empty rather than guess.
