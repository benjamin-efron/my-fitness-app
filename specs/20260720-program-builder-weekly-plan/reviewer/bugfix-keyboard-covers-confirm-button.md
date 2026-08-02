# Review: bugfix/keyboard-covers-confirm-button

**Verdict:** approve

## Notes (non-blocking)

1. The fix's whole premise — that dismissing the keyboard alone
   restores Confirm's reachability without any `edit.tsx` layout
   change — depends on RN's default (non-`KeyboardAvoidingView`)
   behavior: the keyboard is an overlay on top of a fixed-height
   `View`, not a resize of it, so `Confirm` never actually moves; it's
   just covered and then uncovered. I verified this reasoning holds
   and matches the diagnosis's binding human decision
   (`diagnosis/keyboard-covers-confirm-button.md` line ~292). Worth
   keeping in mind for whoever eventually revisits `edit.tsx`'s layout
   (per the diagnosis's own note that a scroll/avoidance fix there is
   still an open option) — if that later work adds a
   `KeyboardAvoidingView`, this accessory-toolbar-only mechanism would
   still work but the reasoning above wouldn't need to be re-derived
   from scratch. Not a defect in this diff, just context for the next
   person touching that screen.

## Verification performed

- **Wiring:** all four `TextInput`s in `WeeklyTargetForm.tsx` pass the
  same `inputAccessoryViewID={doneAccessoryViewID}` (derived once from
  `exercise.id`), matching the single `InputAccessoryView`'s
  `nativeID={doneAccessoryViewID}`. No mismatch — the toolbar is wired
  to all four fields, not a subset.
- **Mechanism reasoning (diagnosis point 2):** read RN's own
  `InputAccessoryView.js` — on iOS it renders its children as a normal
  native component in the tree (not conditionally hidden), confirming
  the coder's claim that it needs no special test-platform mocking
  under jest-expo (default test platform is iOS). Confirmed by design
  and by the passing test that `Keyboard.dismiss()` is the correct,
  standard imperative dismiss call for a `TextInput` with focus.
  Reasoned through the "no `KeyboardAvoidingView` → keyboard is a pure
  overlay, not a resize" premise from the diagnosis's human-decision
  section and found it sound — this genuinely satisfies the
  diagnosis's Human Validation criterion ("a clear, direct way to
  dismiss the keyboard ... that returns the user to a state where
  Confirm is visible and tappable") without touching `edit.tsx`.
- **Red/green discipline:** checked out the test-only commit
  (`3c6e187`) in isolation and re-ran
  `WeeklyTargetForm.test.tsx` — the new test failed exactly as
  expected (`getByLabelText('Done')` found nothing, since the toolbar
  didn't exist yet), 9/10 passing. The impl commit (`18086ce`) turns
  it green. Restored the working tree afterward; confirmed via `git
  status` that nothing was left behind.
- **Test coverage vs. diagnosis's "Suggested tests":** the diagnosis
  asked for exactly one shape of test for a dismiss-control fix — a
  wiring/smoke test in `WeeklyTargetForm.test.tsx` that pressing the
  control calls `Keyboard.dismiss()`, explicitly not a claim of
  pixel-level fix. The added test (`dismisses the keyboard when the
  Done control is pressed`) matches this exactly: mocks
  `Keyboard.dismiss`, presses the "Done" `Pressable`, asserts one
  call. No overreach into geometry claims RNTL can't make.
- **Scope discipline:** `git diff task/15-done..bugfix/keyboard-covers-confirm-button-review
  --stat` touches exactly three files —
  `BACKLOG.md`, `WeeklyTargetForm.tsx`, `WeeklyTargetForm.test.tsx`.
  Confirmed `src/app/program/edit.tsx` and
  `src/app/calibrate/[id].tsx` do not appear anywhere in the diff —
  matches the diagnosis's binding scope restriction. The `BACKLOG.md`
  edit landed as its own standalone `docs:` commit (`697bc5f`), not
  folded into the `wip(bugfix/...)` scratch commits, per `ralph-git`'s
  docs-commit escape hatch.
- **BACKLOG.md accuracy:** the added sentence only claims the
  `InputAccessoryView` pattern was established on `WeeklyTargetForm`
  and points future work at reusing it — it does not claim the
  calibration screen's issue is fixed, and doesn't overstate scope.
  Accurate against the diff.
- **Gate:** `npx tsc --noEmit` clean, `npm run lint` clean (exit 0),
  full `npm test` — 18 suites / 129 tests passing (one pre-existing,
  unrelated `act(...)` console warning from an RN `VirtualizedList`
  internal, not from this diff).
