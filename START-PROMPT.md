# Start Fetch

Sign in to Claude Code with `/login` and use Opus 5.5 or a newer model of that tier.
You need a Claude account with artifacts, connectors and scheduled tasks enabled.
Only Notion is required as a connection. [Setup and sign-in help](docs/setup.md)

On GitHub, choose **Code → HTTPS** and copy the address of the repository you trust.
Replace `<REPO_URL>` below and paste the block into a fresh Claude Code chat.

```text
Set up my private Fetch from <REPO_URL>. Guide me through any steps you can’t do here.

Reuse a matching clone or clone over HTTPS into an unused folder. For a private fork, help me check access if needed. Read README.md and AGENTS.md.

Install with claude plugin marketplace add <clone-path> and claude plugin install fetch@fetch-marketplace. If needed, guide me through /plugin instead.

Run /fetch:setup in a fresh chat or follow plugins/fetch/skills/setup/SKILL.md in this clone. Read only sources I choose. Keep my existing work and rules. Finish with the first-run checks, my private links and any unresolved issues.
```
