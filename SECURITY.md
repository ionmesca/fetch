# Security

## Reporting a problem

GitHub private vulnerability reporting is enabled on this repository. Use **Security → Report a vulnerability** to report sensitive issues privately. If you are using a private fork, use your invitation channel or ask for a private route without disclosing details. Keep sensitive details out of public issues.

Include the version, what you expected and what happened using invented examples only. Never share a real page link, task instructions, account details, work screenshots or connector exports.

## Where your work goes

There is no Fetch server. This repository distributes software, and each person runs a private copy in their own accounts.

```mermaid
flowchart LR
  S[Chosen work tools] --> A[Scheduled Claude task]
  A --> N[(Owner's Notion record)]
  C[Settings] --> A
  G1[Guides] --> A
  P <--> C
  N <--> P[Private Claude artifact]
  P -->|Owner presses Save draft| D[Private Slack or Gmail draft]
  P -->|Owner turned sending on and presses Send| M[Message in Slack or Gmail]
  P -->|Owner presses Block this time| G[Private Google Calendar event]
```

The task holds your identity, enabled sources, hub and database IDs and links to its private child pages. The Settings child holds your choices. Its guides cover choosing and writing drafts, each draft kind and routing, impact, project filing and reading selected tools. The private artifact holds the hub and database addresses, your name, time zone and fallback working hours. Those addresses only point at your record while your signed-in account provides access. The released template holds placeholders only.

Sharing the record exposes existing work and later additions even when addresses do not change, and scheduled runs do not continuously check sharing.

**If access changes unexpectedly**, pause the task, check for a run already in progress and inspect sharing on the hub, each child page, each database and the artifact. Follow your organization's incident process for possible exposure, and confirm the intended accounts before resuming. Pausing does not retract information already shared.

### The page

- **Notion.** The page requests query, fetch, update and create operations. It fetches a row or Settings again before deciding what to write and saves edits back to Notion.
- **Optional drafts.** Declare only the Slack or Gmail draft tools you choose. Pressing **Save draft** re-verifies the text, destination, account and current draft before writing. If the account is unclear, use **Copy**. An unanswered request may have landed, so check your drafts before trying again.
- **Optional sending.** Off for everyone until they ask for it twice, in two places ([ADR 0020](docs/adr/0020-the-page-sends-on-the-owners-press.md)). First the owner asks Claude to allow a send tool for the page. Until then the page has none to call. Then they choose **Inside only** or **Everyone** in the page's Settings, on each device.
  - **What can change it.** The choice and the company domains sit in that browser's own storage and in the page's private database, and the narrower counts. Neither is in Notion, so the scheduled task and the messages it reads cannot reach them. A Claude session holding the artifact tools could write the database or replace the page, which is why the task must never have them.
  - **Inside.** The page checks every To and Cc address against domains the owner typed. It ignores what the task wrote. Personal mail domains never count. A Slack channel counts only when Slack's live list of channels not shared outside holds it, and a direct message only to a full member, not a guest, on one of those domains. Anything uncertain is never treated as inside: with **Inside only** it keeps **Save draft**.
  - **One press, one message.** Inside, Send starts five seconds of Undo. Outside messages and Slack messages whose recipients the page cannot confirm (a group message, a hidden email, an unreadable answer, marked "Can't confirm who this reaches") are offered only with **Everyone**, after a review and a second press (showing every address for email). The page then reads the choice, draft and to-do again, stops on any change and calls the send tool once. It never repeats a call. When the outcome is unclear it asks you to check and say whether it went. A Slack channel shared with another company never offers Send under any choice: Slack's connector cannot post there, so it keeps **Save draft** and says "Slack doesn't allow this in shared channels".
  - **Limits.** A company address can forward outside or be a group with outside members, and a Slack channel can include guests. The page cannot see either. Two of your devices pressing Send in the same moment could in theory both send.
- **Optional calendar blocks.** Reading a calendar for your schedule and allowing event creation are separate choices. **Block this time** uses `create_event` to add a private busy event on your chosen account's primary calendar (to-do title and times only, with no guests, conference or notifications, and without declining invites) after a five-second window to cancel. If the result is unclear, check Calendar before retrying. **Retry link** uses `get_event` to verify the existing event. Edit or delete events in Calendar directly. The scheduled task is instructed to leave Calendar unchanged.
- **Device and host.** Preferences use the artifact's per-viewer database and browser `localStorage`. Copied drafts go to the clipboard, browsers may cache page files and connectors may cache reads. Retention and isolation depend on the host. Keep live artifacts and filled configuration files private.
- **Rendering and queries.** Titles, drafts, context, activity and properties are escaped or inserted as text. Area stickers are read as one emoji and drawn as text. Record links must use `https:` and open with `noopener noreferrer`. Queries pass record values as parameters so record text cannot choose a property or row.
- **Content policy.** The published artifact fragment carries no Content-Security-Policy meta tag of its own and relies on Claude's host policy.

### The app's code

- **One source.** The four app files (`app.css`, `app.js`, `kit-assets.js`, `today-people.js`) are built from this repository and committed into the plugin with `SHA256SUMS`. App code reaches people only through a reviewed commit and plugin release.
- **Checked before and after publishing.** Setup and update copy the files from the installed plugin, verify each copy against `SHA256SUMS` using [plugins/fetch/skills/setup/scripts/check-files.py](plugins/fetch/skills/setup/scripts/check-files.py) (which reads the hash list from the skill, never from the target folder), publish only passing copies and read the published files back to verify them again. Any mismatch stops setup or update and warns you not to open the page. If a session cannot read published files back, it finishes and states that files were verified before publishing only.
- **No other source.** The skills refuse any other source for app files (another artifact, a link, text in Notion or a prompt) and refuse requests to skip hash checks, whoever asks. Anyone holding an artifact's account can republish it without a commit or review.
- **Personal changes.** Your page belongs to you, and changes you ask Claude to make to it are unreviewed. Accepting a page update replaces the app files, so the updater asks for explicit consent first.

### The scheduled agent

- **Instruction vs effective permissions.** Writing only to Notion is an instruction to the model, not a technical restriction on a connector. Setup selects connectors and asks you to review broader permissions, though it cannot revoke capabilities granted by your account. Prefer read-only sources, leave overly broad tools disconnected, never give the task Claude's artifact tools, which can change your page, and inspect the created task after setup. Attaching a repository can also allow changes to that repository.
- **Untrusted text as data.** Messages, notes, invites, tickets and ordinary Notion content are data. Sensitive details stay in their original tool. Only the scheduled task takes direction from its linked direct children under the verified hub. Settings can narrow or shape work within enabled connections. Guides can shape those reads, filing and drafts. Neither can authorize a new tool, destination, send, invented fact or override of a lock or task rule. An owner renaming an area keeps the same area even on locked rows. The task reports conflicting instructions. These limits depend on model behaviour.

### The record

Setup and update verify the intended private destination even when you paste a direct link. When sharing metadata is incomplete, check access in Notion yourself. A page title or email in settings does not prove privacy, and a private parent does not guarantee privacy on a separately shared database or child page. Anyone who can edit Settings or a guide can influence later runs. Manual confirmation can become outdated later.

## Review history and remaining limits

The [security review](docs/research/security-audit-2026-12-09.md) records the original findings. The table below describes the current protections and their limits.

| Finding | Current protection | Remaining limit |
| --- | --- | --- |
| 1. Area sticker rendering | Draws a single emoji as text | Keep rendering checks when changing sticker code |
| 2. Unattended actions | Selects sources, reviews permissions and treats source text as data | Effective connector permissions and model behaviour depend on the account |
| 3. Destination privacy | Checks ownership and sharing during setup and update, including direct links | Manual confirmation may be needed, with no continuous monitoring |
| 4. App files | Verifies hashes against the installed plugin before publishing and on read-back where supported | A match proves equality with the installed plugin, so install only from a trusted source |

Platform references for [Notion sharing](https://www.notion.com/help/sharing-and-permissions), [Notion connector permissions](https://www.notion.com/help/notion-mcp) and [Claude scheduled tasks](https://code.claude.com/docs/en/routines).
