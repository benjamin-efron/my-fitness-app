# Review: task/1 (Program data types & storage layer)

**Verdict:** approve

## Notes (non-blocking)
1. `getProgram`'s `JSON.parse(raw) as Program` is an unchecked cast with
   no shape validation — but this is exactly `getCalibration`'s existing
   convention in `src/data/calibrationStorage.ts:54`, which this task
   was explicitly asked to mirror, so it's not a deviation introduced
   here.

## What was checked

- Types (`ProgramExerciseTarget`, `ProgramDayExercise`, `ProgramDay`,
  `Program`) in `src/data/programStorage.ts` match `spec.md`'s "Data
  shape" section field-for-field (names, optionality, types) — diffed
  directly, only comment wording/whitespace differs.
- `saveProgram` writes the JSON blob under the single key `program`,
  always stamps `updatedAt` with `new Date().toISOString()` regardless
  of what's passed in, matching `saveCalibration`'s convention exactly
  (`src/data/calibrationStorage.ts:34-41`).
- `getProgram` returns the parsed value or `null` when nothing is
  stored — matches `getCalibration`.
- `src/data/programStorage.test.ts` covers all four required cases:
  round-trip with non-empty `exercises` and empty `days`, `updatedAt`
  stamped server-side and caller value ignored, `null` when nothing
  stored, and second save overwrites the first outright (no history).
  Uses the same `async-storage-mock` pattern as
  `calibrationStorage.test.ts`.
- Task-scratch history (`git log
  program-builder-weekly-plan/task/0-done..program-builder-weekly-plan/task/1-review`)
  shows a genuine red/green pair: `2124830` adds the test file only,
  commit message states it fails with no implementation yet; `5eb0b07`
  adds the implementation and states the gate is green. Confirmed by
  re-running: `npx jest src/data/programStorage.test.ts` passes (4/4).
- Full gate re-run clean: `npx tsc --noEmit` (no output), `npm run
  lint` (no errors), `npm test -- --watchAll=false` (8 suites / 54
  tests passed, including the new file).
- Diff scope is tight: only `src/data/programStorage.ts`,
  `src/data/programStorage.test.ts`, the plan.md handoff-line edit, and
  a new engineering-log entry — nothing outside this task's remit.
