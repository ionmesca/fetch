# Fetch

Fetch is a pup that keeps your to-dos. A scheduled Claude agent reads whichever tools you connect (chat, calendar,
meeting notes, tickets, code, email or any other connected app) and keeps a private Notion record of what you owe and what is owed to you, with
replies, nudges and briefs drafted for you to send. Your own Claude artifact page shows the record and lets you work
it: tick, snooze, plan your day, copy a draft. Two skills install and update your copy, and from then on it is yours to
change by asking Claude.

**Status: early alpha.** Fetch has run end to end on a few accounts. This first standalone marketplace release
(`7.0.0-alpha`, template version 7) is still a draft and has not been tested through a fresh installed `/fetch:setup` or
`/fetch:update` yet ([docs/OPEN.md](docs/OPEN.md) lists what is unproven).

## See it

The page runs over an invented record without any account. With Node 24 or later and pnpm:
`pnpm install && pnpm build:stand-in`, then open `dist/fetch-stand-in.html` in a browser. Every to-do, name, channel and meeting on it is made up
([host/fixtures.mjs](host/fixtures.mjs)).

## Install

You need **Claude Code signed in with your Claude account (`/login`), not an API key**, on a paid plan with artifacts,
connectors and scheduled tasks (Pro, Max, Ultra, Team or Enterprise; on Team and Enterprise an owner must have artifacts,
artifact connectors and scheduled tasks turned on).

You also need **Notion** connected on the account Fetch runs on (a **free Notion account** works; Notion is the only
supported record store for now, and other stores such as the artifact's own database, Google Sheets or Airtable are not
supported yet). Every other source is optional: Slack or another chat, Google or another calendar, meeting notes, Linear,
Jira (through the Atlassian connector), GitHub, email, or any other connector in your session.

This repository is a Claude Code plugin marketplace with one plugin, `fetch`. While the repository is private, the
quickest way to start is to paste [START-PROMPT.md](START-PROMPT.md) into a fresh Claude Code session. Or clone the
repository locally and run these in Claude Code:

```
/plugin marketplace add /path/to/fetch
/plugin install fetch@fetch-marketplace
/fetch:setup
```

Once the repository is public, `/plugin marketplace add <owner>/<repo>` will work without cloning first. If you run
`claude plugin validate`, the red `LICENSE` line before `Validation passed` is expected while the repository is private.

`/fetch:setup` checks Notion, lists every connector present in your session with what Fetch could pick up from it,
suggests connectors worth adding for the other tools you use, asks your areas, schedule and any rules of your own, then
creates the private Notion record, the scheduled automation and your page, and runs the automation once to prove it.
What it does, step by step: [docs/setup.md](docs/setup.md).

## Update

When installed from a local clone, run `git pull` in your clone first, then `/plugin marketplace update fetch-marketplace`.
Once installed from a published repository, auto-update is off for marketplaces other than Anthropic's: turn it on under
`/plugin` → Marketplaces, or run `/plugin marketplace update fetch-marketplace` when a new version is out. Then run
`/fetch:update`: it lists what improved in the template since your set-up, merges each change where your copy still
matches the template, and asks where you changed the same spot.

## What it touches

- **Private:** the record sits under a private `Fetch` page in your Notion. Your page is a private artifact on your
  account, and it reads your Notion through your own connector.
- **Nothing is sent for you:** the automation reads your tools and writes to Notion only; anything to send becomes a
  draft you copy and send yourself. The security model: [SECURITY.md](SECURITY.md).
- **Runs cost usage:** each run of the automation draws on your plan, roughly a few dollars at API list prices.
  Twice a day on weekdays is the default; once a day is fine too.
  Figures: [docs/research/run-cost-2026-12-08.md](docs/research/run-cost-2026-12-08.md).

## Learn more

- [docs/how-it-works.md](docs/how-it-works.md): the three parts, one request end to end, what the page can do.
- [docs/automation.md](docs/automation.md): what the scheduled agent reads and writes, and every setting.
- [docs/architecture.md](docs/architecture.md): the code, for contributors. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Fetch's public licence will be chosen before this repository is published. While the repository is private, people
invited to it may run, use and modify their own copy of Fetch for themselves, with no permission to redistribute it. The
third-party works this repository and the page carry are listed, with their licences, in [NOTICE](NOTICE).
