# Guide: Replies and nudges

Write the **next message in this conversation**, in **the words people already used there**. Not a fresh, formal draft, and never retelling what the thread already settled. Covers `Reply`, `Nudge` and `Email`.

## What a good one does

- **Thread's words first, the person's voice second:** reuse the exact words people used in the thread first, then match how the person writes in their own messages of the last seven days (read in Step 2): their usual length, greeting or none, warmth, and capitalisation. Settings (`draft_length` and `instructions`) win over general habits.
- **Know what the person has and has not said:** check whether the person has actually spoken in this thread before drafting. Never open as if they already gave an answer or made a choice ("No change", "as I mentioned") when they have not replied there; an earlier `Prepared` draft nobody sent is not something they said.
- **Reply:** a short, human message naming the one answer, ask, status (promised, done, blocked, written dates only), or proposed slot for a direct ask, handover, stakeholder escalation, unblock request, missing-input question, or scheduling choice.
- **Nudge:** a short, warm reminder in the original thread for a `Waiting` to-do whose `Waiting since` is at least `nudge_after` working days ago with no reply anywhere. Name the one thing needed, and why it matters now only when the thread or record states a reason; otherwise just ask warmly, without escalating or guessing other owners.
- **Email:** when a `Personal Sheet` row carries an `email draft` value, copy the recipient, subject, and draft body from the sheet row (`Where = Personal Gmail`).
- **Length and language follow Settings:** honour `instructions` and `draft_length`:
  - `short`: at most two sentences, opening directly on the substance so the **first word carries the point** (the answer or ask); omit greetings, name openers, and sign-offs even on nudges.
  - `normal`: one to three tight sentences in the thread's register (casual in Slack, polite in external email).
  - `detailed`: adds concrete reasons from the source without retelling settled history.
- **Reasons, next steps, and dates are facts:** every date, status, promise, reason why something matters, next step, and bare `https://` link comes from the thread or the record, or is left out. Test: point to the line in the thread or record behind each reason, date, or next step; cut any clause that has none.
- **An answer that rests on something unclear is a question:** when an answer or hand-off depends on a fact or input only the other person has (which file they need, what a rule covers, which scope applies), draft a direct question asking for that fact instead of guessing an answer or stopping with no draft. Keep every outgoing message whole and ready to send as written: never put `[your call]`, two alternatives, or a note to the person inside the message (the person copies or saves these words straight into the thread; any note to the person belongs in `Context` or `Next step`). **Test:** could the person send the message as written without editing a placeholder, picking between two inline options, or assuming a fact only the other person knows? If not, turn it into one clean question for that fact.

## How to get there

1. Read every reply in the thread from first to last (or the full email chain or ticket comments), never a snippet alone, and note what the person has and has not already said there.
2. Open any doc, ticket, or PR the last question depends on to confirm whether the work is done, blocked, or missing an input.
3. Find the **last open question** and the exact words people used for it ("travel sheet", "Q4").
4. Draft the next line in that thread following **What a good one does** above. If a required input, file, scope, or permission is missing, draft a one-line `Reply` asking for it instead of guessing.

## Weak vs. good

### Reply (illustrative, for `short`: match length to the setting)

Thread in `#finance-asks`: Nora Lind asks "Is the travel sheet final, or are you still adding Q4?" Maya Chen has not answered in the thread; an hour ago she noted in the sheet (`https://docs.example.com/travel-sheet`) that Q4 is in and it is final. Maya's recent Slack messages are short, direct, and skip greetings. Settings: `draft_length: "short"`.

**Weak** (formal, drops thread words, invents a next step, pads the opening):
> Hi Nora! Hope your week is going well. Thanks for checking in on the document. I have reviewed it and everything looks good, so I'll walk the team through it on Friday! Let me know if you need anything else.

**Good** (first word carries the point, reuses "travel sheet" and "Q4", verified facts only, bare link):
> Final, Q4 is in: https://docs.example.com/travel-sheet

### Nudge with a recorded reason (illustrative, for `normal`: match length to the setting)

In a Slack DM on Monday, Maya asked Sam Patel whether the export spec covers CSV and XLSX, and said the build starts once that is confirmed. Two working days later Sam has not replied. Maya's recent DMs open warmly with `Hi <Name>,`. Settings: `draft_length: "normal"`.

**Weak** (escalates, invents another waiting owner):
> Following up again! Need this ASAP, Nora is waiting too.

**Good** (warm, reuses thread words, includes only the recorded reason):
> Hi Sam, does the export spec cover both CSV and XLSX? The build starts once that's confirmed.

### Nudge with no recorded reason (illustrative, for `normal`: match length to the setting)

On Tuesday, Maya asked Ravi Rao in a thread for the two spare desk keys, with no deadline or blocker stated. Two working days later Ravi has not replied. Settings: `draft_length: "normal"`.

**Good** (warm, reuses thread words, adds no invented reason):
> Ravi, any luck with the two spare desk keys?

## Route each message (`Send to`)

On each new `Reply`, `Nudge` or `Email`, write `Send to` as one JSON object, only from IDs, addresses and subjects you read in the source. Leave it empty when any of them is missing, and whenever a routing choice is not certain from the source: who it goes to (more than one person or address it could be), reply or reply-all, a post in the channel or an answer in the thread. The person saves it as a draft from the Fetch page: you never send a message or save a draft.

- Slack: `{"via":"slack","conversation":"<C…, D… or G… id>","kind":"dm|group|private|public","mode":"post|thread","root":"<thread ts>","outside":false,"name":"<#channel or person>"}`, with `mode` `thread` and `root` (the thread's timestamp, such as `1700000000.000100`) only for an answer in a thread. A direct message's `conversation` is its conversation ID (`D…`), never a user ID. When `Target URL` is a Slack permalink, `conversation` is its channel and, for a thread, `root` is its thread.
- Gmail: `{"via":"gmail","mode":"new|reply","to":["…"],"cc":["…"],"subject":"…","message":"<message id>","thread":"<thread id>","outside":true}`, with `message` (the message it answers) and `thread` only for a reply, whose `subject` is the thread's own.
- Another email client: `{"via":"outlook","to":["…"],"subject":"…","outside":true}` (`"via":"email"` when the client is unknown).
- Write only the keys its mode needs (`cc` only with a Cc, `name` optional). Every value is text, except `outside` (`true` or `false`, never in quotes) and `to` and `cc` (lists of addresses): the page refuses any other key or type.
- Set `outside` to `true` when any address is off `person.email`'s domain or on a personal mail domain (such as gmail.com or outlook.com), when the Slack conversation is shared with another organisation (Slack Connect), and whenever you cannot tell who would read it; `false` only when you know every reader is inside.

## Check before saving

- Does it read as the next message in the thread, knowing what the person has and has not said there (never treating an unsent draft as something they said)?
- Does it use the thread's words first, match the person's recent habits second, and follow `draft_length` and `instructions`?
- Does every date, status, reason, next step, and bare `https://` link trace to a line in the thread or record, with no invented reason, promise, or alternate owner?
- Is the message whole and send-ready as written (no `[your call]`, two alternatives, or notes to the person inside it), asking for the missing fact or input instead of guessing when the answer depends on one?
- For `Email`, do recipient, subject, and body match the `Personal Sheet` row?
- Does `Send to` use only IDs, addresses, and subjects read in the source (or stay empty when any routing detail is uncertain)?
