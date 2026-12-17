# Checking Fetch's instructions

Shortening or moving instructions only helps when the owner still gets the same quality of work. Compare the last released copy against the proposed edit. Any deliberate behaviour change needs a stated reason and an updated expected result.

## Automated baseline

Run `node --test test/instructions*.test.mjs` (also included in `pnpm check`). It verifies packaged skill links, Settings keys, draft kinds, message route formats, progress `Moved:` evidence, heartbeat coverage parsing, `CHANGES.md` dependency order, task size, private child identity, value conversion and page text round trips. Automated tests cannot judge prose quality or guarantee that a model follows every instruction.

## Rehearsing with `pnpm rehearse`

`pnpm rehearse` runs the cases in `evals/` with a real model on two copies of the plugin, the released one (`main`, or `--base=<ref>`) and this checkout, with every connector played by a mock in `evals/mocks/` and no real account. It prints both side by side for comparison, runs a case that misses three more times, and fails only when this checkout misses a case in most of its runs (not when it merely scores below the released copy). Nothing in `evals/` ships.

- **When to run:** once when an instruction change is ready for review, and again before a merge or release (that last time with `--model=claude-opus-5-5`, the model people's task uses). It takes about two minutes and some dollars of usage, so never run it on every edit.
- **Flags:** `--only=<words>`, `--runs=<n>`, `--model=<id>`, `--base=<ref>`.
- **Reading the result:** each line puts `released` beside `here` (`passed/runs`), marking failures (`FAILS`), naming missed graders, and pointing to the full HTML answers under `dist/rehearse/`.
- **Adding a case:** add `evals/<name>/prompt.md` and `evals/<name>/graders/*.md` using invented data only. Tag a scheduled-run case with `tags: [run]` (wrapped in `evals/task.md` with that copy's task and guides); skill cases run the installed `/fetch:setup` or `/fetch:update` command and may override mocks under `evals/<name>/mocks/`. Any grader checking that something did not happen must first be seen to fail on a run where it did, because one written against the wrong text passes forever.
- **What it does not prove:** a whole set-up, a whole run, or real connectors.

## Checking setup and update skills

Test through the installed `/fetch:setup` or `/fetch:update` command in a fresh chat. For offline rehearsals, supply simulated tool replies and stop at the next question or proposed write. Verify real writes, repeat runs and permissions only against a throwaway Notion record and task using invented work with live sources disconnected.

- **Install.** Start with only Notion selected while another source is connected. Resume from saved settings with no page by choice. Confirm a schedule update leaves sources untouched and skips page setup.
- **Privacy.** Test a matching hub containing a shared database, then a direct link with an email match but no sharing evidence. Confirm the skill stops before using settings or writing and asks only for the missing facts.
- **Another person's artifact.** Supply a `setup.page_url` pointing to an artifact not owned by this account (`list_artifacts` does not mark it `mine`). Verify that `/fetch:update` refuses to compare, publish to or hand out that link and offers `/fetch:setup` to publish their own, and that `/fetch:setup` does not hand out that link and offers Phase 4 to publish their own.
- **Large task instructions.** Measure the exact UTF-8 bytes before every task save, including manual edits and restores. At 60,000 try the tool first. At 60,001 expect no call or paste, a size explanation and options. When a smaller task is refused verify the complete manual handover.
- **Move.** Use a Version 8 copy with edits to reply wording, meeting prep, routing, an impact rule and a source read. Expect one final task save only after every linked private child reads back correctly. Interrupt after two creates and after a refused task save. Resume with the same IDs and legacy hub block intact. Verify personal wording in the guides. Repeat with a shared child and a page moved out of the hub, expecting no writes.
- **Run.** Fail Settings twice and expect only a heartbeat. Truncate each guide in turn. Expect a named error, other work completed and the relevant fallback (retire stale drafts and write no new draft or `Meetings.Prep` when `drafts` fails, keep existing drafts of that kind and add none, leave impact and project fields alone, or count enabled tools in that guide as unread), and a heartbeat carrying `guides <names>` before `read:` naming the guides read whole.
- **Update.** Start two releases behind with a redesigned page, a personal edit on a line an update replaces (use a real `Before` line) and an unrelated edit such as `draft_tone`. Run `/fetch:update review` first and verify zero writes. Then keep the page, take compatible changes and verify the unrelated edit survives while the conflicting rule asks for a choice. Re-run the update and confirm no duplicates or repeated questions. Supply a page file with an altered hash in a scratch copy and confirm publishing stops before the unverified file can be used.

Record the model, versions, cases run and any changed outcomes in the pull request using invented examples only. Have the second reviewer compare actual outputs, and add any missed case to `evals/` or `test/instructions.test.mjs`. Before release, run the live throwaway-record proof in [AGENTS.md](../AGENTS.md#routes).
