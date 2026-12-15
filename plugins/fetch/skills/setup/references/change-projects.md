# Changing projects

Use this procedure whenever `projects:` changes on an existing Fetch record: adding, editing `covers`, ending, renaming, merging or changing a project's `kind`. Used by `/fetch:setup update`.

`To-dos.Project` and `To-dos.Project kind` are Text properties, so no Notion schema edit is needed.

- **Add a project, edit `covers`, or end a project:** change `Settings` only (step 4 below). When a project ends, remove it from `projects:` so nothing new is filed to it; its existing rows keep their `Project` and `Project kind`.
- **Rename a project, merge two projects, or change a project's `kind`:** run steps 1 to 4 below.

## Steps

1. **Confirm the change and query affected rows.** Confirm each rename, merge or `kind` change with the person. Query `To-dos` across **all** rows — open and closed (`Done` and `Not mine`, no date cutoff), paging to the end — where `Project` equals the old project name. Note the count.
2. **Rewrite `Project` and `Project kind` on every matched row.** For each row found, update `Project` (on a rename or merge) and `Project kind` (when changed) with `notion-update-page`. Include rows whose `Project` is in `Person-locked fields` when the person approved renaming or merging that project, keeping `Person-locked fields` untouched. Write no `Events` rows. Retry any failed write.
3. **Verify by query.** Query `To-dos` again across all rows (wait briefly if Notion SQL lags 15–20 seconds) and confirm **0** rows still hold the old name (or old `Project kind` for that project), except any row that failed to write.
4. **Update the Settings page alone.** Edit `projects` by script following [Read, write and prove](./instructions-page.md).
   Leave the task alone. Report the changes and verified row count, noting failures.

**Done when:** every affected row (open and closed) is verified under its new `Project` and `Project kind` by query (for renames, merges or kind changes), the Settings page matches its file by script, and the summary is reported.
