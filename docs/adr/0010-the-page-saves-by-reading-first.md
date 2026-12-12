---
status: accepted
---

# The page saves by reading first, and Notion is the truth

Notion's SQL lags behind writes, writes cannot be conditional, and the owner or the automation may change the same row
at the same time. So each edit reads the row just before writing and decides what to write from that; a row the page
creates carries an action id and is looked up before it is made again; undo is a new edit, never a write-back of the
old value; and what the page saved stays on screen until a list read agrees. No edit is lost and nothing is created
twice, at the price of a save engine more complex than the page around it, and a narrow window that remains.
