# Changing projects

Use this procedure whenever `projects:` changes on an existing Fetch record: adding, editing `covers`, ending, renaming, merging or changing a project's `kind`. Used by `/fetch:setup update`.

`To-dos.Project` and `To-dos.Project kind` are Text properties, so no Notion schema edit is needed.

- **Add a project, edit `covers`, or end a project:** change `Settings` only (step 4 below). When a project ends, remove it from `projects:` so nothing new is filed to it; its existing rows keep their `Project` and `Project kind`.
- **Rename a project, merge two projects, or change a project's `kind`:** run steps 1 to 4 below.

## Steps

1. **Confirm the change and query affected rows.** Confirm each rename, merge or `kind` change with the person. Query `To-dos` across **all** rows — open and closed (`Done` and `Not mine`, no date cutoff), paging to the end — where `Project` equals the old project name. Note the count.
2. **Rewrite `Project` and `Project kind` on every matched row.** For each row found, update `Project` (on a rename or merge) and `Project kind` (when changed) with `notion-update-page`. Include rows whose `Project` is in `Person-locked fields` when the person approved renaming or merging that project, keeping `Person-locked fields` untouched. Write no `Events` rows. Retry any failed write.
3. **Verify by query.** Query `To-dos` again across all rows (wait briefly if Notion SQL lags 15–20 seconds) and confirm **0** rows still hold the old name (or old `Project kind` for that project), except any row that failed to write.
4. **Update `Settings` on hub and instructions page, and report.** Update `projects:` in `Settings` on both the hub page and the [instructions page](./instructions-page.md) by script (leaving the scheduled task untouched), read back both and compare against the written files by script as in [change-areas.md](./change-areas.md) Step 6. Print the changes applied and the verified row count (noting any failed row).

**Done when:** every affected row (open and closed) is verified under its new `Project` and `Project kind` by query (for renames, merges or kind changes), hub `Settings` and the instructions page match their files by script, and the summary is reported.
