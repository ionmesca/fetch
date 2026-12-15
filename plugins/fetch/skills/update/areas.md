# Area and type review

Use the sibling setup skill as `<setup folder>`. Work with temporary files outside the repo. Query `To-dos` for every open row (`Status` not in `Done`, `Not mine`) plus every `Done` row with `Done at >= today - 35 days` (paging to the end; keep `id`, `Title`, `Area`, `Area sticker`, `Type`, `Status`, `Done at`, `Context`). Write the hub's `Settings` text and those rows to two files and run `python3 <setup folder>/scripts/check-areas.py <settings file> <rows JSON>` (its header defines all seven tests; never judge them by eye). Trust its last line (`review: …`).

   **On `review: none`:** finish without mentioning areas, types or this review at all — not even to say it passed.

   **When the last line names one or more tests:** draft one short fix following [area-library.md](../setup/references/area-library.md) for every test that fired:
   - **Covers** (`covers`, `type-covers`): draft missing area `covers` from each area's rows, and missing type `covers` from the starter table (or from that type's rows for a custom type); never rewrite rows or rename, merge or remove a type.
   - **Stickers** (`sticker`, `mixed`): where rows disagree, `Settings`'s sticker wins if it is in [area-pictures.md](../setup/references/area-pictures.md); pick from that file only when it is missing or not in it (never re-pick a drawable sticker merely because another would fit better).
   - **Moves and renames** (`other`, `type-like`): from `Other`, propose a subject as a new area or fold it into an existing area's `covers` only when it has **three or more** rows in the window (smaller groups stay in `Other`). A `type-like` hit is a prompt to look, not a verdict (an area that is plainly a project or team keeps its name and needs no change); otherwise rename it when its rows share one subject, or re-file each row into the area it is about when they span several subjects rather than renaming the bag.
   - **Retire** (`retire`): offer to retire any idle area (`Settings` only, leaving old rows and its select option in place; see `change-areas.md`).

   Show **one short proposal** as a table of **at most ten rows** (`Area | What changes | Sticker | Covers | To-dos moving`, counts only in the table; label a type-like area whose rows move `Re-file and remove`, and an area nothing uses `Retire (idle)`), with a short list underneath for rows moving between areas (one line per destination area, at most ten titles, then `and N more`) and, when type `covers` are drafted, one short block under it (`Type | Covers`, no counts; omit the areas table if only type `covers` fired). Note in one line that the table counts the window (open and done in the last 35 days), while applying the changes touches every row of an affected area with no date cutoff. Ask **once** (`AskUserQuestion` when available, offering **Apply these changes** and **Keep as they are**, else in text), confirming any drafted `covers` in the same question:
   - **On yes** (or adjusted yes): apply approved changes via [change-areas.md](../setup/references/change-areas.md) (type `covers` through its `Settings`-only path).
   - **On no:** leave settings and rows unchanged. Do not ask again this run.
   - If the owner explicitly chooses to keep a flagged type-like or idle area and stop future suggestions for it,
     collect one sentence describing it in the same choice. Save its `covers` and `keep: true` together via
     [change-areas.md](../setup/references/change-areas.md) Step 6. Only the type-like and retire checks read this flag.
