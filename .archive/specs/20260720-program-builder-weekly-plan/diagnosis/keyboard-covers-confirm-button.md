# Diagnosis: keyboard-covers-confirm-button

**Finding:** specs/20260720-program-builder-weekly-plan/driver/qa-findings.md, finding 1
**Handoff:** `program-builder-weekly-plan/bugfix/keyboard-covers-confirm-button-done`

## Bug Description

On the Program Builder editor's add-exercise weekly target form
(`WeeklyTargetForm`, reached from `/program/edit`), tapping into any of
the form's numeric text fields (weekly sets / reps / weight / rest)
opens the iOS on-screen keyboard. The keyboard has no visible
dismiss/"Done" affordance, and it visually overlaps the form's Confirm
button, which sits below the fields — leaving no way to reach Confirm
while the keyboard is open. The human found no workaround; this blocks
further manual QA of both the add-exercise and edit-exercise flows,
since both reuse the same form component.

## Hypothesis

`src/app/program/edit.tsx` renders `WeeklyTargetForm` inside a plain,
non-scrolling `View` — there is no `ScrollView`, `KeyboardAvoidingView`,
or any keyboard-dismiss handling anywhere on this screen, or anywhere
else in the app (a repo-wide search for that whole family of APIs comes
back empty). That's the same underlying gap already logged against the
calibration form in `BACKLOG.md`: no keyboard-avoidance/dismiss pattern
has ever been established in this codebase. What makes this instance
*blocking*, where the calibration one was merely annoying enough to
defer, is a further, screen-specific difference: the calibration
screen's content sits inside a `ScrollView`, so a user can still
manually drag the content up past the keyboard to reach Save.
`/program/edit`'s outer container is a fixed, non-scrolling `View`, so
once the keyboard covers Confirm there is no fallback of any kind (not
even a manual scroll) to bring it back into view — matching the "no
workaround found" note in the finding.

## In-Depth Explanation

`WeeklyTargetForm` (`src/components/WeeklyTargetForm.tsx:93-158`)
renders four `TextInput` fields (Weekly sets, Reps, Weight, Rest) and
then, in the same unscrollable flow, a `View` with Cancel/Confirm
buttons (`WeeklyTargetForm.tsx:149-156`). Nothing in this component
wraps the fields+buttons in a `KeyboardAvoidingView`, sets
`returnKeyType`/`onSubmitEditing` to dismiss the keyboard, or provides
any tap-outside handler — there is no keyboard-aware code in this file
at all.

That alone would just reproduce the calibration form's already-known
gap. The reason this specific form is *blocking* rather than merely
inconvenient is in how its host screen, `src/app/program/edit.tsx`,
lays it out. The screen's outer container
(`src/app/program/edit.tsx:196-198`):

```tsx
return (
  <View style={styles.container}>
    <MuscleGroupTierSummary tiers={tiers} proposedDeltas={proposedDeltas} />
    ...
    {view.kind === 'addForm' && (
      <WeeklyTargetForm
        key={view.exercise.id}
        exercise={view.exercise}
        onWeeklySetsChange={setProposedWeeklySets}
        onConfirm={handleConfirmAdd}
        onCancel={handleCancelAdd}
      />
    )}
```

is a plain `View`, styled at `edit.tsx:267-273` as:

```tsx
container: {
  flex: 1,
  backgroundColor: colors.background,
  padding: 16,
  gap: 16,
},
```

`flex: 1` with no scroll container means this `View`'s content is laid
out at a fixed height with no overflow handling — whatever doesn't fit
is just clipped, and there's no way for the user to scroll it into
view. `MuscleGroupTierSummary` always renders above the form
(`edit.tsx:198`), consuming some of that fixed vertical space before
the form's own fields and Confirm button even start. When the on-screen
keyboard then slides up and covers the lower portion of the screen, it
overlaps whatever of this fixed-height `View` was rendered there —
which, on a form with four stacked fields, is very plausibly the
Confirm button itself. With no `KeyboardAvoidingView` to shrink/shift
the content and no `ScrollView` to let the user manually scroll past
the keyboard, Confirm is left genuinely unreachable, not just
inconveniently placed.

Contrast this with `src/app/calibrate/[id].tsx:192`, which wraps its
equivalent form in a `ScrollView`:

```tsx
return (
  <ScrollView style={styles.container} contentContainerStyle={styles.content}>
```

That screen has the *identical* missing-affordance problem — no
`KeyboardAvoidingView`, no dismiss button, confirmed by
`BACKLOG.md:84` ("Calibration form: keyboard covers the notes field
with no way to dismiss it directly ... the only way found was the
incidental side effect of tapping the mental-effort thumbs button") —
but that entry was deferred as non-blocking, plausibly because a
`ScrollView` at least lets a user drag the content up manually to see
the Save button, even without any dedicated dismiss mechanism. The
Program Builder form's host screen doesn't offer even that fallback.

So: this is the same root-cause *category* as the calibration finding
(no keyboard-dismiss/avoidance pattern exists anywhere in the app), but
not a byte-for-byte identical bug — it's a distinct, and worse,
instance of it, because `/program/edit`'s layout has no scroll
container at all where `/calibrate`'s does. A fix scoped only to
`WeeklyTargetForm` (e.g. adding a "Done" toolbar button to the
`TextInput`s) would address the "no dismiss affordance" half of this,
but leaving `edit.tsx`'s outer `View` non-scrollable/non-avoiding could
still leave Confirm covered in some configurations; a fix scoped only
to making `edit.tsx` scrollable/keyboard-avoiding, without ever
touching `WeeklyTargetForm`, would fix this specific blocking case but
leave the "no way to dismiss the keyboard directly" complaint
unaddressed for both screens. Whether the eventual fix should establish
one shared pattern used by both screens, or just fix `edit.tsx`'s
layout, is a call for whoever fixes this — this diagnosis only
establishes that the gap is the same *class* of problem in both places,
with a real, code-level layout difference explaining why it's blocking
here and wasn't there.

## Evidence

1. **Observed** — `src/components/WeeklyTargetForm.tsx:93-158` (full
   render function): four `TextInput` fields followed directly by the
   Cancel/Confirm `Pressable` row, no `KeyboardAvoidingView` or any
   keyboard-related prop/handler anywhere in the file.

2. **Observed** — `src/app/program/edit.tsx:196-222`: the screen's
   return statement wraps `MuscleGroupTierSummary` and the conditional
   `WeeklyTargetForm` in a plain `<View style={styles.container}>`, not
   a `ScrollView` or `KeyboardAvoidingView`.

3. **Observed** — `src/app/program/edit.tsx:267-273`:
   ```tsx
   container: {
     flex: 1,
     backgroundColor: colors.background,
     padding: 16,
     gap: 16,
   },
   ```
   No `overflow`/scroll-enabling style; a fixed-height flex container.

4. **Observed** — `src/app/calibrate/[id].tsx:192`:
   ```tsx
   <ScrollView style={styles.container} contentContainerStyle={styles.content}>
   ```
   The calibration form's equivalent screen does use a `ScrollView`.

5. **Observed** — `BACKLOG.md:84`: "Calibration form: keyboard covers
   the notes field with no way to dismiss it directly. Found
   2026-07-19 while manually validating the finding-2 bugfix. On the
   calibration form, the on-screen keyboard (opened to type notes)
   covers the notes input and there's no visible way to dismiss it (no
   'Done' affordance, tapping outside doesn't close it) ... deferred to
   a future loop pass, not blocking finding 2's landing."

6. **Observed** — repo-wide search, run from the worktree root:
   ```
   grep -rn "KeyboardAvoidingView\|Keyboard\.\|dismissKeyboard\|keyboardShouldPersistTaps\|TouchableWithoutFeedback" src --include="*.tsx" --include="*.ts" | grep -v test
   ```
   returned no matches — no screen or component in the app uses any of
   these APIs.

7. **Observed** — `package.json`: `grep -i "keyboard" package.json`
   returns no matches — no keyboard-aware-scrolling library (e.g.
   `react-native-keyboard-aware-scroll-view`) is even installed.

8. **Observed** — `specs/20260720-program-builder-weekly-plan/plan.md:352-406`
   (Task 10 "Weekly target form — add flow" and Task 11 "Weekly target
   form — edit flow" acceptance criteria, read in full): neither task's
   acceptance criteria or component-test list mentions keyboard
   dismissal, avoidance, or Confirm-button reachability while the
   keyboard is open — this was never a stated requirement either task
   was built against.

9. **Observed** — `src/components/WeeklyTargetForm.test.tsx` (full
   file, 207 lines): covers calibration pre-fill, live weekly-sets
   reporting, Confirm/Cancel behavior, and edit pre-fill/update — no
   test touches keyboard visibility, dismissal, or focus/blur behavior.

10. **Observed** — `src/app/program/edit.test.tsx` (`describe`/`it`
    list): covers row rendering, remove, edit pre-fill, live proposal
    overlay, confirm/cancel for both add and edit, warmup seeding, and
    Save — no test exercises keyboard behavior.

## Unknowns

- **Which specific field(s) reproduce it.** All four `TextInput`s in
  `WeeklyTargetForm` are identically unwrapped by any keyboard handling
  (Evidence #1), so nothing in the code distinguishes one field from
  another — by the code, all four should behave the same way. This
  can't be confirmed against the actual on-device behavior described in
  the finding without running the app.
- **Whether tap-outside-to-dismiss was tried and failed, or wasn't
  attempted.** The code has no tap-outside handler at all (no
  `TouchableWithoutFeedback`/`Pressable` wrapping the screen, per
  Evidence #6), so by the code, tap-outside would not dismiss the
  keyboard on iOS regardless of whether the human tried it — but this
  is inferred from the absence of a handler, not observed by watching
  the app run.
- **Whether this reproduces in the browser-based Expo run, or is
  phone/Expo-Go specific.** Web's on-screen/virtual keyboard behavior
  (viewport resize vs. an iOS keyboard's fixed overlay) is different
  enough from native that the same code could plausibly behave
  differently between the two; nothing in the static code answers this,
  and it's explicitly out of scope for this diagnosis to verify by
  running the app.
- **The exact severity of the overlap** — whether Confirm is fully
  covered on every device size or only some (e.g. shorter phones, or
  after `MuscleGroupTierSummary` renders larger content) — would need
  an actual device/simulator measurement to pin down precisely; the
  code only supports "there's no mechanism to prevent or work around
  the overlap," not the exact pixel geometry.

## Confidence Level

High for the causal mechanism: the code directly shows (a) zero
keyboard-dismiss/avoidance handling anywhere in the app, and (b) this
particular screen's outer container is a non-scrolling, fixed-height
`View`, unlike the calibration screen's `ScrollView` — together these
fully explain both "no dismiss affordance" and "no workaround found,
Confirm unreachable." The weakest link is that none of this was
verified by watching the keyboard actually appear and cover the button
on a device — the Unknowns above (exact field, exact overlap severity,
web vs. native) are gaps a live run would close but that static reading
can't. None of those gaps threaten the core hypothesis, though: the
absence of any dismiss/avoidance code and the absence of a scroll
container are structural facts, not something that could turn out to
be false with more investigation.

## Validations

**Human validation:** Repeat the original repro — open the Program
Builder editor, start adding (or editing) an exercise, and tap into any
of the weekly-target form's fields. Once fixed, the on-screen keyboard
should either not obscure the Confirm button at all (e.g. the form's
content shifts/scrolls above the keyboard automatically), or there
should be a clear, direct way to dismiss the keyboard (a "Done" toolbar
button, or reliable tap-outside-to-dismiss) that returns the user to a
state where Confirm is visible and tappable — without resorting to an
unrelated side effect. This should hold for both the add-exercise and
edit-exercise flows, since both mount the same `WeeklyTargetForm`.

**Suggested tests:** RNTL renders don't simulate real on-screen-keyboard
geometry, so these can only assert that the chosen mechanism is wired
up, not the actual pixel-level overlap — call this out to whoever picks
the fix approach rather than treating these as full coverage:

- If the fix adds a keyboard-dismiss control (e.g. a "Done" button or
  toolbar): a test in `src/components/WeeklyTargetForm.test.tsx`
  asserting that pressing it calls the platform dismiss API (mock
  `Keyboard.dismiss` and assert it was invoked) — something like
  `dismisses the keyboard when the Done control is pressed`.
- If the fix wraps `edit.tsx`'s container in a `KeyboardAvoidingView`
  or `ScrollView`: a test in `src/app/program/edit.test.tsx` asserting
  the add-form and edit-form views render inside that new
  wrapper/scrollable container — something like `renders the add-exercise
  form inside a scrollable/keyboard-avoiding container` — as a structural
  smoke check that the mechanism exists, not a claim that it visually
  resolves the overlap.
- If the fix is scoped to both screens (establishing one shared
  pattern), the same two shapes of test would apply to
  `src/app/calibrate/[id].test.tsx` as well, so the calibration form's
  already-deferred `BACKLOG.md` item gets the same coverage if it's
  folded into this fix.

## Human decision on fix scope (2026-08-02)

Presented with this diagnosis's three candidate scopes (fix
`WeeklyTargetForm`'s missing dismiss affordance, fix `edit.tsx`'s
non-scrolling layout, or both plus retrofitting the calibration
screen), the human chose the narrowest option: **add a dismiss
affordance to `WeeklyTargetForm` only.**

- `edit.tsx`'s layout is explicitly **not** to be touched in this fix —
  the human is deferring all Program Builder visual/UX polish to a
  dedicated design pass once the full feature has landed, and doesn't
  want the screen shifting around before then. This is expected to
  still resolve the blocking case: today's overlay is a plain
  `View`-on-top-of-keyboard covering (RN doesn't resize content under
  an unmanaged keyboard by default), so dismissing the keyboard removes
  the overlay and returns Confirm to its normal, already-reachable
  position — no scroll/avoidance behavior is needed for that specific
  mechanism to work, only a working dismiss control.
- The calibration screen's already-deferred, separately-tracked
  `BACKLOG.md` instance is explicitly **out of scope** for this fix —
  it already has a `ScrollView` fallback, isn't blocking, and stays
  deferred. `BACKLOG.md` should get a follow-up note once this fix
  lands, pointing at the pattern established here for whoever picks
  that item up later — not this diagnosis doc's job to add.
- Whichever concrete mechanism the coder picks (a numeric keypad has no
  native "Done" key on iOS, so this likely needs an `InputAccessoryView`
  toolbar rather than `returnKeyType`/`onSubmitEditing`) is an
  implementation detail left to the coder — the human's ask was
  functional ("I just need the done button for it to be useable"), not
  a specific API choice.

## Unrelated Findings

None seriously chased. `MuscleGroupTierSummary`'s exact rendered height
and whether it alone (without a keyboard) could already push Confirm
off-screen on very short devices was briefly considered while tracing
`edit.tsx`'s layout, but wasn't pursued as a separate cause — the
finding is specifically about the keyboard covering Confirm, and the
non-scrolling container plus missing keyboard handling already fully
account for that without needing `MuscleGroupTierSummary`'s size to be
unusual.
