---
status: accepted
---

# The page sends a message only on the owner's press, and only once they turned sending on

Saving a draft still left the owner to open Slack or Gmail and press Send there. The page now can send a prepared
`Reply`, `Nudge` or `Email` itself. This replaces the part of
[0016](0016-the-page-saves-drafts-on-the-owners-press.md) that says the page never sends. The rest of 0016 stands, and
the scheduled agent still sends nothing ([0005](0005-the-automation-sends-nothing.md)).

The risk is the scheduled agent. It reads messages from strangers and writes the words, the destination and the
`outside` mark of every draft. So nothing it can write may turn sending on, widen it, or call a destination inside.

## Who can turn it on

The switch (`off`, `inside`, `everyone`) and the company's email domains are kept in two places, and the narrower of
the two counts. One is the browser's own storage on each device, which nothing but the page on that device can write.
The other is the page's per-viewer database (`data/users/<id>/send`), so Off on one device stops the others. Neither
is in Notion. The page writes them only when the owner changes them in its Settings dialog and ignores any such line
on the Settings page. A missing, unread or odd value is Off, and both are read again right before each send. A device
that reads a narrower choice from the database keeps it as its own, so widening the database later turns nothing back
on there. After Off on one device, each of the others is turned on again by hand.

The scheduled agent holds connectors for Notion and its sources, which reach neither place. A Claude session with the
artifact tools could write the database, perhaps talked into it by text it read. That alone turns nothing on, and the
page never offers what it finds there: a device stays off until the owner chooses there and types the domains. Set-up
must not give the scheduled task the artifact tools, since they can also replace the page's code.

Turning it on takes two acts in two places. The page's declaration holds no send tool until the owner asks for it
through set-up or `/fetch:update`, and Claude asks the owner before the page first uses the connector. Then the owner
picks a choice on the page. Either one alone sends nothing.

## Who decides that a message is inside

The page, from what it can check itself. `outside` in `Send to` never makes a message inside.

- **Email.** Inside when every To and Cc address is on a domain the owner confirmed, matched whole (a subdomain is
  another domain). The addresses decide alone, since the agent knows one company domain and the owner may confirm
  more. Personal mail domains cannot be confirmed. An address with anything but plain ASCII is not sent.
- **A Slack channel.** Inside only when a list the page reads live, of the owner's channels not shared outside Slack's
  own organisation, holds that channel's ID, and the list of shared ones does not. The page asks for IDs alone,
  because a name list also carries topics that anyone in a channel can write. A channel in the list of shared ones is
  outside, and is never sent to: Slack's connector says it cannot post there.
- **A Slack direct message.** Inside only when it is not shared outside, the other person is a full member and not a
  guest, and their email is on a confirmed domain. A field found twice in their profile counts as unknown, since
  people write parts of it themselves.
- `outside` in the route still makes any Slack message outside. Group messages are unknown.
- Anything else is unknown: a hidden email, a bot, an answer from Slack that does not read. With `inside`, unknown gets
  Save draft. With `everyone` it gets a review that says **Can't confirm who this reaches**, then **Send anyway**: the
  owner chose to send outside too, so doubt costs them a second look, not the send. A name the
  page did not read itself is shown as **Not confirmed**.
- An ID that Slack's complete lists do not hold, or hold under another name, is no doubt but a wrong draft. It keeps Save
  draft with any choice, so a stranger's words cannot aim a message at one channel under the name of another.

## What the owner sees

The card shows where the message goes as the page checked it: each address in To and Cc, or the conversation's name
from the live read, never only the agent's name for it. A draft that can be sent is shown whole, not folded. What is
sent is what the card last drew. If the draft changed behind it, nothing goes. A Slack message holding a group mention
or a link with its own label would not read there as it does on the card, so it keeps Save draft. Slack's connector
adds "Sent using Claude" under each message, and the card shows that line.

Inside takes one press and a five-second hold with Undo. Outside is offered only with `everyone`, and takes a review
first. Leaving the to-do, Escape, closing the page or a hold that runs late sends nothing. Enter in the walk never
sends.

One button goes through a send, in one place and at one width: **Send**, **Undo**, **Sending**, **Sent**. Words stand
beside it only when the owner has something to do. What the page checks is its own business, so it has no state of its
own. Nothing around the card moves while the owner stays on it. The waiting line shows when they come back.

## One call

During the hold the page reads the choice, the draft, the to-do, the declaration and (Slack) the conversation again.
Any difference stops the send there and then. These reads change nothing, and they count for 15 seconds. After the hold
the page takes a short lease on that draft in its own database, notes the attempt there and marks the draft `Sending` in
Notion. It then reads the draft and the to-do once more, unchanged from what it checked, and the choice last of all.
Then it calls the send tool once and never repeats it. A draft with an attempt that is open or sent is never sent again, whatever Notion says of it. A run can
also write a second draft of a message that went, so a Reply or Email on a to-do already Waiting keeps Save draft.

Email uses `send_message` with every address given. Gmail's `reply` picks recipients itself when Cc is left out, so
the page never uses it. An answer in a thread names the thread (`replyThreadId`), never the message, because Gmail can
add the message it answers to the body.

- **Sent.** The answer holds the message's ID or link. The to-do waits on the recipient, the draft is `Used`, and an
  `Events` row links the message. If Notion refuses that, **Update Fetch** writes the record and never sends.
- **Refused.** The error's code says the call never ran. The draft is `Ready` again. An error's words prove nothing.
- **Unclear.** Anything else. The draft stays `Sending` on every device. The card gives a link to check, built from
  the route, then asks **Sent** or **Not sent**. It asks only once the call can no longer land. The page making the
  call keeps its lease until the call ends, however long Claude's permission question stays open, and no other page
  can answer while it does. It gives the lease back as soon as nothing is under way.

## Consequences

- The record gains one option, `Sending`, on `Prepared.State`. A copy without it cannot mark a draft, so it cannot
  send.
- The lease is there for two tabs. It covers two devices too in practice, though the page does not promise that.
- The proof in Slack is the connector's own text, read strictly. If its wording changes, Slack messages keep Save
  draft, or with `everyone` go after a review.
- A company address can still reach someone outside, through a group or a forward, and a Slack channel can have
  guests. The page cannot see either.
- A sent message has no Undo.
