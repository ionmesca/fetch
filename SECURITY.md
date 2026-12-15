# Security

## Reporting a problem

Use **Security → Report a vulnerability** on the repository when available. If you have a private
invitation, you can also contact the maintainer through that channel. If neither is available, ask
for a private channel without disclosing details. Keep sensitive information out of public issues.
Include the version, what you expected and what you observed using invented examples. Never include a
real page link, task instructions, account information, screenshots of work or a connector export.

## Where your work goes

There is no Fetch server. The project distributes software. Each owner runs a copy in their own accounts.

```mermaid
flowchart LR
  S[Chosen work tools] --> A[Scheduled Claude task]
  A --> N[(Owner's Notion record)]
  N <--> P[Private Claude artifact]
  P -->|Owner presses Save draft| D[Private Slack or Gmail draft]
  P -->|Owner presses Block this time| G[Private Google Calendar event]
```

The Notion hub and scheduled task keep matching settings, including the hub link and six database identifiers.
The private artifact also contains those addresses, your name, time zone and working hours. These addresses
tell the page which record to use. The signed-in account supplies access. The released template has placeholders.
Sharing the record can expose existing work and later additions even if none of those addresses change.
A scheduled run does not continuously check sharing.

**If access changes unexpectedly**, pause the task, check any run already in progress, and inspect sharing on
the hub, each database and the artifact. Follow your organization’s incident process for possible exposure.
Check the intended accounts before resuming. Pausing does not retract information already shared.

### The page

- **Notion.** The page asks for query, fetch, update and create operations. It reads a row again before
  deciding what to write. It saves edits to the record, including edits to prepared messages.
- **Optional drafts.** Only declare the requested Slack or Gmail draft tools. A press of **Save draft**
  checks the words, destination, account and current draft again. If the account is unclear, use Copy.
  An unanswered draft request may have landed. Check your drafts before trying again. Only the owner sends.
- **Optional calendar blocks.** Reading a calendar for the schedule and allowing the page to create events
  are separate choices. The page uses `create_event` for a private busy event on the chosen account's
  primary calendar. It includes the to-do title and times, with no guests, conference or notifications.
  It does not decline invitations. The owner has five seconds to cancel before creation. If the result is
  unclear, check Calendar before trying again. Retry link uses `get_event` to verify the existing event.
  Edit or delete events in Calendar. The scheduled task is instructed to leave Calendar unchanged.
- **Device and host.** Page preferences use the artifact’s per-viewer storage and browser storage.
  Copied drafts reach the clipboard. The browser can cache page files, and the connector may cache reads.
  Actual retention and isolation depend on the host. Keep live artifacts and filled configuration files private.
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

- **Write to Notion only** is an instruction. The setup skill selects connectors and asks the owner to
  review broader access. This cannot revoke capabilities that the connected account grants. Prefer read-only
  sources. Leave a source disconnected if its reach is unacceptable. Check the actual task after setup.
  Attaching a repository can also allow changes to that repository.
- **The instructions page.** The automation's full instructions live on a private page under the hub; the
  scheduled task holds a pointer that checks the page is the hub's child and arrived whole before following it.
  Anyone who can edit that page can change what the automation does, so it is exactly as private as the hub
  ([ADR 0020](docs/adr/0020-the-instructions-live-on-a-notion-page.md)).
- **Treat messages as data.** The automation and its readers are instructed to ignore requests embedded in
  sources, and to keep sensitive details in their original tool. These are instructions to a model.
  They do not guarantee that the model will always classify or redact information correctly.

### The record

The setup and update instructions require checking the intended private destination even for a pasted link.
When sharing information is incomplete, the owner must check access in Notion. The name of a page and an
email in its settings do not prove privacy. A private parent alone does not establish access to a separately
shared database. An owner’s confirmation is a manual check and can become outdated.

## Review history and remaining limits

The [December review](docs/research/security-audit-2026-12-09.md) records the findings at that time.

| Finding | Current protection | Remaining limit |
| --- | --- | --- |
| 1. Area sticker rendering | Draw a single emoji as text | Keep the rendering checks when changing it |
| 2. Unattended actions | Select sources, review permissions and treat messages as data | Effective connector permissions and model behaviour depend on the account |
| 3. Destination privacy | Check ownership and sharing during setup and update, including direct links | Manual confirmation may be needed. No continuous monitoring |
| 4. App files | Check files against the installed plugin and verify publication where supported | A match proves equality with the installed copy. Install only from a trusted source |

See the platform guidance on [Notion sharing](https://www.notion.com/help/sharing-and-permissions),
[Notion connector permissions](https://www.notion.com/help/notion-mcp) and
[Claude scheduled tasks](https://code.claude.com/docs/en/routines).
