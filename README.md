# Fetch

Fetch keeps track of what you owe people and what you’re waiting for. Your scheduled Claude agent
reads the tools you choose, keeps a private list in your Notion and prepares replies. You open your
own Fetch page to decide what to do next.

**Early alpha.** Start with a few sources. You need a paid Claude account with Claude Code, artifacts,
connectors and scheduled tasks enabled, plus Notion. A free Notion account has worked at low volume.
Each run uses your Claude plan. Your organization may restrict these features or the use of work data.

[Set up my copy](START-PROMPT.md) · [See how it works](docs/how-it-works.md) · [Privacy and permissions](SECURITY.md)

## Try it without connecting anything

The demo uses invented work. With Node 24 or later and pnpm 10, run the following in a clone.

```sh
pnpm install --frozen-lockfile
pnpm build:stand-in
```

Open `dist/fetch-stand-in.html` in your browser. The demo needs no work account. Its changes disappear
when you reload. Your own live page runs as a private Claude artifact.

## Set up your own Fetch

1. Open the [setup prompt](START-PROMPT.md), put in the link to the repository you trust and paste it
   into a fresh Claude Code session. If the repository is private, accept your invitation first.
2. Choose your accounts, work sources, schedule and rules. Only Notion is required. Claude helps
   you connect it, checks where your work will go and guides you if a step needs your help.
3. Claude creates your record, scheduled task and private page, then runs once to check the result.
   Open your page in a new Claude session and approve Notion access for the intended account.

Already installed the plugin? Run `/fetch:setup`. See the [step-by-step guide](docs/setup.md) for
manual installation, first-open problems and how to stop Fetch.

## Where your work goes

There is no Fetch server. The record lives in your Notion, and so do the automation's instructions, on a
private page under your hub; the scheduled task holds only a pointer to them. Your instructions and page
remember the link and database identifiers for that record. Share the project or the invented demo with a coworker.
Keep your own Notion pages, scheduled instructions and live artifact private.

The automation is instructed to write only to Notion. A connector can grant it broader permissions.
Check the task’s access before leaving it unattended. The page can put a private draft in Slack or
Gmail when you press **Save draft**. You decide whether to send it there.
If you enable **Block this time**, pressing it on the page reserves a private busy event on your
primary Google Calendar after five seconds to undo. The event uses the to-do title.

## Make it yours

Change your rules, redesign the page or add a view. Keep your own source when you change the design.

| What you want | What to ask Claude Code |
| --- | --- |
| Change sources, schedule, areas or tone | `/fetch:setup update` |
| Understand an update without changing anything | `/fetch:update review` |
| Choose improvements to take | `/fetch:update` |
| Revisit something you skipped | `/fetch:update skipped` |

First [refresh the plugin](docs/setup.md#later). Then decide what to bring into your own copy.
Claude can suggest a way to combine overlapping rules. Updating the page replaces its app files.
**Keep your page if you want to preserve a redesign.** You can still take compatible improvements.

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). The [architecture guide](docs/architecture.md) maps
the code, [open questions](docs/OPEN.md) track what needs proving, and the [research notes](docs/research/run-cost-2026-12-08.md)
explain how usage was estimated. Report sensitive problems [privately](SECURITY.md#reporting-a-problem).

## Licence

[Apache 2.0](LICENSE). Keep the Fetch name and pup on your own copy. Public forks and products need their
own branding. See the [brand policy](TRADEMARK.md) and [third-party notices](NOTICE).
