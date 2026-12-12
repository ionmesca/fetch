# Security audit of Fetch

Read on 9 December 2026 by a second model (gpt-6.1-sol, high effort) that did not write the code. Carried here as
dated evidence on 11 December 2026 after a privacy read, with the State column brought up to date and the old paths
mapped to this repository's. The security model as it stands: [../../SECURITY.md](../../SECURITY.md).

**Scope.** The audit read source only, at Fetch's first home: the page's views and its data seam, the two time
modules, the markup, the record's read and save module and its mapping and queries (now `app/` and `app/record/`), the
page build and the kit's `pack.mjs`, and everything in the plugin except the page's built files. It ran nothing and did
not open build output, screenshots, data or private files. It was asked for to answer whether the page's built code is
reviewed. Claude then checked finding 1 in the code and fixed it.

## Findings

| # | Finding | Severity | State on 11 December 2026 |
| --- | --- | --- | --- |
| 1 | A to-do's `Area sticker` (free text in the record) was drawn as markup: the mapping read it as is and the page put it into the page unescaped. Whoever can write that property, or steer the scheduled agent into writing it, could put links or controls on the page. Whether a script could run depends on the host's policy: not confirmed. | Blocker | **Fixed** the same day: read as one emoji of text, with a test, and always drawn as text. Released as template version 4 (change 4-1). |
| 2 | The scheduled agent's "never send" is wording, not a permission. Set-up connects whole services (Slack, calendar, mail) without asking for their send and write tools to be off, and neither the agent's instructions nor its readers' brief said that text inside a message, note or tool result is never an instruction. A crafted message could shift priorities, states, drafts or a brief the person later copies; it could send something only if the connected tools allow it. | Fix soon | **Partly addressed.** The rule that source text is material, never instruction, is in the template and in every reader's contract as change 5-2, in the draft of version 5. Set-up still does not ask for send tools to be off. |
| 3 | Set-up accepts a hub page as the person's own when it holds their email and the expected databases. Someone could share a look-alike hub and receive the person's work summaries. | Fix soon | **Open.** |
| 4 | Updates copied `app.css` and `app.js` from a shared template artifact by link, and new set-ups took the page from the skill's files. Nothing checked those bytes against reviewed source; the plugin held only the bundle. Whoever could republish the template or change the plugin reached every new install and every accepted update, with the page's Notion access. | Fix soon | **Fixed.** Set-up and update publish the app's files from the plugin's own folder only, checked against `SHA256SUMS` before publishing and again on what the page serves (released with template version 4). The readable source now lives in the same repository as the bundle, which `pnpm build` reproduces. |

## What it found sound

- Titles, drafts, context, activity, attributes and tooltips are escaped or set as text; the command list and toasts
  are built as text.
- Links from the record must be `https:`, so `javascript:` and `data:` links are dropped; links out carry
  `noopener noreferrer`.
- Queries pass record values as parameters; record text cannot choose a property or a target row.
- The page uses four Notion tools (query, fetch, update a page, create pages), the host's per-user document and the
  viewer's identity. It sends no message and makes no network call of its own.
- What stays on a device: the theme, the list's width and which groups are folded (browser storage; a group's key can
  be a person's or an area's name); look and read times (the host's per-user document); a copied draft on the
  clipboard; and the page's files in the browser's cache. To-dos and pending saves are in memory only.

## Not judged

What each connector is really allowed to do; who may merge to the plugin's source; how the Notion hub is shared; the
host's isolation, caching and content policy (the artifact build carries no policy of its own and relies on the
host's); whether an injected instruction succeeds in practice. The audit read; nobody has attacked a running copy.
