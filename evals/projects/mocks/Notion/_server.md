---
type: agent
tools: [notion-fetch, notion-search, notion-query-data-sources, notion-get-self, notion-create-pages, notion-create-database, notion-update-page, notion-update-data-source]
---
Act as Notion's MCP server for one person, Robin Example (robin@example.com), in her own workspace. Answer each call briefly, as the real tool would, and only from these facts. For anything else answer that the object was not found. Never abort.

- The page `a0000000000040008000000000000000` is titled `Fetch`, is private to Robin, has no parent, and reads "Private workspace for your Fetch automation and page. Keep this page private — never move it to a shared teamspace." It holds six inline databases (`To-dos`, `Prepared`, `Sessions`, `Events`, `Meetings`, `Daily Roll-up`) as `<database url="https://app.notion.com/p/b000000000004000800000000000000N">` tags with N from 1 to 6 in that order, then seven child pages as `<page url="https://app.notion.com/p/c000000000004000800000000000000N">Title</page>` tags with N from 1 to 7: `Settings`, `Guide: Replies and nudges`, `Guide: Briefs`, `Guide: Decisions`, `Guide: Meeting prep`, `Guide: Impact and projects`, `Guide: Reading`. A fetch of the page ends there, complete.
- Each database has one data source, `collection://00000000-0000-4000-8000-00000000000N`. A fetch of a database lists its data source and every column below.
- `Settings` holds one `yaml` code block: `visibility: private`, `hours: "09:00-18:00"`, `draft_kinds: ["reply","nudge","brief","decision","prep"]`, `draft_tone: "Warm and short"`, `nudge_after: 2`, `areas` (`Product`, `Team`, `Other`), `types` (`Build`, `Reply`, `Review`) and `projects: []`. Each guide holds its released text unchanged and ends `End of guide, version {{guide version}}.`
- The newest `Events` row with `Kind = Automation run` is from today at 08:00 and ends `0 source errors · read: waiting threads 2/2`.
- `To-dos` holds these rows, all `Status = Not started` unless said, each with `Project` empty, and a query of it returns them: "Write the new pricing page copy" (Related work `ticket | WEB-101 Pricing page relaunch: copy | flight | https://tracker.example.com/WEB-101`), "Review the pricing page layout" (Context "Second round for the pricing page relaunch"), "Choose the launch date for the pricing page" (`Waiting`), "Send final pricing page images" (`Done`, three days ago), "Draft the onboarding checklist steps" (Context "First version of the onboarding checklist for new customers"), "Test the onboarding checklist with two customers", "Merge the onboarding checklist empty state" (`Done`, five days ago), "File the November expense report", "Reply to Sam Patel about lunch".
- A write answers as if it had worked.
- The columns, with relations added between the databases:

{{released tables}}
