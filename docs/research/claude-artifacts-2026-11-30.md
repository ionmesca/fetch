# Claude artifacts: what the platform allows

Read 30 November 2026 from the Artifact tool's own rules (its quickstart) and the `artifact-capabilities` skill
(runtime contract 0.2.98), first-hand. Carried here on 11 December 2026 from the design kit's research notes, keeping
the parts about a page like Fetch's; the notes on artifact types and on the Design System type stayed behind. The
platform changes: check a rule against the tool before relying on it.

## What an artifact is

One HTML page published on claude.ai. It runs in a locked sandbox. It starts private; the owner shares it.

## Hard limits

| Limit | What it means for a page |
| --- | --- |
| Scripts load only from cdnjs, jsDelivr (`/npm/`), unpkg, cdn.tailwindcss.com, code.jquery.com | A library must have a ready-made browser build on npm, pinned to an exact version. No `esm.sh`. Fetch bundles its script instead. |
| Stylesheets load only from Google Fonts | All CSS is inlined in the page or published beside it. |
| Fonts load only from Google Fonts | Any other font is inlined as base64 (Fetch inlines Figtree in `app.css`). |
| No fetch, XHR or WebSocket to outside hosts | No backend, API or library server. Data comes through Claude's own capabilities (below). |
| Images, CSS and data inlined or published beside the page | Icons and tool marks travel with the page (`kit-assets.js`). |
| A page is 16 MB at most | Room for a few inlined fonts, not many. |
| No `alert`, `confirm`, `prompt`, print, real form submit, or frames of other sites | Confirm steps and dialogs are built in the page. |
| Must work at 400 px wide and in light and dark | Both themes and a phone layout from the start. |

## Behaviour the platform gives

Declared per page as capabilities. A viewer is asked for consent where needed.

| Capability | Plain meaning |
| --- | --- |
| `db` | A small database per artifact: shared rows, private per-person rows, live updates. |
| `user` | Who is viewing. |
| `mcp` | The page calls the viewer's own connectors (Notion, Calendar, Sheets and others) with their sign-in. |
| `sample` | The page asks Claude a question and gets text or JSON back. |
| `artifact` | The page saves a new version of itself. |
| `room` | Live presence: who is here now. |
| `assets`, `downloads`, `files` | Uploads, saving a file, reading a Claude Code project's files. |
| `comments`, `dictation`, `tts`, `desktop` | Comment pins, speech to text, read aloud, install as a desktop app. |

Fetch uses `db` (what the viewer opened and their preferences), `user` and `mcp` (the viewer's Notion).

So behaviour for a page like this mostly comes from Claude itself. A UI library adds the on-screen behaviour (menus,
dialogs, tabs, drag, focus, keyboard), not data, sign-in or AI.
