# Review: task/9

**Verdict:** approve

## Notes (non-blocking)

1. Mount-effect vs. `useFocusEffect` for calibration status —
   `src/components/ExercisePicker.tsx:22-40`.

   The coder flagged this as a judgment call: `ExercisePicker` resolves
   calibration status via a plain mount effect, correct only if task 10
   presents it by conditionally rendering/unmounting on each open, not
   by keeping it persistently mounted and toggling visibility.

   This is correctly scoped to this task, not a gap task 9 should have
   closed itself. Task 9's acceptance criteria say nothing about how
   task 10 presents the picker (modal vs. route, mount vs.
   toggle-visible) — that decision belongs to task 10, which owns the
   presentation. `/calibrate`'s own `useFocusEffect` usage
   (`src/app/calibrate/index.tsx:130-146`) only works because it's a
   *route* pushed onto a Stack, where `useFocusEffect` fires on the
   navigator's focus/blur transitions; if task 10 instead renders
   `ExercisePicker` as an always-mounted child toggled by a `visible`
   prop inside `/program/edit` (not a separate route), `useFocusEffect`
   wouldn't fire either — the enclosing screen never blurs/re-focuses.
   So swapping in `useFocusEffect` pre-emptively wouldn't actually make
   this component correct under both strategies; the real fix for a
   "stays mounted, toggle visibility" design is re-running the
   calibration fetch on the visibility transition itself, which only
   task 10 can wire since only it controls that prop/lifecycle. Given
   that, deferring the decision and documenting the constraint (both
   in the component's own doc comment and in the engineering log) is
   the right call for this task.

   One thing worth double-checking when task 10 lands: that its
   coder/reviewer actually reads and acts on this constraint rather
   than missing it. The doc comment and engineering-log entry both
   state it plainly, so this is a process note, not a defect in task
   9's diff.

## Verification performed

- Read `plan.md` Task 9's acceptance criteria and diffed
  `program-builder-weekly-plan/task/8-done..program-builder-weekly-plan/task/9-review`.
- Confirmed `ExercisePicker` reuses `ExerciseList`/`ExerciseCard`
  unmodified, loads via `loadExercises()`, and resolves calibration
  status via `isCalibrated` the same way `/calibrate`'s `CalibrateList`
  does.
- Confirmed the "calibrated only" `Switch` defaults to off, filters
  the rendered list when on, and that `onSelect` fires for any
  rendered card regardless of toggle state.
- Confirmed the 5 RNTL tests in `ExercisePicker.test.tsx` cover exactly
  the acceptance criteria's four listed behaviors (toggle-off shows
  both; toggle-on narrows while keeping the calibrated one; toggle-off
  again restores the uncalibrated one; `onSelect` invoked with the
  tapped exercise in both toggle states).
- Checked task-scratch history: `ff978c5` ("test — ... currently
  failing") adds only the test file (import target doesn't exist yet,
  so it would genuinely fail), `64328ef` ("impl — ... test now
  passes") adds the implementation — a real red/green pair, not just a
  final green state.
- Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean,
  full `npx jest` — 15 suites / 94 tests passing (pre-existing
  `VirtualizedList`/`act()` console warnings only, unrelated to this
  diff).
