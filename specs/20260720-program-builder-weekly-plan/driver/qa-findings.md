# QA findings: Program Builder — Weekly Plan

Captured per `.claude/skills/qa-loop/SKILL.md` during the human's manual
QA pass (phone + browser-based Expo run), after all 15 `plan.md` tasks
landed.

## Finding 1: Keyboard has no dismiss affordance and covers the Confirm button in the add-exercise weekly target form

**Reported:** 2026-08-02, on-device manual QA (phone), while adding an
exercise via the Program Builder editor's add-exercise flow.

**Repro steps (as described by the human):**
1. Open the Program Builder editor and start adding an exercise (the
   weekly target form — weekly set target / reps / weight / rest
   fields).
2. Tap into one of the form's text boxes to enter a value.
3. The on-screen keyboard opens.

**Observed:** There is no way to confirm the entered amount and dismiss
the keyboard — it stays open with no visible "Done"/dismiss
affordance. The keyboard also renders over the Confirm button, making
it unreachable while the keyboard is open.

**Expected:** The user should be able to dismiss the keyboard (or the
form should avoid the keyboard covering Confirm) and proceed to
confirm the exercise.

**Blocking:** Yes, per the human — no workaround found. Blocks further
manual QA of the add-exercise flow (and likely the edit-exercise flow,
which reuses the same form component).

**Fuzzy details, not yet confirmed:**
- Which specific field(s) reproduce it — the human tried "one of the
  text boxes," not confirmed whether this is all four numeric fields
  or specific to one.
- Whether tap-outside-to-dismiss was tried and failed, or simply
  wasn't attempted — the human's description matches a known prior
  pattern (see Status below) where tap-outside does not dismiss, but
  this hasn't been independently reconfirmed for this form.
- Whether this also reproduces in the browser-based Expo run, or is
  phone/Expo-Go specific — reported during phone QA only so far.

**Status:** Fixed — `program-builder-weekly-plan/bugfix/keyboard-covers-confirm-button-done`.
See `diagnosis/keyboard-covers-confirm-button.md` for the diagnosis and
its human-decided fix scope (a "Done" toolbar on `WeeklyTargetForm`
only; `edit.tsx`'s layout and the calibration screen were deliberately
left untouched). Awaiting the human's re-run of the original repro to
confirm it's actually resolved on-device, per the diagnosis's
Validations section.
