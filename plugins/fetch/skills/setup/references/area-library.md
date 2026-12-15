# Area library

The area model and starter fields for `setup`, `update` and `change-areas.md`.

## The area model

1. **Three questions, one field each.** What is it for: `Area`. What kind of work is it: `Type`. Who is it with: `People`. No field repeats another.
2. **An area names a subject.** Never a kind of work ("Reviews", "Automations", "Design support": "support" is a kind of work, so a to-do that supports a project goes to that project's area). Never who asked. Name the subject, not the people: "Design", not "Design team" (a team's field of work can be an area, under the field's name: see the ladder).
3. **A type names an activity:** a line for a timesheet (`Review`, `Planning`, `Admin`), never a subject. Six to ten types, each `{ name, covers }` saying what kind of to-do belongs in it (bare strings still read with no `covers`).
4. **The ladder.** An area is ongoing and says what the work is for; subjects nest from a team's field of work down to a product area inside it. Take each area from the lowest ongoing rung holding three or more of the person's to-dos in the window (at first set-up, where there are no to-dos yet, count the threads and meetings of the last two weeks on the subject instead): the field where they do a little across it, the product area where one part is a real share. Something with an end is a project and goes in `projects:`, not as its own area. Five to eight areas plus `Other` (always last, `📁`, `covers: "one-offs that fit nowhere else"`).
5. **Where names come from, in order.** The person's own words for the subject first; then the organisation's list (`area-library-company.md`, when an edition puts one beside this file) or the starter table below, only when the to-dos are plainly about that thing.
6. **Who changes what.** The scheduled agent files `Area` and `Type` by `covers` and never adds either. Areas change only through `update` Step 8 and [change-areas.md](./change-areas.md), on the person's yes.
7. **Optional team.** An area in `Settings` may also carry an optional `team` key, such as `team: "Harbour"`, naming the team that area belongs to. Teams only appear on the page in an edition that brings them, and the `team` value must match the edition's team name; leave it out when an area has no team or the edition brings none.

## Starter fields

Adapt `covers` lines below to the person's actual projects, teams and words. Choose every sticker as the **first emoji** of the picture that fits in [area-pictures.md](./area-pictures.md) — any sticker outside that file draws a plain folder.

| Starter area | Sticker | `covers` (adapt to the person) |
| --- | --- | --- |
| `<Product area>` | 🧩 | core product features, specs, launches and fixes (use the product area's real name; split into separate ongoing areas when one part is a large share of their work) |
| `Design & brand` | 🎨 | visual identity, design system, UI craft and brand assets |
| `Engineering & platform` | 💻 | codebase, architecture, reliability, releases and technical debt |
| `Customers & accounts` | 💼 | customer requests, deals, renewals, onboarding and escalations |
| `Support & community` | 🎧 | support queues, user issues, help docs and community threads |
| `Marketing & growth` | 📣 | launches, campaigns, website, content and external comms |
| `Strategy & goals` | 🎯 | roadmaps, quarterly goals, OKRs, leadership alignment and priorities |
| `Team & hiring` | 👥 | 1:1s, recruiting, interviews, onboarding, coaching and team rituals |
| `Operations & tooling` | ⚙️ | internal tools, processes, vendors, IT and workspace upkeep |
| `Finance & legal` | 💰 | budgets, billing, contracts, compliance and security reviews |
| `Research & discovery` | 🔍 | user interviews, experiments, prototypes and analytics |
| `Other` *(always last)* | 📁 | `one-offs that fit nowhere else` |

## Starter types

| Starter type | `covers` |
| --- | --- |
| `Deep work` | focused solo creation: designing, coding, researching, analysing or drafting specs |
| `Review` | feedback, edits or sign-off on someone else's work |
| `Decision` | a call or trade-off to make or get made |
| `Communication` | messages, replies, updates, memos or announcements written for others |
| `Meeting prep` | material, demos or talking points for an upcoming meeting |
| `Planning` | scoping, roadmapping, sequencing or breaking down upcoming work |
| `Admin` | access, forms, expenses, bookings, scheduling and routine housekeeping |
| `Automation` | building or tuning scripts, workflows, prompts or agent setups |
