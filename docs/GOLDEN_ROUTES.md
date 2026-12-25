# Golden route review

`tests/backend-golden-routes.test.ts` pins a sha256 of every normalized public save and legal action list along 207 routes. Any change to public copy, logs, facts, recaps or actions moves some of these hashes. The normal test stays strict: it fails on any drift, and nothing in it can accept new hashes.

`scripts/golden-review.ts` is the opt-in way to review that drift. It replays every route once, compares each snapshot with the checked-in table and explains a changed snapshot only when reverting the copy you name gives back the exact old hash. It never edits the test file. It writes `report.md` and, when every change is explained, `candidate.patch` to `artifacts/golden-review/` (gitignored).

## Copy-only change

1. Write the copy you changed as `[new, old]` pairs, including any shortened form the engine derives (recaps often keep only the first sentence):

   ```json
   [["The singers fit their halves of the key together in your palm. Neither says a word.","They turn their keys together. The door opens without requiring either person to pretend the harm is gone."],
    ["The singers fit their halves of the key together in your palm.","They turn their keys together."]]
   ```

2. Run `npx tsx scripts/golden-review.ts --revert rules.json`.
3. Read `artifacts/golden-review/report.md`. Exit 0 means every changed snapshot is the old one with only your copy reverted.
4. `git apply artifacts/golden-review/candidate.patch`, then run the golden test. `git apply` refuses the patch if the golden file changed since the review.

## Exit codes

- 0: no drift, or every change is explained (patch written when there is drift).
- 1: drift that is not explained, a missing, extra or failing route, a changed step count, or a revert rule that explained nothing. No patch is written.
- 2: malformed or stale input (rules, golden table, baseline, options). Nothing is written.

## When copy reverts cannot explain it

Log-window shifts, new log lines and other structural changes need a human reading. Dump the base revision once and diff against it:

```sh
git worktree add /tmp/golden-base origin/main
ln -s "$PWD/node_modules" /tmp/golden-base/node_modules
(cd /tmp/golden-base && npx tsx scripts/golden-review.ts --dump /tmp/golden-base.jsonl --out /tmp/golden-base-review)
npx tsx scripts/golden-review.ts --baseline /tmp/golden-base.jsonl [--revert rules.json]
```

The report lists the changed JSON paths of each snapshot, old and new value. A baseline whose snapshots do not match the checked-in hashes is refused as stale. After you have read every unexplained change, `--accept-unexplained` writes the patch and the report says so. Missing, extra and failing routes are never patchable.

`--only <text>` limits the replay to route names containing the text; the report counts the skipped routes. `--golden <file>` reviews another copy of the golden file, for example an older revision's table.
