---
status: accepted
---

# A team is text on the to-do's area, and an edition brings the teams

Some groups of owners work in teams and wanted to see their work by team, with each team's own drawing where the
page shows an area. On 14 December 2026 a to-do gained a team.

A team belongs to an area. The record carries it as `Area team`, Text, on every row beside `Area`, as `Area sticker`
and `Project kind` travel with their fields, because the page reads the record and cannot read `Settings`
([ADR 0015](0015-a-project-is-text-on-the-to-do.md)). The page reads it for the area whole, by the rule it reads the
sticker by, and puts the area's team on every to-do of the area: rows that disagree, or that were written before the
record had the property, are still one area with one team. A to-do with no area has no team.

The record names a team; it holds none of its pictures. An edition brings the teams through the brand seam: each a
name, a colour cut and a folder picture ([architecture.md](../architecture.md), "An edition"). The page matches the
record's name to the edition's with case, accents and marks set aside. Where they match, Work can group by Team
under the team's cut, the big folders of Track progress wear the cut, and every other folder of the area wears the
team's folder picture in the colour the area's folder already had. The open edition brings no teams.

## Considered Options

- **The team from the person a to-do is with.** Rejected: a to-do has several people or none, the record does not
  say which team a person is in, and no colleague directory ships
  ([ADR 0013](0013-no-colleague-directory-ships.md)). An area is one field the automation already sets on every
  to-do, and the owner already tells it what each area covers.
- **Teams as their own record, with a relation.** Rejected for the reason a database of projects was (ADR 0015): a
  seventh database to set up, migrate and keep in step, for what is a name. The pictures could not live there
  either: they are an edition's licensed material and never enter a record.
- **The team from the area's name.** This was the prototype's rule: an area named as a team wore its pictures, and a
  hand-written list gave other areas an owner. Rejected: a renamed area lost its pictures, and the list lived in the
  build, where no owner could change it.
- **The team's pictures in the record or the settings.** Rejected: the record is each owner's own and openly
  shaped, and an edition's drawings may be licensed. Only the name crosses.
- **An edition chooses its folders' colours.** Left out: an area keeps the colour its folder has, so two areas of one
  team stay apart, and bringing teams recolours nothing an owner has learned.

## Consequences

- With no teams brought the page is unchanged, whatever the record holds: no Team pill, every folder as it was.
  With teams brought to a record that has no `Area team` yet, Team is offered and every to-do is under No team.
- A team the edition did not bring is still a group in Work by Team, under its name, with no drawing; its areas keep
  their folders.
- A team's name is its key. Renaming a team means rewriting `Area team` on its areas' rows and the name in the
  edition; until both are done the area is under the old name, without pictures.
- Two rows of one area can never be in different teams on the page. A to-do cannot be moved to another team except
  by moving it to another area.
- The stand-in brings five made-up teams when its address asks (`?teams`), so the checks draw teams without any
  edition's material in this repository.
