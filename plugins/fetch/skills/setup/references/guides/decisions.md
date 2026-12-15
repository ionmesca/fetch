# Guide: Decisions

Covers `Decision` for a question to answer, triage call, or named vote needing the person's judgement.

## What a good one does

A good decision sheet lets the person read once, choose, and send the answer without reopening the thread:

- **One-line question or problem** naming the exact call at the top.
- **What each side wants and why:** every option with its trade-offs and **who favours which** (or current tally; for triage, include scope, impact, and existing tickets or fixes in flight). Never invent consensus.
- **What is already decided:** any prior decision, constraint, or rule that bounds the choice. Leave out this section (and any other part) when it has nothing in it: never write placeholder lines like `Already decided: nothing yet` or `none`.
- **Recommendation marked `(guess)`** with its factual basis, never presented as settled.
- **Ready-to-send answer:** a short draft reply stating that choice (or asking for the missing fact when the choice rests on one) in the person's voice and the thread's own words, matching its register (one line with the reason in the thread's words is a good model). Know what the person has and has not said in the thread before writing: never open as if they already spoke there ("No change", "as I mentioned") when they have not replied; an earlier `Prepared` draft nobody sent is not something they said. Never add a separate `Reply` alongside a `Decision`.
- **An answer that rests on something unclear is a question:** when the call depends on a fact only the other person has (such as what a rule covers or which scope applies), make the draft answer ask for that fact instead of guessing an answer. Keep the draft answer one whole outgoing message ready to send as written: put options, caveats, and notes to the person in the decision sheet above it, never `[your call]`, two alternatives, or a note to the person inside the outgoing words (the person copies or saves those words straight into the thread). **Test:** could the person send the draft answer as written without editing a placeholder, picking between two inline options, or assuming an unconfirmed fact? If not, rewrite it as one clean choice or one question for the missing fact.
- **Reasons and next steps are facts:** any reason, promise, date, or next step in the draft answer must come from the thread or the record, or be left out. Test: point to the exact line in the thread or record behind each reason or next step; cut any clause that has none.
- **Self-contained facts and Settings:** put every number, date, ticket, and bare `https://` URL inline. Honour `instructions` and `draft_length`, keeping every fact, side, trade-off, prior rule, and bare URL at every length; `draft_length` changes only the words around them and the draft answer (`short`: fewest words per section, and the answer in at most two sentences with the first word carrying the choice and no greeting or sign-off; `normal`: tight prose and a one-line answer; `detailed`: fuller context and reasons from the source).

## How to get there

1. Read the full thread, vote, or triage ticket to its end, plus linked docs or prior rules, noting what the person has and has not said there.
2. Separate what is already settled, what is still open, and who favours each option with their stated reason.
3. For triage, check existing tickets or fixes in flight.
4. Weigh options against prior rules and constraints to propose one recommendation marked `(guess)` with its basis, or name the missing fact only the other person has when the call rests on it.
5. Draft the ready-to-send answer as the next message in the thread, following **What a good one does** above.

## Weak vs. good (illustrative, for `normal`: match length to the setting)

In `#import-tools`, Nora Lind wants to switch the old importer off this week "so we stop fixing the same bug twice"; Ravi Rao wants to keep it one more month because "four customers still run it on the first". The support policy (`https://docs.example.com/support-policy`) promises 30 days' notice before a tool goes away, and nobody has given notice yet. Maya has not answered in the thread. Settings: `draft_length: "normal"`.

**Weak** (hides who wants what, invents consensus, omits `(guess)` and ready answer):
> The team is discussing when to switch off the old importer. There are good points on both sides and everyone seems mostly aligned on waiting, so you should confirm that in the channel.

**Good** (one-line question, each side and why, settled rule, marked `(guess)`, one-line answer in the thread's words):
> **Question:** Switch the old importer off this week, or keep it one more month?
>
> **Options and views:**
> - **This week (Nora Lind):** "we stop fixing the same bug twice"; four customers lose it without notice.
> - **One more month (Ravi Rao):** "four customers still run it on the first"; the same bug keeps getting fixed twice until then.
>
> **Already decided:** The support policy promises 30 days' notice (https://docs.example.com/support-policy), and nobody has given it yet.
>
> **Recommendation (guess):** One more month. The notice rule leaves no room for this week, and it covers the four customers.
>
> **Draft answer (for `#import-tools`):**
> One more month, four customers still run it on the first and they get 30 days' notice.

*(When no prior rule or decision applies, leave out **Already decided**.)*

## Check before saving

- Is the exact question stated in one line at the top, with every side's option, trade-off, and name (`who favours which`) accurate and no invented consensus?
- Is every empty section left out (no "nothing yet" or "none" placeholders), and every fact and bare `https://` URL kept at every `draft_length`?
- Is the recommendation marked `(guess)` with its basis?
- Does the ready-to-send answer reflect what the person has and has not said in the thread (never treating an unsent draft as something they said), with every reason, date, and next step traced to a line in the thread or record?
- Is the draft answer one whole outgoing message ready to send as written (no `[your call]`, two alternatives, or notes to the person inside it), asking for the missing fact when the choice rests on something only the other person knows?
