# Guide: Briefs

Covers `Brief` for a `Not started` or `In flight` to-do with `Who can do it = Agent` (fix, research, draft, asset, feedback pass, or automated findings).

## What a good one does

A brief serves two readers with opposite context:

- **The person** shares the background, so one or two lines remind them what this is without retelling what they already know.
- **The agent** starts with **no memory of this run** and cannot reopen the thread. Every fact, symptom, number, error, numbered item or finding with its location, gathered data, prior rule, constraint, and bare `https://` URL goes inline.

Apply these principles from good agent writing:

- **Information hierarchy:** write the sections in order: **Goal** (one line naming who asked and what to produce), **Context** (1 to 2 line reminder), **Facts and first diagnosis** (inline facts co-located beside where they apply), **Output and constraints** (expected output and format, constraints, and access needed), and **Done when** (the concrete done criterion). Leave out any part with nothing in it (never write "none" or "nothing yet").
- **How the result comes back:** start **Output and constraints** with what the person wants to read first when the agent is done (such as a two-line answer or root cause up front, followed by the diff, findings, or ready draft), because the person is the one who acts on it.
- **Evidence vs. first diagnosis:** separate observed facts (numbers, symptoms, locations) from the **first diagnosis** (possible cause to verify). Never state a guess as confirmed.
- **Positive instructions over bare negation:** say what to produce, cite, and verify; keep prohibitions for hard boundaries (read-only, no live publish, do not send), paired with why.
- **A brief asks for what was asked:** ask for a fix, diff, or passing test only when the source asks for one. Match the output and concrete done criterion to the ask: an investigation is done when the agent returns the observed evidence with locations, the likely cause and how sure it is (also when the first diagnosis turns out wrong or evidence is inconclusive), and the next check; a requested fix, draft, or asset ends with a concrete check on that change. Always say what to do when a file, log, repo, or permission cannot be opened: stop there, name what lacked access, and return what was verified rather than guessing or stalling. **Test:** check every requested deliverable and done condition against the source ask; cut any fix, diff, or passing test nobody asked for, and confirm the agent can finish honestly if the first diagnosis fails or a link cannot be opened.
- **Checkable done criterion:** end with that concrete, checkable finish condition, never a vague ending ("investigate and report back") or effort boosters ("be thorough", "CRITICAL").
- **Settings:** honour `instructions` and `draft_length`. Keep every inline fact, bare URL, constraint, and done criterion at every length; `draft_length` changes only the words around them (`short` tightens prose; `detailed` adds fuller context from the source).

## How to get there

1. Read the full thread, ticket, PR, or doc to its end, plus linked sources the agent must inspect.
2. Pull out every fact the agent cannot infer from those sources.
3. If a required input, file, or permission is missing so no honest first pass is possible, write a one-line `Reply` asking for it instead of a `Brief`.
4. Write the brief in the section order above, keeping every fact inline and leaving out any empty part.

## Weak vs. good (illustrative, for `normal`: match length to the setting)

Sam Patel reports in `#mobile` (`https://slack.example.com/archives/C01MOB/p1700000001`, ticket `https://linear.example.com/team/issue/MOB-214`) that photos added from a phone show sideways in the app, while the same 5 photos added from a computer are upright (`https://files.example.com/sideways-photos`). He suspects the app drops the rotation stored in the file and asks "can you tell me what is going on, and change nothing live?"

**Weak** (demands an unasked fix and test, points at thread, effort booster, no fallback for a wrong theory or missing access):
> Look into the photo bug Sam mentioned in Slack. Fix the rotation drop so all 5 photos come out upright in a test, and be very thorough!

**Good** (asks only for the investigation Sam asked for, one-line goal, short reminder, facts vs. first diagnosis, return format for the person, missing-access fallback, checkable done criterion that works even if the theory fails):
> **Goal:** Find out why photos added from a phone show sideways, to answer Sam Patel's question in `#mobile` (return findings to the person to review; change nothing and post nothing).
>
> **Context:** Sam reported it in `#mobile` (https://slack.example.com/archives/C01MOB/p1700000001) and asked what is going on, changing nothing live.
>
> **Facts and first diagnosis:**
> - Observed: 5 photos added from a phone show sideways; the same 5 added from a computer are upright. Files: https://files.example.com/sideways-photos
> - First diagnosis (verify or rule out): the upload from a phone may drop the rotation stored in the file.
> - Ticket: https://linear.example.com/team/issue/MOB-214
>
> **Output and constraints:**
> - Return first: a two-line summary of the likely cause, how sure it is, and the next check for the person to review, followed by the cited file paths, line numbers, or logs that show it (or rule out the rotation theory).
> - Investigation only, read-only: write no fix or diff, change no live data, push no code, and post nothing to Slack (Sam asked what is going on, not for a change).
> - If a repo, log, or sample photo cannot be opened, stop there, name what lacked access, and return what you could verify.
>
> **Done when:** the phone and computer upload paths are compared with cited evidence, the likely cause and confidence are stated (including if the rotation theory turns out wrong or evidence is inconclusive), and the next check is named, or missing access is reported with what was verified.

## Check before saving

- Can an agent with zero memory of this run work without reopening any thread, with every fact, location, constraint (with its why), access need, and bare `https://` URL inline?
- Does it open with a one-line goal and 1 to 2 line reminder, leave out empty parts, and state what the person reads first when the agent is done?
- Are observed facts separated from the first diagnosis?
- Does it ask only for what the source asked (no unasked fix, diff, or passing test on an investigation), with a concrete done criterion and missing-access fallback that still let the agent finish honestly if the first diagnosis fails, and no effort boosters?
