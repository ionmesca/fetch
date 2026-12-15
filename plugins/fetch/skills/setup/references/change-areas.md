# Changing areas safely

Use this procedure whenever areas change on an existing Fetch record: renaming, merging, adding, retiring, removing, re-stickering, or moving to-dos out of `Other`. Used by `/fetch:setup update` and by `/fetch:update`'s area review.

The order below never loses a row's area: Notion drops a select option's value from every row holding it if that option is removed first, and `ALTER COLUMN … SET SELECT(…)` replaces the entire option list.

If the only changes are in `Settings` — retiring an area, editing an area's or type's `covers`, or setting `keep: true` (nothing added, renamed, merged, removed, re-stickered or re-filed) — skip straight to Step 6. **Retiring** changes `Settings` only: the area leaves `areas:`, so nothing new is filed there; its old rows keep their `Area` and sticker, and its select option stays while any row holds it.

## Before you start

Confirm the exact plan with the person: every rename, merge, new, retired or removed area, sticker change, `covers` edit, and (for moves out of `Other` or moves touching rows whose `Area` is locked) which to-dos move. Check that:

- Every area follows the model and sticker rule in [area-library.md](./area-library.md) and [area-pictures.md](./area-pictures.md) (`Other` stays last with `📁`).
- You hold `todos_ds_id`, the hub page URL, and the current instructions as read from the [instructions page](./instructions-page.md) (or, on an older copy without one, the scheduled task's instructions and full configuration).

## Steps

1. **Count and back up every affected row.**
   - `fetch` the `To-dos` database schema to hold the complete list of existing `Area` select options and their colours.
   - Query `To-dos` across **all** rows — open **and** closed (`Done` and `Not mine`, no date cutoff) — paging to the end:
     - For every area being renamed (every row of it, even when the sticker stays the same), merged, removed or having its sticker changed/unified: find every row with that `Area` (for a sticker-only fix, only rows whose `Area sticker` differs from the target sticker).
     - For a move out of `Other` (or another area) into a new or existing area: collect the exact list of approved row IDs.
   - **Check `Person-locked fields` on each row:** a row whose `Area` is in `Person-locked fields` (or `Area sticker`, for a sticker-only change) is re-filed **only** when the person's approval named that move (for example, they approved renaming or merging that area, changing its sticker, or moving those rows). When you rewrite such a row, **keep its `Person-locked fields` untouched** so the lock stays. Leave any unapproved locked row untouched and do not remove its `Area` option in Step 5.
   - Record the before counts per area.
   - **Save a backup where the person can get it back:** write every affected row's page ID, `Title`, current `Area`, current `Area sticker` and current `Area team` — plus the previous `areas:` block from `Settings` — to `area-backup-YYYY-MM-DD-HHMM.json` in the working folder and tell the person its path. When this session has no local folder the person can reach, print the backup in one compact code block in chat before making any write.

2. **Add new `Area` select options first.**
   - If the change introduces any area name not already in `To-dos.Area`, update `todos_ds_id` with `notion-update-data-source`:
     `ALTER COLUMN "Area" SET SELECT(...)`
   - **List every existing option** from Step 1's schema fetch (keeping their colours) **plus** the new option(s), keeping `Other` last, because `SET SELECT` replaces the whole option list and any option left out is deleted across every row (see [notion-setup.md](./notion-setup.md)).
   - Check the returned schema (or `fetch` `To-dos`) to confirm every existing and new option is present before rewriting any row.

3. **Rewrite `Area` and `Area sticker` on every affected row (open and done).**
   - For every affected row from Step 1 (open and closed), update it with `notion-update-page`:
     - On a rename, merge, removal or move out of `Other`: set `Area` to the new area name, `Area sticker` to that area's sticker from the new `areas:` list, and `Area team` to that area's `team` from the new `areas:` list or empty when it has none.
     - On a sticker change or mixed-sticker fix: set `Area sticker` to the area's sticker on every row of that area whose `Area sticker` differs.
   - Keep `Person-locked fields` unchanged on every row. Do not write `Events` rows for area changes.
   - Retry any failed write. If any row still fails to update, note it and **do not remove its old `Area` option in Step 5**.

4. **Verify counts by query.**
   - Query `To-dos` again across all rows (open and done) — never rely on write counts alone. Because Notion SQL can lag 15–20 seconds behind writes, if a query right after Step 3 still reports an updated row under its old value, wait briefly and re-query (or `fetch` those row IDs) to confirm:
     - Every renamed, merged or removed area has **0** rows remaining (except any locked row explicitly kept); retired areas keep their rows.
     - Every changed or unified area has **0** rows carrying a different `Area sticker` (except any locked row explicitly kept).
     - Every target or new area gained the exact count of moved rows.

5. **Remove old `Area` options only when zero rows hold them.**
   - For each renamed, merged or removed area where Step 4 proved **0 rows** hold it (open and done): `fetch` the `To-dos` schema and run `ALTER COLUMN "Area" SET SELECT(...)` listing every remaining option (keeping every option still in use, every retired area with rows, and `Other` last).
   - Confirm in the returned schema that only those option(s) were removed and every active option remains.
   - If any row still holds an old option (a write failed or a locked row stayed), leave that option in place and tell the person why.

6. **Update `Settings` on both hub and instructions page, and prove both by script.**
   - By script (never retyping a block from what was read), build the new `Settings` block once in a file — updating `areas:` (`name`, `sticker`, `covers`, plus optional `team` and `keep: true` where set, dropping any retired area and keeping `Other` last) and any type `covers` in `types:` (`{ name, covers }`) — and splice that file's text into the instructions as read to make an instructions file.
   - Send the `Settings` file's text to the hub page, and write the instructions file to the instructions page as its **Write the instructions** says (the task keeps its pointer, schedule, model and connectors untouched). On an older copy whose task still holds the full instructions, move them to the page as `setup` Phase 3 describes ([its SKILL.md](../SKILL.md)).
   - Make a separate read-back of each (never rely on an update response) and compare each to its file by script (never by eye): the hub's block, and the instructions page through `instructions-page.py check`. Fix any difference and re-read until both match.

7. **Report what changed.**
   - Print a short summary: each area change applied, the before/after row counts verified by query (open and done), how many locked rows moved under approval (with locks kept), any option left in place or row skipped with its reason, and the backup file path.

**Done when:** every affected row (open and done) is backed up and verified under its new `Area` and `Area sticker` by query, no old option was removed while any row held it, hub `Settings` and the instructions page match their files by script, and the summary (counts and backup path, if rows changed) is reported.
