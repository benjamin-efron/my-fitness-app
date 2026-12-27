# Design

## Context

`WorkoutSetControls` disables Complete until the set has reps (`canComplete`), except while there's any text in the reps field. Text in the weight field isn't counted, so on a set with no reps Complete stays disabled whatever is typed there. A disabled button ignores the tap, so it never reaches `tap()` in `WorkoutExerciseLogger`, which would keep the field open and show the message.

− had the same problem (#68). Its fix added the `typedInvalid` prop, which is true exactly when the open field's text would stop the next tap.

While planning, a throwaway copy of the app answered these:

| Question | What happened |
|---|---|
| Does the bug happen today? | Yes, for a weight of `1.2.3` on a set with no reps. |
| Does the design below fix it? | Yes. Complete says what to type, the field keeps its text and nothing is logged. |
| Can Complete then log a set with no reps? | No. Two quick taps, and a third after the double-tap guard, logged nothing. Changing the weight to 50, or clearing it, disables Complete again. |
| Does anything change for typed reps? | No. Complete was enabled or disabled just as today for `0`, `2.5`, `x`, `-1`, `.`, `7`, ` 7 `, an emptied field and spaces, each typed after 12. |
| Does anything else break? | No. The tests already in `src/app/workout/index.test.tsx` pass unchanged, and so do types and lint. |

It wasn't tried on a phone.

## Goals / Non-Goals

**Goals:**
- Tapping Complete while the open field's text isn't valid always says what to type.

**Non-Goals:**
- Changing when Complete is enabled for typed reps, or with valid text or no field open.
- Saying why Complete is disabled when only the reps are missing.

## Decisions

### 1. Complete can be tapped when the set has reps or the text isn't valid

`canComplete` becomes `reps !== null || typedInvalid`, replacing the condition on the reps field. The tap then goes through `tap()` like every other one, which stops it, shows the message and scrolls to it. Nothing can be logged, because Complete is only enabled without reps while `tap()` would stop it.

Complete looks enabled while this is so, as it already does for typed reps that aren't valid, and as − does.

The reps condition can go because `typedInvalid` covers it. Reps that are typed and valid are put on the set as they're typed, so `reps` isn't `null`. Any other text in the reps field makes `typedInvalid` true, except an empty field or only spaces, which count as nothing typed and leave Complete as it was before typing.

Reword the comment above it to cover both fields: a set with no reps can't be completed, but Complete still takes the tap when what's typed isn't valid, so it can say why.

- *Ruled out: adding `typedInvalid` and keeping the reps condition.* It does the same thing with a condition that never matters.
- *Ruled out: counting any text in the weight field, as the reps condition does.* A valid weight would enable Complete, and tapping it would log a set with no reps.
- *Ruled out: never disabling Complete.* It would need a new message for missing reps, which nobody asked for, and a check to keep the set from being logged.

### 2. The double-tap guard stays as it is

A tap on Complete starts the guard even when it's stopped, as it already does on a set with reps. That's harmless: typing isn't guarded, so the user can fix the text straight away.

## Where to look

A starting point. Whoever builds this should look further.

- `src/components/WorkoutSetControls.tsx`: `canComplete` and its comment are the only app code that changes. `canLower` just above uses `typedInvalid` the same way.
- `src/components/WorkoutExerciseLogger.tsx`: `typedInvalid`, `withTyped`, `changeText` and `tap` show why decision 1 is safe. Shouldn't change.
- `src/components/WorkoutLog.tsx`: `handleTap` is the double-tap guard. Shouldn't change.
- `src/data/workout.ts`: `parseTypedWeight` and `parseTypedReps` decide what's valid. Shouldn't change.
- `src/app/workout/index.test.tsx`: "a typed value that was not Set" is where the tests go. "Complete explains typed reps that are not valid on a set with no reps picked" and the tests for − after it are the closest ones to copy.
- `openspec/specs/workout-tracker/spec.md`: "A typed value counts without being set" is the promise being kept, and "A set can't be completed without reps" is the one not to break. Shouldn't change.

## Risks / Trade-offs

- [Complete can brighten for a moment while typing a weight, such as after the `.` of `.5`] → Accepted, as it was for −. The text isn't valid at that moment, and a tap would say so.
