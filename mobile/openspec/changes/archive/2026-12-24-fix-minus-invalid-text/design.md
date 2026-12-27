# Design

## Context

`WorkoutSetControls` disables − whenever the set's own weight can't go lower (`canLower`). Text that isn't valid never changes the set, so on a set with no weight or 0 lbs − stays disabled whatever is typed. A disabled button ignores the tap, so it never reaches `tap()` in `WorkoutExerciseLogger`, which would keep the field open and show the message.

While planning, a throwaway copy of the app answered these:

| Question | What happened |
|---|---|
| Does the bug happen today? | Yes, for a weight of `1.2.3` on a set with no weight. |
| Does it happen with reps that aren't valid? | Yes. With 0 typed for reps on a set with no weight, − is just as silent. |
| Does the design below fix both? | Yes. − says what to type, and is disabled again once the text is fixed to 0 lbs, or to valid reps on a set with no weight. |
| Does anything else break? | No. The tests already in `src/app/workout/index.test.tsx` pass unchanged, and so do types and lint. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- Tapping − while the open field's text isn't valid always says what to type.

**Non-Goals:**
- Changing − when the text is valid, or when no field is open.
- Changing Complete. See decision 4.

## Decisions

### 1. − can be tapped while the text isn't valid

`canLower` is also true while the open field's text isn't valid. The tap then goes through `tap()` like every other one, which stops it and shows the message, so nothing new handles it and the weight can't change.

− looks enabled while this is so, as Complete does for typed reps that aren't valid.

- *Ruled out: keeping − faded but letting it be tapped.* It looks as if it does nothing, and VoiceOver would call it disabled.
- *Ruled out: never disabling −.* Tapping it with nothing lower to go to would do nothing and say nothing, which is this bug again.
- *Ruled out: showing the message as soon as the text isn't valid, without a tap.* It would appear halfway through typing, and changes how every field here works.

### 2. The logger says whether the text isn't valid

`WorkoutExerciseLogger` already works this out in `closeField`: a field is open, the user has edited it, and `withTyped(text)` is `null`. Give that a name, `typedInvalid`, use it in `closeField`, and pass it to `WorkoutSetControls` as a prop. − can then be tapped exactly when the tap would be stopped, and the two can't drift apart.

It isn't the same as `invalidMessage`, which is only set once a tap was tried.

This covers the reps field too, which the issue doesn't mention. It's the same button failing for the same reason, the spec promises both, and covering only the weight would take an extra condition.

- *Ruled out: parsing the text again in `WorkoutSetControls`.* A second copy of the rule for what stops a tap.
- *Ruled out: counting any text, as `canComplete` does.* A valid 0 would enable −, which would then close the field without lowering anything.

### 3. Valid text that can't go lower leaves − disabled

With 0 typed, or the weight field empty, the set is already at 0 lbs or no weight, because typed values are used as they're typed. So − is faded and disabled, as it is with the field closed. There's nothing to explain, and the fix doesn't need this to change.

### 4. Complete stays as it is

On a set with no reps picked, Complete is disabled while a typed weight isn't valid, so it doesn't say why either. That's a separate bug, reported separately. Leave `canComplete` alone.

## Where to look

A starting point. Whoever builds this should look further.

- `src/components/WorkoutSetControls.tsx`: `canLower`, and the props. `canComplete` just below shouldn't change.
- `src/components/WorkoutExerciseLogger.tsx`: `closeField` has the check to name, `withTyped` decides what's valid, and `tap` shows the message.
- `src/data/workout.ts`: `steppedWeight`, `parseTypedWeight` and `parseTypedReps`. Shouldn't change.
- `src/components/WorkoutLog.tsx`: the double-tap guard that taps go through. Shouldn't change.
- `src/app/workout/index.test.tsx`: "a typed value that was not Set" is where the tests go. "Complete explains typed reps that are not valid on a set with no reps picked" is the closest one to copy. In "logging weight", the two tests that − is disabled must keep passing.
- `openspec/specs/workout-tracker/spec.md`: "A typed value counts without being set" is the promise being kept. Shouldn't change.

## Risks / Trade-offs

- [− can brighten for a moment while typing, such as after the `.` of `.5`] → Accepted. The text isn't valid at that moment, and a tap would say so.
