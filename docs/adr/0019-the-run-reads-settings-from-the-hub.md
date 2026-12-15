---
status: accepted
---

# The run reads Settings from the hub, where the owner changes them

`Settings` lives in two places: the YAML block under the hub page's `Settings` heading, and the same block at the top
of the scheduled task's instructions. Until now the run read only the task's copy, and only `/fetch:update` and
`/fetch:setup` could change it. An owner who edited the hub saw nothing happen; one who wanted other working hours had
to run a skill. On 14 December 2026 the page gained a Settings view that changes `Settings` on the hub, and the run
began to read them from there.

The hub's block is the live `Settings`. Two writers may change it, each its own fields:

- **The owner**, on the page's Settings view or in Notion: working hours, the `options` (drafts, tone, nudge,
  meeting prep, own work, open to-do target), `own_rules`, and each source's `enabled`. Only the owner can know these.
- **The run**, for the fields Fetch keeps up to date itself (areas, types, `projects:`, key people). Whatever the run
  writes there, it never changes the owner's fields above. (This change does not yet make the run write; the page
  shows these fields as kept by Fetch and offers no control for them.)

Each run starts by fetching the hub (if `hub_page_url` is empty, by finding the page that holds the `To-dos`
database) and reading its block. Where it parses, it is `Settings` for that run, except `notion`, `setup` and
`person.timezone`, and any group the hub's block lacks, which come from the task's copy: `notion` and `setup` say where
the record and the task are, and a run must not lose its record because a hub edit broke them; the time zone is also in
the page's config and the task's schedule, which only `/fetch:setup` changes. If the hub cannot be found or fetched or
its block does not parse, the run tries once more; if that fails too, it uses the task's copy for everything else
(names, time zone, where the record is), reads no outside source in that run, still does the work that needs only the
record, and says so in its heartbeat (`settings (hub not read, sources skipped)` under errors, counted like a source's),
so the page shows that Settings were not read (shape.mjs reads the errors part). Without the owner's current Settings,
a run reads no outside source because the task's older copy can still show a source as enabled after the owner turned
it off on the hub.

`/fetch:update` and `/fetch:setup` keep both copies; when they differ outside `notion`, `setup` and the time zone,
the hub's value wins, since that is where the owner changed it (unless the hub's block does not parse). The task's copy
stays as the fallback for everything except outside sources and as what a new task starts from.

The page writes the hub the way it writes the record (adr/0010, Notion is the truth): it reads the block just before
the write, works the edit out on what Notion holds, writes it as exact old → new text with `notion-update-page`
(`update_content`) so the block's comments and layout stay, reads it back, and says Saved only when the hub holds it.

## Considered Options

- **Keep the task's copy as the only one the run reads, and have the page change it.** Rejected: the page cannot
  reach the scheduled task, and the owner's hub is where they already look.
- **Read every group from the hub, `notion` and `setup` included.** Rejected: a broken id there would cost a run its
  record, and neither group is the owner's to change on the page.
- **Settings in the page's own storage.** Rejected: the run cannot read it, and Notion is where the record is.
- **Make every field editable.** Rejected by the owner: what Fetch can keep itself (areas, types, projects, key
  people) it should keep, so the owner sets up as little as possible.

## Consequences

- An edit on the hub takes effect from the next run, with no skill to run.
- A run reads one page more (the hub), a single `fetch`.
- The two copies can drift between updates; the run never uses a stale task copy while the hub reads, and an update
  brings the task's copy back in step with the hub.
- When the hub cannot be read after a retry, the run skips every outside source (preventing a read of a source the owner
  turned off), still runs record-only work from Notion, and flags `settings (hub not read, sources skipped)` so the page
  shows Settings were not read. The next run that reads them starts from the last run that read sources, so nothing that
  came in between is missed.
- Time zone stays read-only on the page, and the run keeps the task's: the page's config and the task's schedule hold
  it too, and only `/fetch:setup` changes all three.
- How `update_content` and a fetched hub's code block behave on a real hub is not yet proved (OPEN.md).
