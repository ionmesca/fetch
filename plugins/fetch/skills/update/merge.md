## Merge task and guide edits

Work on one copy of each text in strict version order, and by entry id within each version (e.g. `8-1`, `8-2`, …), tracking each taken change's state (`already there`, `clean`, `resolved`, `moved to skip`). Do all matching and merging by script, never by eye. A pair's **Before** (or **After**) *matches* the working copy when it appears once as whole lines (appearing more than once is a conflict). When it is not there as a whole, align it line by line: diff **Before** against **After** by line (`difflib.SequenceMatcher`, `autojunk=False`) to split unchanged lines (identical in both) from edited, removed or added lines. A same-length slice of the working copy aligns when every differing line is an unchanged line, every required anchor line matches verbatim — for **Before**, every line the pair edits or removes (or, if the pair only adds lines, the context lines directly before and after the insertion point); for **After**, every line the pair edits or adds (or, if the pair only removes lines, the context lines directly before and after the deletion point) — and the slice is anchored (at least one non-empty unchanged line matches verbatim, or matching required lines sit somewhere above and somewhere below every differing line in the slice). It matches line by line only when **exactly one** slice aligns.
   - **Task or guide:**
     - **Already there:** every **After** of the change matches the working copy, or was replaced or removed by a later taken change whose **After** matches the working copy. Leave it; the change counts as taken. Check this first: an **After** can hold its own **Before**.
     - **Clean:** every **Before** of the change matches the working copy (all pairs together or none). Replace each whole-block match with **After**; for a line-by-line match (**clean with their lines kept**), apply the pair's edits to the other lines, leave their differing lines untouched, and tell the person in one line which change kept a line of theirs.
     - **Conflict:** anything else (the working copy differs on a line a pair edits or removes, a block cannot be aligned unambiguously because it lacks unchanged context or matches in more than one place, or an entry flags a custom `Settings` value). Resolve a conflict before merging any later change that needs it, in this four-part shape:
       1. **Their side:** what their copy currently does on the conflicting lines.
       2. **The update:** what this change wants to do (from the entry's title and diff).
       3. **What keeping theirs skips:** one line stating that keeping theirs skips the **whole** change and what the entry's title says they lose, plus only taken ids found on other changes' `**Needs:**` lines transitively (or "nothing else needs it" when none does); if that cascade would skip most or all of the changes on offer, state that count here.
       4. **Choices, in order:** when keeping theirs would skip most or all of the changes on offer, or when only one or two pairs of a multi-pair change conflict, show a blend (or the line-level result) and offer **1. Take the blend**, **2. Take the update**, **3. Keep mine (skip this change)**; otherwise offer **1. Keep mine (skip this change)**, **2. Take the update**, **3. Take a blend** (showing the blend first). Keeping theirs moves the change to skip.

## Move once

Use [the child page procedure](../setup/references/instructions-page.md) for inventory, privacy and verification.
On a `move` entry with no task links:

1. Reconcile legacy hub and task values in the working task by script. Preserve the verified task's identity,
   IDs, connectors and setup. Carry the owner's live choices, including a hub-only page link after ownership
   verification. Ask on a disagreement with no clear winner. Apply all earlier entries in memory, including
   old steps naming both blocks. When an earlier edit touches a passage marked **Moves** later, carry
   personal wording through in the blend. In the draft table the person's Text cell goes to the
   guide. Resolve When and expiry changes in the task. Drafts no longer expire by the clock, so say so.
2. Save the exact move entry including its fences to a file. Run
   `python3 <setup folder>/scripts/move-settings.py <working task> <entry file> <fresh folder>`.
   It stages `task.md`, `settings.yaml` and six guides. [Moves](./CHANGES.md) marks passages for the
   script to compare. It carries differing lines to the named guide and reports each destination.
   Compare all edits with the originals, including insertions and deletions. Show the owner each move
   and destination. Treat any appended rule, changed structure or ambiguity as a proposed blend. Resolve
   conflicts before applying pairs. The script lists every Settings comment, as comments do not move. Pass over
   the ones Fetch shipped. For the owner's own comments, unmatched edits or unsupported values, show the
   original and agree on a home. Splice the approved wording into the guide by script, restoring the
   matching Before lines in the working task only. Never default, discard or silently enable a source.
   Convert unfamiliar YAML locally by script, preserving values.
3. Apply the move's pairs to the staged task as above. Compare each staged text with any interrupted write.
   Keep exact matches and merge intervening edits. With verified task links skip conversion entirely.
   A skipped move discards its staging and blocks dependent changes. Recompute from the originals.

For a `guide` entry use the joined text of its **Guide** or the corresponding staged file as the working
copy, with exactly the same conflict, dependency and skip rules. A new copy starts from the shipped guides.
For a first move spanning later guide releases, reconstruct the starting guides by reversing later guide
pairs newest first on private copies. Pass that folder as the last argument to the move script. Apply only the chosen entries forward.
Keep the end line outside the merge. Preserve its version unless a taken change explicitly changes it.
