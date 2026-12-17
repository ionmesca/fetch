---
status: accepted
---

# The page saves a private draft on the owner's press, and never sends

> [0020](0020-the-page-sends-on-the-owners-press.md) replaces the part that says the page never sends. Saving a draft is
> as decided here.

Copying a prepared message, pasting it into Slack or Gmail and coming back to mark it sent was the one step of a reply
that the page could not take. On a `Reply`, `Nudge` or `Email` whose Prepared row holds a valid route (`Send to`), the
page now offers **Save draft**: on the person's press it puts the words, exactly as they stand in Notion, in the
person's own drafts in Slack or Gmail, through their own connector. It is a private draft in their own account, which
nobody else sees until they send it there themselves. The page never sends: sending from the page waits for a decision
of its own. The automation still sends nothing and saves no drafts ([0005](0005-the-automation-sends-nothing.md)): it
only writes where a message would go.

`Send to` is one JSON object the automation writes from ids, addresses and subjects it read in the source, and the
page reads it strictly (`app/record/send.mjs`): an unknown key, a missing field or one of the wrong type, a Slack route
whose conversation or thread is not the one its `Target URL` permalink names, or a route for another kind leaves the
draft Copy only. A `Target URL` alone never makes a route.

## Consequences

- The page's declaration names the draft tools only (Slack's `slack_send_message_draft`, Gmail's `create_draft`, each by
  the spelling the connector lists: with the app's name and `_` in front or without, as Notion's tools take `notion-`), so
  Claude asks the person before the page first uses each, and no send tool is in reach. Save draft shows only when a
  full listing of the declaration shows exactly one server for the app with the draft tool (or the page config names
  that server, which alone may be looked up by name): two accounts that could both be it, a listing that does not
  answer, a runtime that cannot list the declaration, or no valid route, and a draft keeps Copy. A page config may
  name the server, never another tool.
- A draft is saved once per press and never tried again on its own: one that does not answer may still land, so the
  page says it is not sure and points to the drafts rather than make a second.
- The press freezes the draft (its Prepared row), its words, its route and its account. An edit under way is saved
  first, and one that could not be saved blocks it; then the row is read once more, and the draft is saved only if it
  is still Ready and unexpired with those words and that route (its `Target URL` too), and the declaration is listed
  again for that account. Any change, or a Notion or listing that cannot say, stops it with nothing saved, and the card
  says so with Copy in reach. Mark sent then applies to the words saved, to that route,
  only; words or a route changed since ask to be saved or copied again.
- The route says when a message leaves the person's organisation (`outside`, written by the automation: another email
  domain, a personal mail domain, or a Slack conversation shared with another organisation; unknown counts as
  outside). The card shows it; in this decision it changes nothing else.
- A saved draft changes nothing in Notion. The person marks it sent, as after a copy, when they have sent it.
