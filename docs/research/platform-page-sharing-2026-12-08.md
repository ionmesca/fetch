# Handing each person their own copy of the page: bundle or link

Date read: 8 December 2026. Official pages only, unless marked. Help Center pages showed "Updated today" or "Updated
this week" when read; none gives a calendar date. Carried here as dated evidence on 11 December 2026 after a privacy
read; unchanged except for wording. Platform facts change: re-read the sources before relying on one.

What Fetch chose from it: the bundle, shipped inside the plugin and published by path, with the app's files checked by
hash ([../architecture.md](../architecture.md), the page bundle). Copying files from a shared artifact was tried first
and dropped for security ([security-audit-2026-12-09.md](security-audit-2026-12-09.md), finding 4).

## What this means for bundle vs link

- **Bundle is the path the documentation covers end to end.** Skills may carry supporting files, the plugin limits
  (200 MB, 5,000 files) are far above the page's size, and both Cowork and Claude Code have the publish tool.
- **Link has a real "Duplicate" action, but its results are undocumented.** A viewer can duplicate an artifact into one
  they own; no page says whether the copy keeps the connector access, the database or the capabilities, and no page
  shows Claude doing the duplicate for the person.
- **Either way each person uses their own Notion connection** and approves it once; an Owner must have "Enable
  artifact connectors" on, and a publish that asks for connector access always stops for the person's approval.
- **Nobody can publish their own artifact "type" for others today**, as far as the docs say. The only
  organisation-shared starting point is a design system.
- **The reading at the time: build on Bundle, keep Link as a fallback**, and run the live tests at the end first. The
  two that could sink Bundle are the organisation's security scan of a large HTML file and Cowork refusing to publish
  a file that sits in the plugin folder.

A third shape is worth knowing: one shared artifact where "Everyone keeps their own private data" (personal storage)
and each viewer's own connectors are used. That gives every person their own data without any copying, but the page
stays the designer's, so nobody else can change it.

---

## 1. Sharing an artifact on claude.ai

**Documented.**

An artifact starts private. On Team and Enterprise the audience choices are "Only people invited", "Anyone at [your
organization's name]" or "Anyone with the link"; Enterprise can also add groups, and artifacts can be placed in shared
folders. Each person added gets one of three access levels: Viewer (open and read comments), Commenter (plus comment
and download offered files), Editor (plus make changes). Viewers use their own connectors, never the publisher's.

An Owner can restrict sharing in these ways: turn Artifacts off for the whole organisation (or per role on Enterprise),
keep "External sharing" off (the default, which blocks "Anyone with the link"), turn email invitations to outsiders on
or off, and turn "Enable artifact connectors" on or off for everyone. No toggle was found that blocks sharing with the
whole organisation while leaving artifacts on.

Decisive sentences:

- "Artifacts start private to you. Nothing is shared until you share it."
- "**Team and Enterprise plans:** 'Only people invited,' 'Anyone at [your organization's name],' or 'Anyone with the
  link.' ... 'Anyone with the link' is available only when an Owner has turned on **External sharing** or has allowed
  that artifact individually."
- "**Viewers use their own access.** An artifact that pulls from connected apps uses the viewer's connections, not
  yours."
- "**Enable artifact connectors** ... You can turn this on or off for your whole organization, but you can't limit which
  apps artifacts can reach."

Out-of-date warning: search results still surface older copies of the sharing article that say "Can view" and "Can
edit". The current article says Viewer, Commenter, Editor.

Source: Share artifacts, https://support.claude.com/en/articles/9547008-share-artifacts
Source: Artifacts admin guide for Team and Enterprise plans,
https://support.claude.com/en/articles/16994751-artifacts-admin-guide-for-team-and-enterprise-plans
Source: Share session output as artifacts (Claude Code docs), https://code.claude.com/docs/en/artifacts

## 2. Copying someone else's artifact

**Partly documented.** The action exists; what the copy keeps is **Not found**.

There is a "Duplicate" item in an artifact's title menu. The audit-log reference confirms that view access is enough:
"A user duplicated an artifact they could view into a new artifact that they own. The actor is the user who created the
copy; the source artifact is not modified." The Claude Code docs add that it is not always there: "select
**Duplicate** in the title menu to keep a backup. If **Duplicate** is unavailable, ask the owner to duplicate the
artifact." The admin guide says people invited from outside "can duplicate most artifacts into their own
organization" and that docs, sheets, dashboards, whiteboards and Motion artifacts cannot be duplicated. No words such
as remix, customise or "make a copy" were found for current artifacts; the "Copy" button that copies the code is for
legacy chat artifacts on personal plans only.

Not found anywhere: whether a duplicate keeps the stored data, the database access rules, the declared capabilities,
supporting files or version history, and whether the new owner must approve connector access again. The reading at
the time: connector approval is per viewer in any case ("claude.ai asks each viewer for permission before the page's
first connector call"), so the copy cannot carry the designer's Notion access.

Does the viewer's Claude get the source from a view link? The public page says "Claude Code can save the page's full
source to a local file, which Claude can open." The publish tool's own description, as loaded in a Claude Code session
on 8 Dec 2026 (not a public page), is narrower: a read returns raw HTML for the person's own artifact, an isolated
summary for one someone else owns, and the full page file only when the person has edit access. In Cowork and
claude.ai cloud sessions, "reading an artifact that isn't yours now always asks you first, even in auto mode" (Claude
Code changelog, 2.1.257). So with a view-only link, expect a summary and a prompt, not the source.

No documented way was found for Claude to press "Duplicate" for the person; in the docs it is a button in the browser.

Source: Query compliance activities (`claude_artifact_duplicated`),
https://platform.claude.com/docs/en/api/http/compliance/activities/list
Source: Share session output as artifacts, https://code.claude.com/docs/en/artifacts
Source: Artifacts admin guide (section on copies),
https://support.claude.com/en/articles/16994751-artifacts-admin-guide-for-team-and-enterprise-plans
Source: What are artifacts and how do I use them? ("Build on a published artifact", legacy only),
https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them
Source: Build and share tools in Claude with custom artifacts (Claude Academy, first-party tutorial),
https://academy.claude.com/tutorials/build-custom-artifacts-with-claude
Source: Claude Code changelog, https://code.claude.com/docs/en/changelog

## 3. Publishing from agent sessions

**Documented for Claude Code. Partly documented for Cowork.**

Claude Code has a tool named `Artifact`: "Publishes an HTML or Markdown file to claude.ai as an artifact: a private,
interactive page." It needs a Pro, Max, Ultra, Team or Enterprise plan and a session signed in with the claude.ai
account. It is off by default in the Agent SDK, in `-p` runs and in the GitHub Action, and unavailable to
organisations with zero data retention, customer-managed keys or HIPAA settings. On Team and Enterprise, artifacts are
on by default and an Owner can turn them off; on Enterprise a role needs the Artifacts capability.

For Cowork there is no how-to page, but three official statements agree that it publishes the same kind of artifact:
the admin guide describes the Artifacts capability as "creating and publishing artifacts from Claude Code and Cowork";
the Help Center says "Artifacts made in Cowork on or after August 19, 2026 work like any other artifact"; and the Claude
Code changelog names "the Artifact tool" inside Cowork sessions (2.1.260, 2.1.268).

Documented differences that matter here:

- A publish that asks for connector access is never silent: "The publish declares runtime capabilities for the page,
  such as connector calls or file downloads: Asks before that publish."
- Local Cowork sessions set to skip approvals: "the Artifact tool now refuses a local file outside the session's
  folders, or behind a symlink" (2.1.268). A plugin's skill folder may count as outside. Live test.
- "Changed artifact approval in organizations that require it for each new artifact: an artifact that only a plugin
  created or allowed can be refused" (2.1.327). No admin-guide entry explains this setting.
- Cowork loads plugins from the claude.ai account, not from the machine's `~/.claude` folder.
- Under zero data retention for Claude Code the two differ: "Artifacts are available in chat and Cowork, and aren't
  covered by ZDR. They aren't available in Claude Code."

Source: Tools reference, https://code.claude.com/docs/en/tools-reference
Source: Share session output as artifacts (Availability, When Claude Code asks before publishing),
https://code.claude.com/docs/en/artifacts
Source: Artifacts admin guide,
https://support.claude.com/en/articles/16994751-artifacts-admin-guide-for-team-and-enterprise-plans
Source: Use live artifacts in Claude Cowork,
https://support.claude.com/en/articles/14729249-use-live-artifacts-in-claude-cowork
Source: Claude Code changelog, https://code.claude.com/docs/en/changelog
Source: Cowork overview, https://claude.com/docs/cowork/overview

## 4. Multi-file artifacts

**Partly documented.** Public pages confirm they exist; the how-to lives only in the tool's own description.

The main Claude Code page still says "An artifact is a single HTML page" and looks behind on this point. Other official
pages say otherwise: the scheduled-tasks page mentions a publish that "carries more than the page, such as supporting
files"; the changelog mentions "edits to the page together with its other files"; and the Compliance API describes
versions with "more than one file", listing "at most 4,096 files, none over 32 MiB". The same API page confirms a
version can point at files held by another artifact: "Any other file the version points to in another Artifact can
also be left out."

No public page explains how to publish supporting files or how to copy files from one artifact into another by link.
The `Artifact` tool description loaded in a Claude Code session on 8 Dec 2026 (not a public page) does: a `files` map
publishes scripts, styles, data, fonts and images beside the page; an entry may name another artifact's URL and file
path and is then copied on the server, provided the person can open that artifact; an HTML document cannot be copied
that way and has to be read and republished. Its stated limits are 16 MB for the page and each text file, 15 MB per
binary file, 255 files and 64 MB per publish, 511 files and 256 MB per version.

Source: Share session output as artifacts (What you can build, Page constraints),
https://code.claude.com/docs/en/artifacts
Source: Automate work with scheduled tasks (Artifacts in Accept edits mode), https://code.claude.com/docs/en/routines
Source: Download Code Artifact Content (Compliance API),
https://platform.claude.com/docs/en/api/compliance/apps/code/artifacts/download
Source: Claude Code changelog, https://code.claude.com/docs/en/changelog

## 5. Artifact types and templates

**Not found** for user-made or organisation-made types. **Documented** for the built-in set and for design systems.

The built-in templates are Docs, Slides, Design, Data, Sheets (beta), Whiteboards (beta) and Motion (beta), plus Design
systems. An Owner turns each on or off under Organization settings > Artifacts > Templates, and they also work from
Claude Code. The Compliance API lists only built-in types and says an artifact type "is itself an Artifact and holds
files shared by everything made from it", owned by Anthropic "for its built-in types". That wording leaves room for
other owners, but no page describes creating or publishing a type of your own.

The one documented way to give others a shared starting point is a design system: "Only an Owner or Primary Owner can
share a design system with everyone in your organization, set the organization default, or delete a design system
that's shared with everyone." That shares styling and components, not a working app.

Source: What are artifacts and how do I use them? (Start from a template),
https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them
Source: Artifacts admin guide (Templates, Design systems),
https://support.claude.com/en/articles/16994751-artifacts-admin-guide-for-team-and-enterprise-plans
Source: Share session output as artifacts (Start an artifact from a template), https://code.claude.com/docs/en/artifacts
Source: List Code Artifacts (Compliance API), https://platform.claude.com/docs/en/api/compliance/apps/code/artifacts/list
Source: Query compliance activities (`claude_artifact_type_default_updated`, `claude_artifact_type_pin_updated`),
https://platform.claude.com/docs/en/api/http/compliance/activities/list

## 6. Plugin and skill packaging limits

**Documented** for plugins in chat and Cowork. **Partly documented** for Claude Code and for uploaded skills.

A skill folder is meant to carry extra files: "`assets/` for templates, images, and data files". The page's files are
allowed by every limit that applies to a plugin.

| Where | Limit | Applies to Fetch |
| :- | :- | :- |
| Plugins in chat and Cowork | "Each plugin can contain up to 5,000 files and 200 MB, and 200 MB is also the largest file that Upload plugin accepts." Marketplace repository archive 512 MB, 500 plugins per marketplace. | Yes. Far above the page's size. |
| Cowork skill viewer | "previews individual files up to 1 MB. Larger files appear in the file list as 'too large to preview' but are still available to Claude at runtime." | Yes. Large files will not preview but still work. |
| Claude Code plugins | "No account limits apply; installs are per machine". No file-size cap is stated anywhere. | Yes. |
| Uploaded claude.ai skill (zip) | The Help Center lists "ZIP file exceeds size limits" as a failure and gives no number. | Only if a skill is uploaded alone. |
| Skills through the API | "Total upload size must be under 30 MB (uncompressed)". | No. API only. |
| Anthropic's public directory | Every file under 5 MiB, and any non-image file over 256 KiB is "Held for a reviewer"; 512 files. | Only if the plugin is submitted publicly: `app.css` and `app.js` are over 256 KiB. |
| Desktop on other model providers, skill scanning | 1 MB of text per skill at most. "Claude Desktop doesn't scan plugins, or the skills inside them." | No. |

Two gaps. First, organisations on claude.ai can turn on "Skill and plugin security scanning"; no size or file-type
limits were found for that scan, and the public-directory rule "Code that the security scan can't read is held for a
reviewer" suggests a large minified file could be flagged. Second, skill guidance says to keep `SKILL.md` under 500
lines and let Claude open other files only when needed; reading the whole bundle into the conversation would be
costly, so the skill fills in the IDs with a script and publishes by file path.

Source: Plugin feature support across platforms, https://claude.com/docs/plugins/platform-support
Source: Install plugins (Cowork, Limits), https://claude.com/docs/cowork/guide/plugins
Source: Plugin structure and testing, https://claude.com/docs/plugins/build
Source: Create custom skills, https://claude.com/docs/skills/how-to
Source: Use skills in Claude, https://support.claude.com/en/articles/12512180-use-skills-in-claude
Source: Using Agent Skills with the API, https://platform.claude.com/docs/en/build-with-claude/skills-guide
Source: Plugin pre-submission checklist, https://claude.com/docs/plugins/pre-submission-checklist
Source: MCP, plugins, skills, and hooks (Desktop on other providers),
https://claude.com/docs/third-party/claude-desktop/extensions
Source: Manage plugins for your organization, https://claude.com/docs/plugins/admin
Source: Sync your organization's plugins from a repository, https://claude.com/docs/plugins/org-sync
Source: Extend Claude with skills (Claude Code), https://code.claude.com/docs/en/skills

## 7. Scheduled tasks

**Documented**, except twice a day in Cowork and model choice when Claude creates the task, which are **Partly
documented**.

- **Can an agent create one from a chat?** Yes. In the new Claude experience: "Create a scheduled task from any
  conversation", then "Review the task name, schedule, and instructions Claude proposes, then click 'Schedule.'" In
  Cowork: "type `/schedule` in any Cowork task". In Claude Code: "Run `/schedule` in any session to create a scheduled
  task conversationally"; the tool behind it is `RemoteTrigger`, and creating a task needs the person's permission. So
  the person always confirms.
- **Twice a day?** The Cowork form offers "hourly, daily, weekly, on weekdays, or manually", and the article says these
  tasks "use the built-in schedule options". Claude Code cloud tasks accept a custom cron expression: "Expressions that
  run more often than once per hour are rejected." The reading at the time: twice a day works as a custom cron for a
  Claude Code cloud task, and as two daily tasks in Cowork. Neither page shows a twice-daily example.
- **Model per task?** Yes when set by hand. Cowork form: "The model you want to use (optional)". Cloud tasks: "Select a
  model in the prompt input's model selector for Claude to use on every run." Whether Claude can set the model when it
  creates the task from a chat is not stated; the tool's input is an open `body` with no field list.
- **Billing.** "Scheduled tasks draw down subscription usage the same way interactive sessions do." They "belong to
  your individual claude.ai account" and their runs "count against your account's usage and limits". Separate cap:
  100 scheduled runs per hour per account. With usage credits on, runs continue on metered overage; without them,
  "additional runs are rejected until your usage window resets."
- **Admin.** On Team and Enterprise "one scheduled tasks toggle at Organization settings > Capabilities > Remote
  sessions must be on". Cloud tasks in Claude Code are still labelled research preview; in chat and Cowork they are
  generally available on Enterprise with the unified experience on.
- **Publishing from a run.** In Accept edits mode a scheduled run asks first when the publish declares connector
  access, and republishes silently only when the existing page "holds no grant that reaches beyond the page, such as
  connector calls". In auto mode, the cloud default, a classifier decides instead. A scheduled task that only writes
  data through connectors, as Fetch's does, never needs to republish the page.

Out-of-date warning: a search summary of a Claude Academy Cowork lesson says tasks run only while the desktop app is
open. The current Help Center article says "Scheduled tasks run remotely, so they run on their cadence even when your
computer is asleep". The Academy lesson itself was not read.

Source: Schedule recurring tasks in Claude Cowork,
https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork
Source: Get started with Claude Cowork, https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork
Source: Automate work with scheduled tasks, https://code.claude.com/docs/en/routines
Source: Schedule recurring tasks in Claude Code Desktop, https://code.claude.com/docs/en/desktop-scheduled-tasks
Source: Agent SDK reference, TypeScript (`RemoteTrigger`), https://code.claude.com/docs/en/agent-sdk/typescript
Source: Claude Cowork and chat are one Claude,
https://support.claude.com/en/articles/16761823-claude-cowork-and-chat-are-one-claude

## 8. Asking structured questions

**Documented for Claude Code. Partly documented for Cowork.**

In Claude Code the tool is `AskUserQuestion`: "Asks multiple-choice questions to gather requirements or clarify
ambiguity." Each call carries "1-4 questions with 2-4 options each", each option has a label and a description, a
question can allow several picks, and the person can always type their own answer. It "is not currently available in
subagents". A skill can name it.

For Cowork no page is dedicated to it, but the same name appears in official pages about Cowork: the hooks reference
describes behaviour "In a Cowork cloud session ... for some tools, such as `AskUserQuestion`", and the docs for Desktop
on other model providers say "Claude can present multiple-choice questions to the user (the `AskUserQuestion` tool)."
The Cowork scheduling article shows it in use: "Claude may ask you questions with multiple choice responses before
creating the scheduled task." The reading at the time: a skill can say "ask with AskUserQuestion" and it will work in
both. No official name was found for the equivalent tool in plain claude.ai chat.

Source: Tools reference (AskUserQuestion tool behavior), https://code.claude.com/docs/en/tools-reference
Source: Handle approvals and user input (Question format, Limitations),
https://code.claude.com/docs/en/agent-sdk/user-input
Source: Hooks reference, https://code.claude.com/docs/en/hooks
Source: Chat in Claude Desktop on 3P, https://claude.com/docs/third-party/claude-desktop/chat
Source: Schedule recurring tasks in Claude Cowork,
https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork
Source: Extend Claude with skills, https://code.claude.com/docs/en/skills
Source: Cowork overview, https://claude.com/docs/cowork/overview

---

## What only a live test could settle (as of 8 December 2026)

Items 6, 7 and 10 have since been met in practice, in Claude Code: set-ups fill the IDs with a script, the first-open
Notion ask has been met (and sometimes missed), and updates have republished a page's files to the same link ([../OPEN.md](../OPEN.md) holds what is still open).

1. **Duplicate on this kind of page.** Does a viewer see "Duplicate" on a page that has connector access and a
   database? What does the copy keep?
2. **Source from a view link.** Given only a view link, does the viewer's Claude get the full HTML, a summary, or a
   refusal, in Claude Code and in Cowork?
3. **Publishing from the plugin folder in Cowork.** Will the publish tool accept a file inside the installed plugin's
   skill folder, in a local Cowork session and in a cloud one, or must the skill first copy it into the session's own
   folder?
4. **The security scan.** Does a plugin holding large minified files pass an organisation's "Skill and plugin security
   scanning" and sync cleanly from the repository?
5. **Approval rules for plugin-made artifacts.** Does an organisation that requires approval for each new artifact
   refuse a publish started by a plugin skill?
6. **Filling in the IDs cheaply** with a script, without reading the whole file into the conversation.
7. **First open.** Does the person get one clear prompt to allow the Notion connector, and does the private database
   start empty and work?
8. **Scheduling.** Can Claude create the task from the chat with a chosen model, and twice a day in the Cowork form?
9. **Questions in Cowork.** Does `AskUserQuestion`, called from a plugin skill, show as a card in Cowork on desktop
   and on the web?
10. **Updates later.** Can each copy be republished to the same link from a new plugin version without losing its
    stored data?
