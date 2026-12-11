# Review: chore/defer-program-day-shape

**Verdict:** approve

## Summary

Reviewed `program-builder-weekly-plan/task/1-done..program-builder-weekly-plan/chore/defer-program-day-shape-review` against the revised Task 1 acceptance criteria in `plan.md` (which now says `Program` omits `days` entirely, and `ProgramDay`/`ProgramDayExercise` are not defined by this feature at all).

- `src/data/programStorage.ts`: `ProgramDayExercise`, `ProgramDay` types and the `days: ProgramDay[]` field are fully removed. Remaining `ProgramExerciseTarget`/`Program` types, `saveProgram`, and `getProgram` are otherwise untouched and still match spec.md's Data shape / the `saveCalibration` overwrite convention.
- `src/data/programStorage.test.ts`: the `days: []` fixture field and the `expect(stored?.days).toEqual([])` assertion are removed; the remaining test still covers all four Task 1 criteria — round-trip, get-with-nothing-stored → null, second-save overwrite, and `updatedAt` stamping (the last two didn't need touching and weren't touched).
- Repo-wide grep for `ProgramDay`, `ProgramDayExercise`, and any `.days`/`days:` usage outside this diff turned up nothing — no other file in the repo (app screens, other tests) referenced the removed types/field, so nothing was left orphaned.
- `plan.md`'s scope note and Task 1 section were revised consistently with the reversal; Task 12's *future* acceptance criteria (not yet implemented) was also updated to drop `days: []` from what Save will need to persist — appropriate since Task 12 hasn't landed and this is prospective plan editing, not rewriting history of a landed task.
- `backlog.md` gained an entry flagging that Day Plan's own plan will need a small `getProgram()` migration to default missing `days` to `[]` for programs saved under this shape — reasonable and correctly framed as forward-looking debt, not something this chore needs to solve.
- Commit history (`204acd9` removes the types/field leaving tsc red because the test file still referenced `days`, `6ee1618` updates the test file to bring the gate back to green) is a legitimate red/green pair for a removal-shaped change — there's no new behavior to TDD here, so "red" is the type error rather than a failing test, which is the correct shape for this kind of chore.

Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` — 8 suites / 54 tests passed, including `programStorage.test.ts`.

No blocking issues, no open tradeoffs, nothing to add beyond what the task already documents.
