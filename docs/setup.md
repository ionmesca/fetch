# Setting up Fetch

This guide explains what `/fetch:setup` does, what it asks and how to handle manual steps. The skill itself lives at [plugins/fetch/skills/setup/SKILL.md](../plugins/fetch/skills/setup/SKILL.md).

## Before you start

- **Claude account.** Sign in to Claude Code with `/login` (not an API key) on a Claude plan that includes Claude Code, artifacts, connectors and scheduled tasks. Feature availability and usage limits vary by plan, and Team or Enterprise admins may need to enable these features. Each scheduled run draws on your Claude plan, and usage depends on your sources and schedule.
- **Notion (required).** Connect Notion under **Settings → Connectors** on the same Claude account, then run `/mcp` in an interactive Claude Code terminal, choose `claude.ai Notion` and sign in (`claude mcp list` should show it connected). A free Notion account has worked at low volume. Other record stores are not supported yet.
- **Other sources (optional).** Connect whichever work tools you actually use (Slack, Google Calendar, meeting notes, Linear, Jira through Atlassian, GitHub, Gmail or another connector). Setup works end to end with Notion alone. Claude reads content only from sources you explicitly choose.
- **Model.** Use Claude Opus 5.5 or a newer model of that tier for the setup chat. The skill asks you to switch before connecting if the chat runs a smaller model.
- **Time.** The interview takes a few minutes. Allow 5 to 20 minutes for the first proving run at the end.

## Install

For the public version, use the [install command](../README.md#get-started) or [ask Claude to install Fetch](../START-PROMPT.md).
If you already have Fetch, open a fresh Claude Code chat and run `/fetch:setup`. For a preview, run `/fetch:setup help`.

### Private forks and local copies

For a fork, use its own GitHub address in place of the public one. Accept any private invitation first. If access fails, check your account with `gh auth login` or use SSH.

If you have a local copy or Claude Code doesn't recognize `--marketplace`, run these commands one at a time. Replace `/path/to/fetch` with your local folder or the GitHub `owner/repo` you trust.

```text
/plugin marketplace add /path/to/fetch
/plugin install fetch@fetch-marketplace
```

Open a fresh Claude Code chat and run `/fetch:setup`.

## What setup does

1. **Checks connectors.** Lists available connectors without reading optional content, verifies Notion (with sign-in steps if needed) and explains what each other connector could pick up.
2. **Finds any existing copy.** Searches for your private `Fetch` hub (or legacy `Today` hub) and task (`Fetch — Work Sync` or `Today — Work Sync`), including if you paste a hub link. If sharing cannot be confirmed, check **Share** in Notion on the hub, every database and each child page, and stop if anyone else has access. Resumes from the first missing part without creating a second copy.
3. **Interviews you.** Proposes answers from the sources you select and existing context, showing each suggestion's source. Reply `skip` to accept the remaining stated defaults (never new access).
   - **Sources.** Only Notion is required. Built-in sources stay off unless chosen. Other connected tools (Jira, Microsoft Teams, Outlook, Discord, Granola, Figma and similar) are test-read only after selection and added under `sources.other`.
   - **Basics.** Name, role, team, email, time zone and working hours (default 09:00 to 18:00, Monday to Friday).
   - **Areas and projects.** Five to eight areas plus `Other` proposed from two weeks of your chosen sources and the area library, each with a drawable sticker from `area-pictures.md` and a `covers` line. Optional named projects with an end default to empty (`projects: []`).
   - **Schedule and drafts.** Default is weekdays twice a day with drafts on, and once a day is a good lower-usage option. The minute is offset by your name length (`Maya Chen` gets 07:38 and 17:38) so runs spread out.
   - **Custom rules.** Choose which finished work to log, your tone and personal instructions, or ask for direct triage edits. If an update overlaps your rules, review the proposed changes before accepting.
4. **Creates the private record.** Creates your private `Fetch` page in Notion with six databases, their relations and views.
5. **Creates the scheduled task.** Writes Settings and seven guides under your private hub, verifies the text of each and links them from `Fetch — Work Sync` with your chosen connectors.
6. **Publishes your private page (optional).** Skip this phase if you prefer using Notion alone, and run `/fetch:setup` later if you want a page. When publishing, Claude fills the config block, checks the four app files against `SHA256SUMS`, publishes your private artifact and checks the files it serves. If it cannot read them back, Claude tells you. If a file is missing or different, keep the page closed until verification succeeds. Calendar reading and **Block this time** (reserving private busy blocks on a compatible Google Calendar) are separate opt-in choices.
7. **Runs once and verifies.** Starts one proving run (or runs the instructions in chat if task creation was unavailable), waits 5 to 20 minutes for an `Automation run` row in `Events`, checks full coverage and `0 source errors`, confirms nothing was sent and gives you a handover card with your links.

## Manual fallbacks and first open

- **Scheduled task.** Claude measures the final task before every save. Above 60,000 bytes it stops and offers choices. Within that limit, if the tool is unavailable or refuses
  it, Claude gives you one complete block to paste into **Scheduled tasks** on the web (`claude.ai/code`)
  or in Claude Desktop (cloud). Local tasks can pause when your computer sleeps.
  - **New task.** Create `Fetch — Work Sync` with the agreed times, chosen connectors and model if offered.
  - **Existing task.** Open that task and replace its instructions. Keep the schedule, connections and
    model unless you asked to change them.
  - Paste the entire block, save and confirm the times shown. If the text does not fit, tell Claude
    instead of shortening it.

- **Private page.** If publishing is unavailable in the session, Claude fills the page files into a folder and gives you a prompt for a new Claude Code or Cowork chat in that folder. That chat publishes the page, reads the four files back and checks their hashes. Reply `page live` with the link, or `page differs` if any file did not match (delete a mismatched page without opening it).
- **First open.** Open your page in a fresh Claude session (not the publishing session) and choose **Allow** when Claude asks about Notion. If the page reports Notion is unavailable, open it in a new session first. If no prompt appears, open **Settings → Connectors → Notion** in Claude on the web or desktop, toggle its read tools to blocked and back to allowed, then open the link in another new session.

## Meeting notes

Choose one source for meeting notes. Leave it off until Claude can read a note.

| Where your notes live | How Fetch reads them |
| --- | --- |
| Notion AI Meeting Notes (requires a Notion plan with AI Meeting Notes) | The Notion connector alone |
| A Notion meetings database | The Notion connector querying that database |
| Google Meet transcripts in Google Drive | The Google Drive connector on the scheduled task |
| Another connected notes tool (Granola, Fireflies, Gong and similar) | A synced Notion database or directly through `sources.other` |
| Nowhere yet | Off, with steps in the handover card to turn on notes later |

Once notes exist, run `/fetch:setup update` and ask to turn on meeting notes.

## Later

- **Change settings or rules.** Run `/fetch:setup update` and describe what to change (sources, channels, areas, projects, schedule, draft tone or rules). You can also edit your choices on the Fetch page or the Settings child in Notion. The task keeps source connections, schedule and rules. Area moves include a backup and a count of the rows changed. Project renames and merges update existing rows and verify counts. Retiring an area or ending a project leaves earlier rows in place.
- **Edit or rebuild your page.** Give Claude your page link in a chat on your account to adjust it in place. If you installed from a local clone and edited `app/`, `pup/` or `brand/`, run `pnpm install && pnpm build`, `npx playwright install chromium` once on a fresh machine, `pnpm check`, refresh the plugin and republish.
- **Refresh the plugin.** If you installed from a local folder, run `git pull --ff-only` there first (keep custom source edits on a separate branch). Run `/plugin marketplace update fetch-marketplace` in Claude Code, check `/plugin` for **Update now**, then start a fresh chat.
- **Preview updates without writing.** Run `/fetch:update review`. It compares your copy with newer template changes without publishing, saving choices or running the task. Check `/fetch:update help` if an older plugin lacks `review`.
- **Take improvements.** Run `/fetch:update`. Claude can help blend overlapping automation rules. If you redesigned your page, keep your page unless you want the app files replaced, and ask whether any new automation data (such as context moved onto `Meetings`) would be hidden in your layout. Revisit skipped changes with `/fetch:update skipped`.
- **Protect a custom redesign.** Keep your custom page source and working version privately, and test compatible changes on a separate copy with invented data first. The updater never merges custom page code. On a move, Claude verifies every linked page (Settings and each guide) before saving the final task once. The old hub block stays until a proving run passes. If proof fails, Claude attempts a safe restore and reports any gaps, including an old task too large to restore. Published files, added fields and rows already written remain.
- **Adjust usage.** Change the schedule with `/fetch:setup update` to run less often.

## Stop using Fetch

1. Pause `Fetch — Work Sync` in **Scheduled tasks** and check for a run already in progress. Delete the task to stop future runs, including manual starts. Uninstalling the plugin alone leaves the task running.
2. Export or keep any work you need, delete the private artifact and archive your `Fetch` hub (plus any separately created databases) in Notion. Check Slack and Gmail for private drafts you saved, and remove any calendar blocks you no longer want in Google Calendar.
3. Uninstall Fetch in `/plugin` and review your connected accounts before disconnecting any connector shared with other tasks.
