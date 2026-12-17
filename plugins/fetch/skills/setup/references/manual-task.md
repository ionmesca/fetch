# Manual scheduled task

Apply [Every task save](./instructions-page.md#every-task-save). Verify Settings and the guides for a linked task.
Never offer an intermediate version or a task above 60,000 bytes. Keep any existing task and legacy hub
block intact until the final task is confirmed. Explain what blocked the save. If the editor also rejects the full text, stop and report the limit.
Never truncate the task. Give the owner the complete instructions in one four-backtick block. Preserve
the inner Settings fence, custom rules and final lines. For a new task check it ends with Step 7's
**Done when** paragraph.

- **New task.** Open Scheduled tasks at `claude.ai/code` or in Claude Desktop (cloud). Choose New scheduled
  task. Provide the exact name, local days and times, model if offered, and only the selected connectors (see
  [Task connectors](#task-connectors)).
  If only one time fits, use the first and tell the owner. Ask them to paste the block and save.
- **Existing task.** Give the exact task name to open. Replace its instructions with the block and save.
  Leave the schedule, model and connections alone unless the owner requested changes. Specify any such edits.

Ask for confirmation and the displayed times. Verify the saved task and its connections where possible.
For setup, record the ID in the task when available, repeating the size check. Return to the
calling step. Report anything that could not be verified.

## Task connectors

Some sessions' task tools can change only a task's name, schedule, model and instructions, not its connectors.
Check what this session's task tool can change before answering, and never offer a connector change the tool cannot
make. Whenever the tool cannot change connectors, or the owner needs to check or change them by hand, give them this
whole path in Claude in that same answer, without referring them to a file or section in this skill (they cannot open
it):

**Scheduled tasks**, open the task, **Edit**, scroll down below the instructions, **Advanced settings**, **Connectors**.

Name the exact connectors to add, remove or select, so the task holds only Notion and the owner's enabled sources and
never the Claude artifact tools or connector. Wait for the owner's answer, then read the task's connector list again
where it can be read to confirm the change, and report anything that could not be verified.
