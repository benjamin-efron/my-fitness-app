# Review: task/15  (Home screen — link to Program Builder)

**Verdict:** approve

## Verification performed

- Read `plan.md` Task 15 and `spec.md` section 0 ("Home screen entry
  point") — the acceptance criteria is a second link to `/program`
  alongside the existing calibration link, plus a component test
  covering presence and navigation for both.
- Diffed `program-builder-weekly-plan/task/14-done..task/15-review`:
  only `src/app/index.tsx`, `src/app/index.test.tsx`, and the
  `plan.md` Handoff-tag line changed. No drift outside this screen.
- `src/app/index.tsx`: the original `Link href="/calibrate"` is
  untouched; a second `Link href="/program"` with its own text
  ("Program Builder") was added below it, plus `gap: 16` on the
  container so both are visible without overlapping. Neither link
  replaces the other.
- `src/app/index.test.tsx`: 4 tests — both links render
  (`getByText('Start Exercise Calibration')` /
  `getByText('Program Builder')`) and both navigate correctly on
  press (`mockPush` called with `/calibrate` and `/program`
  respectively). The `getByRole('link')` → `getByText(...)` switch is
  sound: the two link labels are disjoint strings, so each assertion
  can only match its own link — no false-positive risk from the
  rewrite. Confirmed by inspection and by running the suite.
- Checked task-scratch history: `f659646` (test, red — asserts on a
  `Program Builder` link/route that didn't exist in `task/14-done`'s
  `index.tsx`), `9f08698` (impl, green), `64c21d8` (gate green, tag
  bump). Diffing `task/14-done`'s `index.tsx` against current confirms
  the red commit's new assertions had nothing to match before the impl
  commit added the second `Link`.
- Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean
  (exit 0), `npm test` — 18 suites / 128 tests passed, including the 4
  in `index.test.tsx`. (Unrelated pre-existing `act()` warnings appear
  from other suites' `VirtualizedList` usage, not from this diff.)
- Last-task check: nothing here suggests a design change or QA-loop
  item. The screen matches spec.md section 0 literally, order matches
  `CLAUDE.md`'s App Sections numbering (Calibration, then Program
  Builder), and the updated header comment accurately describes the
  new state without overclaiming (still calls out that Workout
  Tracker/History Viewer aren't linked yet, which is true).

No blocking issues, no open tradeoffs, nothing to flag as a note.
