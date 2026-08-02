# Review: task/12 (Warmup selection)

**Verdict:** approve

## Notes (non-blocking)

1. `WarmupSelector` has no way to seed an initial selection —
   `src/components/WarmupSelector.tsx:20` initializes `selectedIds` to
   an always-empty `new Set()` with no prop to pre-populate it. Task
   12's own acceptance criteria don't ask for this (it only needs
   selection tracked "ready for task 13's save"), so it's not a defect
   here. But Task 14 requires "Edit program" to load "the saved
   `Program` as the editor's starting pool/warmup selection (tasks
   8/12)" — as written, this component can't do that without a
   follow-up change (an `initialSelection` prop or similar). The coder
   already flagged this in the engineering log
   (`specs/20260720-program-builder-weekly-plan/engineering-log.md`,
   Task 12 entry), so it's a known open item for task 14, not a
   surprise — flagging here too since it's directly visible from this
   diff.

## Verification performed

- Read `plan.md`'s Task 12 acceptance criteria and `spec.md`'s
  "Warmup" section (lines 219-229) plus the "Warmup exercises" data
  shape section (lines 394-419).
- Diffed `program-builder-weekly-plan/task/11-done..program-builder-weekly-plan/task/12-review`:
  only `WarmupSelector.tsx`, `WarmupSelector.test.tsx`, the plan.md
  handoff-tag bump, and an engineering-log entry — no changes to
  `edit.tsx`, the pool, or any other screen. Confirmed via grep that
  nothing outside `WarmupSelector.tsx`/`.test.tsx` references
  `WarmupSelector` yet, so this is correctly scoped as a standalone
  component per the task.
- Confirmed `data/warmupExercises.json` (from task 2) has exactly the
  six seed exercises with the ids/names/instructions spec.md
  specifies, and the component renders all six via `.map`, each with
  its `name` and static `instructions` text — no sets/reps/weight/rest
  fields rendered or captured anywhere in the component.
- Confirmed selection is tracked as `ReadonlySet<string>` internal
  state (`useState`), toggled via a `Switch` per row, and reported
  through the optional `onSelectionChange(ids: string[])` callback
  after every toggle — matches "ready for task 13's save."
- Read the full test file: covers all six exercises rendering with
  their instructions, initial unselected state, toggle-on reporting
  the id, toggle-off removing it, and multiple independent selections
  tracked at once. All five tests exercise real toggle behavior (via
  `fireEvent(..., 'valueChange', ...)`) against both the `Switch`'s
  own `value` prop and the `onSelectionChange` callback — not just
  one or the other.
- Checked task-scratch history in `program-builder-weekly-plan/task/11-done..program-builder-weekly-plan/task/12-review`:
  `cb43da9` (test, committed with no component yet — genuinely red),
  `29619e3` (impl, tests now pass), `c478db5` (ready for review). This
  is a real red/green pair, not a single green commit.
- Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean,
  `npm test` — 17 suites / 119 tests pass, including the 5 new
  `WarmupSelector` tests. No regressions elsewhere.
- Spot-checked the theme tokens used (`colors.cardBackground`,
  `colors.text`, `colors.textMuted`, `typography.cardTitle`,
  `typography.label`) all exist in `src/constants/theme.ts`.

No blocking issues found. Component conforms to the task's acceptance
criteria and spec.md's Warmup section.
