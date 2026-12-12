---
status: accepted
---

# Six fixed states, and snooze is not a state

The automation, the page and the owner's own Notion views need one small shared vocabulary for where a to-do stands,
and Notion's native Status property cannot be created cleanly through the connector. So a to-do's state is a plain
select of Maybe, Not started, In flight, Waiting, Done and Not mine, and a snooze is a time plus the state it had kept
beside it, so a wake restores exactly what was there. The list is simple and restorable, and costly to extend once
every copy holds data in it.
