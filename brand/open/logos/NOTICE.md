# Tool logos: sources, licences and trademarks

These files show which tool a piece of work came from. Each mark is a trademark of its owner, used here only to name
that tool. Using a mark does not mean its owner endorses, sponsors or is affiliated with Fetch. The licences below cover
the SVG files. They grant no trademark rights.

Every file was fetched on 11 December 2026. The exact URL, the SHA-256 of the downloaded file and the owner of each mark
are in `logos.json`.

## Sources

| Tools | Source | Version | Licence |
| --- | --- | --- | --- |
| Slack, Notion, Google Calendar, Gmail, Google Drive, Google Meet, GitHub, Jira, Confluence, Atlassian, Figma, Zoom, Loom, Discord, Asana, Trello, Cursor, Claude, Claude Code | [gilbarbara/logos](https://github.com/gilbarbara/logos), `logos/<file>.svg` | commit `875d71c5a8e4aa90a33f8b3ea15b8945de9cc183` | CC0 1.0 Universal ([LICENSE.txt](https://github.com/gilbarbara/logos/blob/875d71c5a8e4aa90a33f8b3ea15b8945de9cc183/LICENSE.txt)) |
| Linear, Webflow | [Simple Icons](https://simpleicons.org), npm `simple-icons`, `icons/linear.svg` and `icons/webflow.svg` | 16.40.0, the version Fetch already pins | CC0 1.0 Universal |
| Microsoft Teams | Wikimedia Commons, [File:Microsoft Office Teams (2025–present).svg](https://commons.wikimedia.org/wiki/File:Microsoft_Office_Teams_(2025%E2%80%93present).svg) | upload of 29 Oct 2025 | Public domain, `{{PD-textlogo}}`, tagged `{{Trademark}}` |
| Outlook | Wikimedia Commons, [File:Microsoft Outlook Icon (2025–present).svg](https://commons.wikimedia.org/wiki/File:Microsoft_Outlook_Icon_(2025%E2%80%93present).svg) | upload of 3 Oct 2025 | Public domain, `{{PD-textlogo}}`, tagged `{{Trademark}}` |

CC0 1.0 asks for no attribution, and Commons' public-domain files carry no copyright. The sources are listed anyway, so
anyone can check them. Commons marks `{{PD-textlogo}}` files as public domain because they are too simple to be
copyrighted in the United States. They may still be protected in other countries.

## Owners

Slack: Slack Technologies, LLC (Salesforce). Notion: Notion Labs, Inc. Google Calendar, Gmail, Google Drive, Google Meet:
Google LLC. Linear: Linear Orbit, Inc. GitHub: GitHub, Inc. Jira, Confluence, Atlassian, Trello: Atlassian. Loom: Loom,
Inc. (Atlassian). Figma: Figma, Inc. Zoom: Zoom Communications, Inc. Microsoft Teams, Outlook: Microsoft Corporation.
Discord: Discord Inc. Asana: Asana, Inc. Webflow: Webflow, Inc. Cursor: Anysphere, Inc. Claude, Claude Code: Anthropic PBC.

## What was changed

- **Rebuilt from an allowlist.** Only drawing elements and drawing attributes were kept, the same lists as the kit's
  `lib/logo.mjs`. Titles, comments, `<style>` blocks, unused ids, sizes and XML declarations were dropped. Inline
  `style` colours became attributes. Gradient ids were prefixed with the logo's name, so several marks can share a page.
  No file has a script, link, external reference, embedded image, font or text.
- **Placed on one square.** Each file is `viewBox="0 0 24 24"` with the original paths inside one transform. Marks are
  sized by their measured ink, not by their file's box. A dense tile (Trello, Google Calendar) sits at about 19.5 units,
  a disc at about 20.5, and an open mark (Slack, Claude) at up to 22. Long thin marks (Figma, Webflow, Claude Code) run
  to 23 on their long side. Linear and GitHub were then taken down 6%, because as solid discs they looked bigger than
  their neighbours.
- **Dark files.** On navy `#0F172B`, three marks would disappear: GitHub (`#161614`) and Cursor (`#26251E`) are repainted
  in `#F1F5F9`, the dark page's text colour. Notion becomes its dark-mode form: a light outline and N with no white
  page. Coloured marks keep their colours and have no dark file.
- **Colour for single-colour files.** Simple Icons files have no colour, so Linear is filled with `#5E6AD2` and Webflow
  with `#146EF5`, the brand colours Simple Icons records. Neither brand has a multi-colour mark.

## Which version of a mark

- **Google:** the flat 2020 Workspace icons (gilbarbara's `*-2020.svg`). Gilbarbara also has Google's newer gradient
  icons, but those use masks and blur filters that the kit's sanitiser refuses, and they blur at 16 px.
- **Atlassian family (Jira, Confluence, Atlassian):** the gradient marks from before Atlassian's 2024 redesign. The new
  tile icons are in no openly licensed source we found: not in gilbarbara/logos, devicon or Simple Icons, and Commons only
  has wordmarks.
- **Microsoft (Teams, Outlook):** the 2025 icons, from Commons. Gilbarbara only has the 2018 Teams icon and has no
  Outlook.

## Not included

- **Granola.** Granola is in none of gilbarbara/logos (at the commit above), devicon 2.18.0, Simple Icons 16.40.0 or
  `@lobehub/icons-static-svg` 1.107.0, and there is no Granola logo on Wikimedia Commons. The only other source is
  Granola's own website, and nothing there grants an open licence to redistribute the logo. Until an openly licensed
  file appears, Fetch should show Granola without a mark, the way Slack has none today.
