# Start Fetch

Sign in to Claude Code with `/login` and use Opus 5.5 or a newer model of that tier.
You need a Claude account with artifacts, connectors and scheduled tasks enabled.
Only Notion is required as a connection. [Setup and sign-in help](docs/setup.md)

For the public version, [copy the install command](README.md#get-started).
If you'd like Claude to install Fetch for you, replace `<REPO_URL>` with the HTTPS address
from **Code → HTTPS** on the GitHub repository you trust. Paste this into Claude Code.

```text
Help me set up my private Fetch.

If Fetch is missing, run claude plugin install fetch --marketplace <REPO_URL>. Check the marketplace source first and ask before switching an existing installation. For a private fork, help me check access if needed.

If --marketplace is unsupported, add the same source with claude plugin marketplace add, then run claude plugin install fetch@fetch-marketplace.

If /fetch:setup is available, run it. Otherwise guide me to open a fresh Claude Code chat and run /fetch:setup. Read only sources I choose. Keep my existing work and rules. Finish with the first-run checks, my private links and any unresolved issues.
```
