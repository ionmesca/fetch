# Fetch

Fetch keeps track of what you owe people and what you’re waiting for. A scheduled Claude agent
reads the tools you choose, updates a private list in your Notion and prepares replies.
You decide what to do next and send any messages yourself.

**[Set up my copy](START-PROMPT.md)** · [See an example](docs/how-it-works.md#one-request-end-to-end) · [Privacy and permissions](SECURITY.md)

## Get started

Fetch is in early alpha. You need Notion and a Claude account with Claude Code, artifacts,
connectors and scheduled tasks enabled. Each run uses your Claude plan. Check your organization’s
rules before connecting work tools.

1. Paste the [setup prompt](START-PROMPT.md) into a fresh Claude Code chat. If the plugin is
   already installed, run `/fetch:setup`.
2. Choose your sources, schedule and rules. You can start with Notion alone.
3. Claude creates your private Notion record and scheduled task, then runs once to check the result.
   If you choose a private Fetch page, open it in a new Claude session and allow access to the
   intended Notion account.

The [setup guide](docs/setup.md) covers manual steps, sign-in help and how to stop Fetch.

## Where your work goes

There’s no Fetch server. Your work lives in Notion. The task and page store links and identifiers
for your record. Keep all three private. You can share this repository or the demo below.

The task is instructed to write only to Notion. Connectors can grant broader access, so
[check permissions](SECURITY.md) before leaving it unattended. Three optional page actions use other accounts.

- **Save draft** puts a private draft in Slack or Gmail. You send it there.
- **Send** is off until you turn it on. It sends one prepared message on your press, with five seconds to
  undo. Choose colleagues only, or everyone with a review first.
- **Block this time** gives you five seconds to cancel, then adds a private busy event with the
  to-do title to your primary Google Calendar.

## Make it yours

| What you want | Ask Claude Code |
| --- | --- |
| Change sources, schedule, areas, projects or tone | `/fetch:setup update` |
| Preview an update without changing anything | `/fetch:update review` |
| Choose improvements to take | `/fetch:update` |
| Revisit skipped changes | `/fetch:update skipped` |

[Refresh the plugin](docs/setup.md#later) before checking for updates. Claude can help combine
overlapping automation rules. **If you redesigned your page, keep its source and choose to keep
your page.** Accepting new page files replaces your edits. You can still take compatible changes
to the automation and record.

## Try the demo locally

With Node 24 or later and pnpm 10, run these commands inside a clone.

```sh
pnpm install --frozen-lockfile
pnpm build:stand-in
```

Open `dist/fetch-stand-in.html` in a browser. It uses invented work, needs no account and resets on reload.

## Contribute

Read the [contribution guide](CONTRIBUTING.md), [architecture](docs/architecture.md) and
[open questions](docs/OPEN.md). Report security issues [privately](SECURITY.md#reporting-a-problem).

## Licence and branding

[Apache 2.0](LICENSE) covers Fetch. Keep the name and pup on your personal copy.
Public forks and products need their own branding. See the [brand policy](TRADEMARK.md)
and [third-party notices](NOTICE).
