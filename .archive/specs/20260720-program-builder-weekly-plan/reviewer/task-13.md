# Review: task/13 (Save action)

**Verdict:** approve

## Verification performed

- `npx tsc --noEmit`, `npm run lint`, and `npx jest src/app/program/edit.test.tsx
  src/components/WarmupSelector.test.tsx src/data/programStorage.test.ts` all
  pass clean at `program-builder-weekly-plan/task/13-review`.
- Confirmed the red/green pair for real: checked out the tree at the red
  commit (`df23ca1`, test-only) in a scratch worktree and ran the suite —
  the 3 new Task-13 tests fail there (9 pre-existing pass), then pass at
  the impl commit (`75f1334`) and the review tag. Not just a green final
  state.
- Traced `handleSave` (`src/app/program/edit.tsx:186-195`) →
  `saveProgram` (`src/data/programStorage.ts:27-34`): writes `exercises`
  and `warmupExerciseIds` verbatim, always overwrites the passed
  `updatedAt` with `new Date().toISOString()` — the `updatedAt: ''`
  placeholder in the call site is inert, matching the doc comment.
  `programStorage.test.ts` (from Task 1, unchanged here) already proves
  the `saveProgram`/`getProgram` round-trip for both fields together;
  Task 13's own component test proves the UI computes and passes the
  right values into that call. Together they cover the acceptance
  criterion.
- Save button (`edit.tsx:254-261`) has no `disabled` prop and is always
  rendered in the pool view — no validation gate. `"Save persists an
  empty pool and empty warmup selection with no validation gate"` test
  confirms Save works from a totally empty state.
- `initialLoadComplete`/remount mechanism: `setWarmupExerciseIds` and
  `setInitialLoadComplete(true)` both fire synchronously inside the same
  post-`await` continuation of `loadInitialProgram` (`edit.tsx:98-107`),
  so React 18's automatic batching applies them in a single render —
  `WarmupSelector` remounts (key flips `'loading'` → `'loaded'`, exactly
  once, never reverts) already seeing the freshly-loaded
  `warmupExerciseIds` in the same pass, not a stale value from a prior
  render. No double-seed, no extra remounts on unrelated re-renders (the
  key is derived from a boolean that only ever goes false→true once).
  Verified against the `"seeds the warmup selector with a
  previously-saved warmup selection"` test, which passes. (The same
  unconditional-overwrite shape already exists for `pool` since Task 8 —
  a user action landing in the narrow window before `getProgram()`
  resolves would theoretically get clobbered either way — but that's a
  pre-existing, previously-reviewed pattern this task only extends
  consistently to `warmupExerciseIds`, not a new risk this diff
  introduces.)
- `router.replace('/program' as Href)`: confirmed `src/app/program/`
  has no route file yet (only `edit.tsx`/`edit.test.tsx`), and
  `app.json` has `experiments.typedRoutes: true`, so a bare `'/program'`
  string would indeed fail `tsc` until Task 14 adds the route file —
  the cast is a narrow, necessary, well-documented stopgap (both inline
  and in the engineering log for Task 14 to remove), not masking a real
  bug.
- Scope: `git diff task/12-done..task/13-review --stat` touches only
  `edit.tsx`, `edit.test.tsx`, `WarmupSelector.tsx`, `plan.md`'s handoff
  line, and `engineering-log.md`. `handleConfirmAdd`/`handleConfirmEdit`/
  `handleCancelAdd`/`handleCancelEdit` are untouched — no refactor was
  attempted despite `architecture/findings.md`'s open (unresolved by a
  human) finding flagging Task 13 as the point where that duplication
  starts to matter. Correct to leave it alone unresolved rather than
  unilaterally refactor a shared concern mid-task.

## Notes (non-blocking)

1. `architecture/findings.md`'s open finding on `edit.tsx` accumulating
   concerns (add/edit handler duplication) is still unresolved and this
   task adds a third state slice (`warmupExerciseIds`) plus a Save
   handler to the same component, exactly as the finding anticipated.
   Correctly out of scope for this task to fix unilaterally — flagging
   only so it's visible that the trigger condition that finding
   describes has now fully materialized (all three of tasks 12-13 have
   landed on the same file). This is `architecture`'s call to escalate
   for a human decision, not a defect in this diff.
