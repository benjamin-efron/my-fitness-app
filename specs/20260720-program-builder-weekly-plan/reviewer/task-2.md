# Review: task/2 (Warmup exercise seed data + loader)

**Verdict:** approve

Checked against plan.md's Task 2 acceptance criteria and spec.md's
"Warmup exercises" data shape section.

- `data/warmupExercises.json` contains exactly the six seed entries,
  ids/names/instructions matching spec.md's table verbatim
  (`bodyweight_squats`, `band_pull_aparts`, `arm_circles`,
  `hip_circles`, `cat_cow`, `shoulder_pass_throughs`).
- `src/data/warmupExercises.ts` exports `WarmupExercise` (`id`, `name`,
  `instructions`) and `loadWarmupExercises(): WarmupExercise[]`,
  mirroring `src/data/exercises.ts`'s `loadExercises` pattern
  (`@data/...json` import, same doc-comment style, same cast-and-return
  shape) exactly as instructed.
- `src/data/warmupExercises.test.ts` covers all three required cases:
  exactly six entries, every entry has non-empty
  id/name/instructions, and all six spec ids are present.
- Task-scratch history has a genuine red/green pair: `9f6bded` adds the
  test file alone (fails — `./warmupExercises` doesn't exist yet),
  `f8ed6fb` adds the json + loader and the test passes, `7b823bb` is
  the ready-for-review marker.
- Gate reproduced independently: `npx tsc --noEmit` clean, `npm run
  lint` clean, full `npx jest` run green (9 suites / 57 tests,
  including the new file's 3).

`BACKLOG.md` and the new `LOOP-DESIGN-NOTES.md` also appear in the
`chore/defer-program-day-shape-done..task/2-review` diff range, but
both predate the task-2 work chronologically (commits `ffd776f`/
`6893784`, before the three `wip(task-2)` commits) — pre-existing docs
commits already on the feature branch, not something task 2's coder
introduced. Not in scope for this review.

No blocking issues, no open tradeoffs, nothing beyond what the task
asked for.
