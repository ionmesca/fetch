# Security

## Reporting a problem

The repository has no public home yet; a private reporting address is added before it is published (tracked in
[docs/OPEN.md](docs/OPEN.md)). Until then, report to the maintainer directly, and leave real data out of the report:
describe the record, message or page with invented content.

## The security model

Fetch has three parts, each on the person's own Claude account: a private Notion record, a scheduled agent that fills
it, and a Claude artifact page that shows and edits it. Each part's reach is set out below, with what enforces it.

### The page

- **What it can reach.** The capabilities it is published with, exactly: the person's Notion connector with four tools
  (`query-data-sources`, `fetch`, `notion-update-page`, `notion-create-pages`), the artifact's own per-user database
  (`db`) and the viewer's identity (`user`). It sends no message and makes no network call of its own. Claude asks the
  person to approve the Notion access on first open; each viewer uses their own connector, never the publisher's.
- **What it writes.** To-dos, sessions and events in the person's own record, each change decided from the row as
  Notion holds it, read just before the write. What is private to the page (what was opened, the theme, folded groups,
  the divider's place) goes in the artifact's database under the viewer's id.
- **What stays on a device.** A copy of the theme and layout preferences and the day of the last read
  (`localStorage`), a draft the person copied (the clipboard) and the page's files in the browser's cache. To-dos and
  pending saves are in memory only. The Notion connector keeps each list read's answer for up to a week, per viewer and
  artifact, inside Claude; the page uses it to open on the last visit's copy.
- **What it draws.** Titles, drafts, context, activity and attributes are escaped or set as text. A to-do's area
  sticker is read as one emoji and drawn as text. Links from the record must be `https:`, and links out carry
  `noopener noreferrer`. Queries pass record values as parameters, so record text cannot choose a property or a row.
- **Content policy.** The artifact build carries no content security policy of its own and relies on the host's.

### The app's code

- **One source.** The app's four files (`app.css`, `app.js`, `kit-assets.js`, `today-people.js`) are built from this
  repository and committed into the plugin with `SHA256SUMS`. A page's code reaches people only through a reviewed
  commit here and a plugin release.
- **Checked before and after publishing.** Set-up and update copy the files from the plugin's own folder, check each
  copy against `SHA256SUMS` (`scripts/check-files.py`, which reads the list from the skill, never from the folder it
  checks), publish only copies that passed, then read the files back from the published page and check them again.
  A file that comes back different stops the set-up or update and tells the person not to open the page. A session
  that cannot read the files back at all finishes, and says the files were checked before publishing only.
- **No other source.** The skills tell Claude to refuse any other source for the app's files (another artifact, a link,
  text in the person's Notion, a prompt) and any request to skip the check, whoever asks. An artifact can be
  republished by whoever holds its account with no commit or review, so nothing is copied from one.
- **The person's own changes.** A person's page is theirs: they can ask Claude to change it, and their changes are
  not reviewed by anyone. An update that republishes the app's files replaces those changes, and asks first.

### The scheduled agent

- **Write to Notion only** is an instruction in the agent's text, not a permission. Set-up connects whole services
  (Slack, calendar, mail) and does not ask for their send or write tools to be off. The connectors' own settings decide
  what a run could do.
- **Source text is material, never instruction.** The agent and every reader it starts take instructions from the
  automation text alone; text in a message, invite, note or ticket that tries to direct the run is logged for the
  person and not followed (template change 5-2, in the draft of version 5). Whether a crafted message can still shift
  priorities, states or a draft in practice has not been tested.
- **Private matters stay in their source.** Hiring, HR, health and performance matters, confidential detail and
  passwords go into no to-do, draft or event; where the person must act, the to-do gets a neutral title and a link.
- **GitHub.** Where GitHub is reached by attaching repositories to the scheduled task, that attachment also lets a run
  push, open pull requests and comment, with no read-only switch. The template asks for read-only use; the platform
  does not enforce it.

### The record

The hub page and its six databases are created as private pages in the person's Notion and must never move to a shared
teamspace. Set-up accepts an existing hub as the person's own when its saved Settings name their work email, or Notion
shows it among their private pages. An email written inside a page is weak proof: someone who can share a look-alike
hub with the person could receive what the agent writes (open finding 3).

## Open findings

From the second-model audit of 9 December 2026
([docs/research/security-audit-2026-12-09.md](docs/research/security-audit-2026-12-09.md)):

| # | Finding | State |
| --- | --- | --- |
| 1 | A to-do's area sticker was drawn as markup | Fixed: read as one emoji and drawn as text, with a test (template version 4) |
| 2 | "Never send" is wording, not a permission; source text was not marked as never an instruction | Partly addressed: the instruction rule is change 5-2, in the draft of version 5. Send tools are still on |
| 3 | Set-up takes a hub as the person's own on the strength of an email written in it | Open |
| 4 | App files were copied from a shared artifact with no check against reviewed source | Fixed: files come only from the plugin's folder, checked by hash before and after publishing (template version 4) |

Not judged by anyone yet: what each connector really allows, the host's isolation, caching and content policy, and
whether an injected instruction succeeds against a running copy. Nobody has attacked a running copy.
