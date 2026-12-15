# Start Fetch

Use a fresh Claude Code chat signed in with your paid Claude account (`/login`), with Opus 5.5 or a
newer model of that tier. Your account needs artifacts, connectors and scheduled tasks. Notion is the
only required connection. [Setup guide and sign-in help](docs/setup.md).

Replace `<REPO_URL>` with the trusted repository link and paste the block into Claude Code.

```text
Set up my private Fetch from <REPO_URL>. Guide me through any step you can’t do here.

Use my existing clone if it matches this repository. Otherwise clone into an unused folder with GitHub CLI or SSH. If access fails, help me check the invitation and sign in with gh auth login in a terminal.

Read README.md and AGENTS.md. Install the plugin with claude plugin marketplace add <clone-path> and claude plugin install fetch@fetch-marketplace. If necessary, walk me through the equivalent /plugin commands.

Run /fetch:setup in a fresh chat or follow plugins/fetch/skills/setup/SKILL.md in this clone. Use only sources I choose. Keep my existing work and rules. Finish with the first-run checks, my links and any issues still open.
```
