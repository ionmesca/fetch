---
status: accepted
---

# A project is text on the to-do, and the automation decides whether a to-do belongs

People work towards things that have a name and an end (an epic, a goal, a roadmap item, a launch), and wanted Track
progress to show what was done for each. On 14 December 2026 a to-do gained a project.

A to-do carries `Project` and `Project kind`, both Text. The list of projects is `projects:` in `Settings`, each with
a `name`, a `kind` and a `covers` line. The automation files a to-do to a project when its work plainly moves that
project forward, and leaves `Project` empty otherwise; when the project was not named outright it writes its reason
into `Field reasons`. It never creates a project. A to-do has one project or none, and a project may span areas.

`Project kind` is written on every row beside `Project`, as `Area sticker` is beside `Area`, because the page reads
the record and cannot read `Settings`.

## Considered Options

- **A Select property, like `Area`.** Rejected: Notion replaces a select's whole option list on every change and drops
  the value from rows whose option is left out, which is why changing areas needs a backup and a six-step procedure.
  Projects come and go far more often than areas. Text needs no option list, a project that ends simply leaves
  `Settings`, and a rename is a rewrite of rows.
- **A database of projects with a relation.** Rejected for now: a second thing to set up, migrate and keep in step for
  what is a name and a label.
- **Parts and sub-to-dos (`Part of`, `Parts`).** Rejected: a project is not a to-do. On a real record `Part of` was
  never used.
- **Filing only when the project is named.** This was the first rule. The owner turned it down: a project exists
  first and to-dos arrive after, so the automation has to decide. A dry run of the deciding rule on a real record
  (131 to-dos, seven projects) filed 52 and left 79; 45 of the 52 were named in the title, and following a signal
  literally (a repository the project shares with other work) would have filed nine wrongly. So the test is always
  whether the work plainly moves the project forward, and the signals are evidence for it.
- **A marker for "checked, belongs to none".** Left out: an empty `Project` is read again each run. It costs no extra
  reads, and a to-do can gain a project when its context grows.

## Consequences

- A record with no `projects:` costs a run nothing and the page shows an area's to-dos as one list.
- The page works on a record that has neither property yet (it reads whatever a row holds).
- The automation does not correct a `Project` it set; the person does, and that locks it. The page has no control for
  it yet, so a correction is made in Notion.
- `Effort` was not available as the name: it is already the field that says `Light` or `Deep`.
