# Setting up Fetch

For a person installing Fetch. The skill that does it is
[plugins/fetch/skills/setup/SKILL.md](../plugins/fetch/skills/setup/SKILL.md); this page says what it will do and
ask, and what to do by hand when a tool is missing.

## Before you start

- **Claude Code signed in with your Claude account (`/login`), not an API key,** on a paid plan with artifacts,
  connectors and scheduled tasks (Pro, Max, Ultra, Team or Enterprise; on Team and Enterprise an owner must have
  artifacts, artifact connectors and scheduled tasks turned on).
- **Connectors, on the account Fetch runs on:** **Notion** is required as the record store for now (a **free Notion
  account** works; other stores such as the artifact's own database, Google Sheets or Airtable are not supported yet).
  Connect Notion under **Settings → Connectors** on the same Claude account Claude Code uses, then in an interactive
  Claude Code terminal run `/mcp`, choose **`claude.ai Notion`**, and sign in (`claude mcp list` should show
  `claude.ai Notion` as `✔ Connected`). Every other source is optional — Slack or another chat, Google or another
  calendar, meeting notes, Linear, Jira (through the Atlassian connector), GitHub, email, or any other connector in
  your session. Set-up works end to end with Notion alone, and each connected tool makes the list more complete.
- **A strong model for the set-up chat:** Claude Opus 5.5 or a model of that tier. The skill asks you to switch
  before it starts if the chat runs a smaller one.
- **Time:** the interview takes a few minutes; the proving run at the end took 15 to 20 minutes in measured set-ups.

## Install

Use the [setup prompt](../START-PROMPT.md) for guided installation. For a private repository,
accept the invitation and confirm that you can open the project before you start.

Alternatively, clone the repository and run these in Claude Code, substituting the path to your copy.

```
/plugin marketplace add /path/to/fetch
/plugin install fetch@fetch-marketplace
```

For a hosted GitHub marketplace you can access, replace the path with its verified `<owner>/<repo>`.
Start a fresh Claude Code chat and run `/fetch:setup`. For the short guide use `/fetch:setup help`.

## What it does

1. **Checks your connectors:** lists every connector present in the session with one line on what Fetch could pick up
   from it, verifies Notion (with connect or sign-in steps if it is missing or signed out), and suggests connectors
   worth adding for any other tools you use — quickly, never pushy.
2. **Audits what exists.** Claude looks for your own private hub, including if you supply a link.
   If it cannot confirm sharing, open **Share** in Notion and check the hub and its databases, including any with
   separate access. Stop if anyone else can access them. Claude checks the record, settings, task and page,
   then continues from the first missing part. It recognizes the older names `Today` and `Today — Work Sync`.
3. **Interviews you,** with answers drafted from the tools you choose and what Claude already knows about you, each
   shown with its source for you to confirm or change. Reply `skip` to take every default left.
   - Basics: name, role and team, email, timezone, working hours (default 09:00 to 18:00, Monday to Friday).
   - Sources: whichever tools you actually use and connect. Built-in sources (Slack, Google Calendar, meeting notes,
     Linear, GitHub, Gmail) are configured only when on; any other connected tool (Jira through the Atlassian
     connector, Microsoft Teams, Outlook, Discord, Granola, Figma, etc.) is test-read and added under `sources.other`.
     Disabled sources stay off.
   - Areas and types of work: five to eight areas plus `Other` proposed from the last two weeks of whichever sources
     are connected and the area library (or an edition's organisation library when present), each with a drawable
     sticker from `area-pictures.md` and a one-line `covers` note, never named for a kind of work.
   - Projects (optional, default none): asks once whether you work towards named projects that end (epics, goals,
     roadmap items, launches) and takes each project's name, kind and `covers` (what work belongs in it, plus its
     ticket project, or a repository, team or channel only when it is the project's own), or leaves `projects: []`.
   - Schedule and drafts: you choose how often the automation runs (default weekdays twice a day, drafts on; once a day
     is a fine choice and costs less). The minute is spread by the length of your name so that many people's runs start
     at different minutes: `Maya Chen` gets 07:38 and 17:38 (or 07:38 once a day).
   - Customise the agent (optional): what counts as a to-do (`log_own_work`), draft tone (`draft_tone`), standing rules
     added on top (`own_rules`), or rules that narrow or change triage (written into the source's `scope` or directly
     into the automation's rules) — all kept as yours when `/fetch:update` runs later.
4. **Creates the record:** a private `Fetch` page in your Notion with six databases, their relations and views.
5. **Creates the automation:** fills the template's Settings with your answers, saves the Settings block on the hub
   page, writes the filled instructions to a private page under the hub (`Fetch instructions (do not edit)`), and
   creates the scheduled task `Fetch — Work Sync` holding a short pointer to that page.
6. **Publishes your page:** fills its config block with your values, checks the app's files against the released
   hashes, publishes it as a private artifact, and checks again what it serves. Depending on your session's permission
   mode, declaring the page's Notion access may show one approval prompt (or none).
   You can read your calendar without letting the page create events. Choose **Block this time** only
   if you want to reserve private busy time from your page. It requires a compatible Google account.
7. **Runs once and checks:** starts the task (or runs its text in the chat), reads the run's heartbeat, checks the
   record, and asks you to open the page. It closes with a card: your hub, your task and its times, your page.

## When a step needs your hands

**The scheduled task.** If the chat cannot create a task, the skill hands you the task's short pointer in one code block
(the full instructions are already on the instructions page).
Open **Scheduled tasks** in Claude on the web (`claude.ai/code`, or cloud Scheduled tasks in Claude Desktop — not
local-only tasks, which pause when your computer sleeps), choose **New scheduled task**, name it `Fetch — Work Sync`,
set weekdays at your two times (or one, if the form takes one), turn on the connectors for your sources, choose the
model if offered, paste the block whole, save, and reply `automation created` with the times it shows.

**The page.** If the chat has no publish tool, the skill fills the page into a folder and gives you a sentence to say
in a new Claude Code or Cowork chat in that folder. That chat publishes it, reads the four files back and checks their
hashes. Reply `page live` with the link, or `page differs` if a file did not match; a page whose files differ should be
deleted, not opened.

**The first open.** Open your page in a new Claude session (not the one that published it) and choose **Allow** when
Claude asks about Notion. If the page says Notion is not allowed or not available, the ask was missed, and
reconnecting Notion does not bring it back. Start a new session and open the link there. If still nothing asks: in
Claude on the web (`claude.ai`) or the desktop app, open **Settings → Connectors → Notion**, switch its read tools to blocked and back to allowed, start a new session
and open the page.

## Meeting notes

Meeting notes are the source that holds the most to-dos. Fetch reads one place per person.

| Where your notes live | Fetch reads them through |
| --- | --- |
| Notion AI Meeting Notes *(needs a Notion plan with AI Meeting Notes)* | the Notion connector; nothing else needed |
| A Notion meetings database | the Notion connector, querying that database |
| Google Meet transcripts in Google Drive | the Google Drive connector on the scheduled task |
| Another connected notes tool (e.g. Granola, Fireflies, Gong) | a Notion database if synced, or directly via `sources.other` |
| Nowhere yet | nothing; the closing card offers steps to turn on Notion AI Meeting Notes (if your Notion plan includes it) |

Once a meeting has notes, run `/fetch:setup update` and say *turn on meeting notes*.

## Later

- **Change your settings or rules:** `/fetch:setup update`, then say what changes (a source, a channel, an area, a
  project, the schedule, draft tone or a rule). It updates `Settings` on the hub and the instructions page together
  without overwriting other customisations you made to the automation; area renames, merges, removals and sticker changes
  rewrite existing open and done to-dos safely with a backup and before/after counts, and project renames, merges or
  kind changes rewrite existing rows in place.
- **Change your page or rebuild from source:** give Claude your page's link in any chat on your account and say what
  should change, and it republishes to the same link. If you installed from a local clone and edited the page's source
  (`app/`, `pup/`, `brand/`), run `pnpm install && pnpm build` (which rewrites `assets/fetch-page/` and `SHA256SUMS`
  together), `npx playwright install chromium` once on a fresh machine, and `pnpm check`, update the plugin, and
  republish.
- **Refresh the plugin:** if you installed from a clone, bring it up to date first. Use `git pull --ff-only`
  only on a clean, unmodified checkout. Keep your own source in a separate branch if you changed the page.
  Update the marketplace in Claude Code with `/plugin marketplace update fetch-marketplace`. Check the
  installed plugin in `/plugin`, choose Update now if offered, then start a new session.
- **See what would change:** run `/fetch:update review`. It reads your setup and compares what you have with
  the available changes. It does not publish, save choices or run the automation. An older copy of the plugin
  may lack this option. Check `/fetch:update help` first.
- **Choose improvements:** run `/fetch:update`. Ask Claude to combine a new rule with yours. If you have a
  custom page, keep it unless you are ready to replace the app files. Ask which information your design
  would miss. For example, an agenda that only shows drafts may miss meeting context stored on a meeting.
  Ask to keep reading it in Notion or skip that change. Revisit skipped changes with `/fetch:update skipped`.
- **Keep a redesign:** save the source you used and its working version privately. Ask your agent to try
  compatible improvements on a separate copy of that source with invented data first. The updater does
  not merge custom page code. A failed proving run can restore the instructions and settings, but it does
  not undo a published page, added fields or work already written.
- **Run less often:** change the schedule with `/fetch:setup update`. Each run draws on your Claude plan.

## Stop using Fetch

1. Pause the task in **Scheduled tasks** and check for a run already in progress. Delete the scheduled task
   if you want to prevent future runs, including manual starts. Removing the plugin alone leaves the task running.
2. Keep or export any work you want. Remove the private artifact and archive your own Fetch page (with its
   instructions page) and any separately created databases in Notion when ready. Check Slack and Gmail for private drafts you saved there.
   Remove any calendar blocks you no longer want in Google Calendar.
3. Uninstall Fetch in `/plugin`. Review the connectors you granted. Disconnecting an account can affect other
   tasks that use it, so check those first.
